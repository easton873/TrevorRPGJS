// The game engine, independent of how clients are connected.
//
// Transports (socket.io in server.js, a Web Worker in the browser) call
//   const conn = engine.connect(clientId, send)   // send(event, ...args) -> that client
//   conn.handle(event, ...args)                   // events from that client
//   conn.disconnect()
// and call engine.tick() at FRAME_RATE.

const {gameLoop, resetRoomsOnSafeArrival} = require('./game.js');
const {getUpdatedPos, shootProjectile, changeMove, cycleMove, createPlayer} = require('./player.js');
const {states, createStartingVillage, INSTANCE_ROOMS, roomInfo, currentTier} = require('./db.js');
const { roomOf, allRooms, isInstanceId, addInstance, removeInstance } = require('./rooms.js');
const { removeAllEffects } = require('./effects.js');
const { gamePaint, paintableNpcPlayer } = require('./paint.js');
const { npcAction } = require('./npc.js');
const { findArrivalDoor, findEntrance } = require('./friends.js');
const { skipScene, continueScene, SKIP_KEY, CONTINUE_KEY } = require('./scenes.js');
const { movePartyToRoom, dropParty, controlledScout, endScout } = require('./allies.js');
const { progress } = require('./progress.js');
const { createStaticRoutes, teacherCatalog } = require('./static-data.js');
const { createRateLimiter, validateJoin, validateKeyCode, validateDeathDestination, validateHotbar } = require('./validate.js');

module.exports = { createEngine };

const TIERS = [1, 2]; // what the debug spell "set tier" can set
const END_SCOUT_KEY = 88; // 'x'

function createEngine() {
    // clientRooms: clientId -> the id of the room they are in (see rooms.js)
    const game = {states: states,
                  instances: {},
                  clientRooms: {}};
    const staticRoutes = createStaticRoutes(game);
    const sends = new Map();   // clientId -> send function, for every connected client
    const joined = new Set();  // clientIds that have joined the game (receive gameState)

    function connect(clientId, send) {
        sends.set(clientId, send);
        const allowMessage = createRateLimiter();

        function handleJoinGame(color, name, playerClass){
            const request = validateJoin(color, name, playerClass);
            if (!request) return;
            if (game.clientRooms[clientId] !== undefined) return; // already joined

            console.log("Client's id: " + clientId);

            // everyone starts in a village of their own, goes through the castle door into a tutorial of their own,
            // then the intro, and comes out into the shared town
            const villageId = "village:" + clientId;
            const village = addInstance(game, villageId, createStartingVillage());
            game.clientRooms[clientId] = villageId;

            joined.add(clientId);
            createPlayer(village, clientId, request.color, request.name, request.playerClass);
            send('init', gamePaint(game, clientId), clientId);
        }

        function handleKeyDown(keyCode, shift){
            const roomName = game.clientRooms[clientId];

            if (!roomName && roomName != 0) {
                return;
            }

            keyCode = validateKeyCode(keyCode);
            if (keyCode === null) {
                return;
            }

            let currState = roomOf(game, roomName);
            let currentPlayer = currState.players[clientId];

            if (currentPlayer){
                if (currState.scene){
                    // a cut scene is playing: the room is frozen, but anyone can skip it or carry on to the next line
                    if (keyCode == SKIP_KEY) skipScene(currState);
                    else if (keyCode == CONTINUE_KEY) continueScene(currState);
                    return;
                }
                const scout = controlledScout(currentPlayer, currState);
                if (scout){
                    // steering a scout: the movement keys walk it instead, and nothing else does anything
                    if (keyCode == END_SCOUT_KEY) endScout(currentPlayer, currState);
                    else getUpdatedPos(keyCode, scout, currState, shift === true);
                    return;
                }
                if (keyCode == 32){ // spacebar
                    shootProjectile(currState, clientId);
                    if (currentPlayer.pickRoom){ // the debug spell "teleport room": show them where they can go
                        currentPlayer.pickRoom = false;
                        send('roomPicker', roomChoices(roomName));
                    }
                    if (currentPlayer.pickTier){ // the debug spell "set tier"
                        currentPlayer.pickTier = false;
                        send('tierPicker', {tiers: TIERS, current: currentTier()});
                    }
                }
                else if (keyCode >= 48 && keyCode <= 57){ // number keys
                    send('changeMove', changeMove(currState, clientId, keyCode - 48));
                }
                else if (keyCode == 81){ // 'q'
                    send('changeMove', cycleMove(currState, clientId));
                }
                else if (keyCode == 84){ // 't'
                    if (currentPlayer.door != null && currentPlayer.door.unlocked){
                        let newRoomIndex = currentPlayer.door.destination;
                        if (currentPlayer.door.instance){
                            // a door into a room of their own: made now, and thrown away when they leave it
                            newRoomIndex = currentPlayer.door.instance + ":" + clientId;
                            if (!roomOf(game, newRoomIndex)){
                                addInstance(game, newRoomIndex, INSTANCE_ROOMS[currentPlayer.door.instance]());
                            }
                        }
                        let newRoom = roomOf(game, newRoomIndex);
                        if (!newRoom) return; // a door that doesn't lead anywhere yet
                        newRoom.players[clientId] = currentPlayer;
                        game.clientRooms[clientId] = newRoomIndex;
                        // a door can say where you land; otherwise it is at the door that leads back (or in front of it)
                        const arrivalDoor = findArrivalDoor(newRoom, roomName);
                        const landing = currentPlayer.door.arrival || arrivalDoor.landing || arrivalDoor.pos;
                        currentPlayer.pos.x = landing.x;
                        currentPlayer.pos.y = landing.y;
                        movePartyToRoom(currentPlayer, currState, newRoom);
                        delete currState.players[clientId];
                        if (isInstanceId(roomName)) removeInstance(game, roomName); // nobody can come back to it
                        resetRoomsOnSafeArrival(game.states, newRoom);
                        currentPlayer.door = null;
                        send('changeRoom', gamePaint(game, clientId));
                    }
                }
                else if (keyCode == 72){ // 'h'
                    if (currentPlayer.npc != null){
                        send('npcTransaction', paintableNpcPlayer(currentPlayer));
                    }
                }
                else {
                    const pos = getUpdatedPos(keyCode, currentPlayer, currState, shift === true);
                    currentPlayer.pos = pos;
                }
            }
        }

        // Buying, training, banking and upgrading. The client only says what it wants; the
        // server checks it against the NPC the player is standing at, then sends back the
        // player as it really is so the NPC screen shows the truth.
        function handleNpc(action, arg, extra){
            const roomName = game.clientRooms[clientId];
            if (roomName === undefined) return;
            const player = roomOf(game, roomName).players[clientId];
            if (!player || typeof action !== "string") return;
            if (roomOf(game, roomName).scene) return; // frozen
            npcAction(player, action, arg, extra, teacherCatalog(game), roomOf(game, roomName));
            if (player.npc != null){
                send('npcTransaction', paintableNpcPlayer(player));
            }
        }

        // The rooms the debug spell "teleport room" offers: the battle rooms of the tier you are in (in the safe place,
        // the tier the game is on). Nothing from inside a room of your own (the village, tutorial and intro).
        function roomChoices(roomName){
            if (isInstanceId(roomName)) return [];
            const here = roomInfo(game.states[roomName], roomName);
            const tier = here ? here.tier : currentTier();
            const choices = [];
            game.states.forEach((room, id) => {
                const info = roomInfo(room, id);
                if (info && info.tier === tier) choices.push({id: id, name: info.name});
            });
            return choices;
        }

        // The player picked a room from that list: put them at its entrance.
        function handleTeleportRoom(destination){
            const roomName = game.clientRooms[clientId];
            if (roomName === undefined || !Number.isInteger(destination)) return;
            const currState = roomOf(game, roomName);
            const player = currState.players[clientId];
            if (!player || currState.scene || !Object.prototype.hasOwnProperty.call(player.moves, "teleport room")) return;
            if (!roomChoices(roomName).some((choice) => choice.id === destination)) return;
            const newRoom = game.states[destination];
            const entrance = findEntrance(newRoom);
            const landing = entrance ? (entrance.landing || entrance.pos) : {x: Math.floor(newRoom.gridsize / 2), y: Math.floor(newRoom.gridsize / 2)};
            if (newRoom !== currState){
                newRoom.players[clientId] = player;
                game.clientRooms[clientId] = destination;
                movePartyToRoom(player, currState, newRoom);
                delete currState.players[clientId];
                resetRoomsOnSafeArrival(game.states, newRoom);
            }
            player.pos.x = landing.x;
            player.pos.y = landing.y;
            player.door = null;
            send('changeRoom', gamePaint(game, clientId));
        }

        // The player picked a tier from that list (from the village, tutorial or intro, that also skips the rest of them). The map is laid out from the progress (the first boss beaten means tier 2),
        // so set that and lay the map out again if everyone is in the safe place; otherwise it happens when they all get back.
        function handleSetTier(tier){
            const roomName = game.clientRooms[clientId];
            if (roomName === undefined || !TIERS.includes(tier)) return;
            const currState = roomOf(game, roomName);
            const player = currState.players[clientId];
            if (!player || currState.scene || !Object.prototype.hasOwnProperty.call(player.moves, "set tier")) return;
            progress.firstBossBeaten = tier >= 2;
            progress.secondBossBeaten = false;
            if (isInstanceId(roomName)){
                // still in the village, tutorial or intro: skip the rest of them and go straight to the town
                const town = game.states[0];
                town.players[clientId] = player;
                game.clientRooms[clientId] = 0;
                Object.assign(player.pos, town.spawn);
                movePartyToRoom(player, currState, town);
                delete currState.players[clientId];
                removeInstance(game, roomName); // nobody can come back to it
                player.door = null;
                resetRoomsOnSafeArrival(game.states, town);
                send('changeRoom', gamePaint(game, clientId));
                return;
            }
            resetRoomsOnSafeArrival(game.states, currState);
        }

        // The player rearranged which spells are on their hot keys (inventory menu).
        function handleHotbar(hotbar){
            const roomName = game.clientRooms[clientId];
            if (roomName === undefined) return;
            const player = roomOf(game, roomName).players[clientId];
            if (!player) return;
            const valid = validateHotbar(hotbar, player);
            if (valid === null) return;
            player.hotbar = valid;
            // the spell in hand has to stay one of the equipped ones
            if (!valid.includes(player.currentMove)){
                player.currentMove = valid.find((name) => name !== null);
            }
        }

        function playerDeath(destination){
            const roomName = game.clientRooms[clientId];
            if (roomName === undefined) return;
            destination = validateDeathDestination(destination, game.states.length);
            if (destination === null) return;
            let currState = roomOf(game, roomName);
            let player = currState.players[clientId];
            // only a player who is actually dead can respawn
            if (!player || player.hp > 0) return;
            player.hp = player.totalHp;
            player.mana = player.totalMana;
            // whatever was on you when you died (frozen, slowed...) doesn't follow you back
            removeAllEffects(player);
            // dying in your tutorial puts you back at its start, not in the town
            if (isInstanceId(roomName)){
                Object.assign(player.pos, currState.spawn);
                return;
            }
            // this if statement is here in case you respawn where you die, or if the
            // signal is emitted more than once, which happens if you aren't looking
            // at your screen when you die.
            if (destination != game.clientRooms[clientId]){
                let nextState = roomOf(game, destination);
                if (nextState.spawn){
                    Object.assign(player.pos, nextState.spawn);
                }
                else{
                    let gridsizeRatio = nextState.gridsize / currState.gridsize;
                    player.pos.x = Math.floor(player.pos.x * gridsizeRatio);
                    player.pos.y = Math.floor(player.pos.y * gridsizeRatio);
                }
                player.gold = 0;
                movePartyToRoom(player, currState, nextState);
                game.clientRooms[clientId] = destination;
                delete currState.players[clientId];
                nextState.players[clientId] = player;
                resetRoomsOnSafeArrival(game.states, nextState);
                send('changeRoom', gamePaint(game, clientId));
            }
        }

        // A client asks for data that never changes during play (see static-data.js).
        function handleStatic(name){
            if (typeof name !== "string") return;
            const route = Object.prototype.hasOwnProperty.call(staticRoutes, name) ? staticRoutes[name] : null;
            send('staticData', name, route ? route() : null);
        }

        // Only these events are accepted from a client.
        const handlers = new Map([
            ['joinGame', handleJoinGame],
            ['keydown', handleKeyDown],
            ['npc', handleNpc],
            ['hotbar', handleHotbar],
            ['teleportRoom', handleTeleportRoom],
            ['setTier', handleSetTier],
            ['death', playerDeath],
            ['static', handleStatic],
        ]);

        return {
            handle(event, ...args) {
                if (!allowMessage()) return; // flooding: drop
                const handler = handlers.get(event);
                if (!handler) return;
                try {
                    handler(...args);
                } catch (e) {
                    // A bad message from one client must never take the game down.
                    console.error("Error handling '" + event + "' from " + clientId + ":", e);
                }
            },

            disconnect() {
                const roomName = game.clientRooms[clientId];
                if (roomName || roomName == 0){
                    let state = roomOf(game, roomName);
                    if (state.players[clientId]){
                        dropParty(state.players[clientId], state);
                        endScout(state.players[clientId], state);
                    }
                    delete state.players[clientId];
                    if (isInstanceId(roomName)) removeInstance(game, roomName);
                    // if that was the last player still out in a battle room, everyone is now in a safe place
                    resetRoomsOnSafeArrival(game.states, game.states[0]);
                }
                delete game.clientRooms[clientId];
                joined.delete(clientId);
                sends.delete(clientId);
            },
        };
    }

    /** Advance the game one frame and send the new state to every joined client. */
    function tick() {
        gameLoop(allRooms(game));
        if (joined.size === 0) return;
        for (const clientId of joined) {
            sends.get(clientId)('gameState', JSON.stringify(gamePaint(game, clientId)));
        }
    }

    // `game` is exposed for tests, which need to look inside the world.
    return { connect, tick, game };
}
