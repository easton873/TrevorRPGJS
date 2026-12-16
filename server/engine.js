// The game engine, independent of how clients are connected.
//
// Transports (socket.io in server.js, a Web Worker in the browser) call
//   const conn = engine.connect(clientId, send)   // send(event, ...args) -> that client
//   conn.handle(event, ...args)                   // events from that client
//   conn.disconnect()
// and call engine.tick() at FRAME_RATE.

const {gameLoop, resetPlayerlessState} = require('./game.js');
const {getUpdatedPos, shootProjectile, changeMove, cycleMove, createPlayer} = require('./player.js');
const {states} = require('./db.js');
const { len } = require('./utils.js');
const { removeAllEffects } = require('./effects.js');
const { createRegistry, addRoom, removeRoom, isPermanent } = require('./rooms.js');
const { instanceTypes } = require('./instances.js');
const { gamePaint, paintableNpcPlayer } = require('./paint.js');
const { npcAction, nurseHeal } = require('./npc.js');
const { createStaticRoutes, teacherCatalog } = require('./static-data.js');
const { createRateLimiter, validateJoin, validateKeyCode, validateDeathDestination, validateHotbar } = require('./validate.js');

module.exports = { createEngine };

function createEngine() {
    const game = Object.assign(createRegistry(states), {clientRooms: {}}); // game.rooms: every room, by id
    const staticRoutes = createStaticRoutes(game);
    const sends = new Map();   // clientId -> send function, for every connected client
    const joined = new Set();  // clientIds that have joined the game (receive gameState)

    const getRoom = (id) => game.rooms[id];

    function allRooms(){
        return Object.values(game.rooms);
    }

    function temporaryRooms(){
        return allRooms().filter((room) => !isPermanent(room));
    }

    // Somebody left `state`. Once nobody is in it, a permanent room resets and a temporary one says its
    // goodbyes and is thrown away.
    function leftRoom(state){
        if (isPermanent(state)){
            resetPlayerlessState(state);
        }
        else if (len(state.players) == 0){
            const type = state.instance && instanceTypes[state.instance.kind];
            if (type && type.onEmpty) type.onEmpty(world, state);
            removeRoom(game, state);
        }
    }

    // Takes a player out of `fromState` and puts them in room `destination`, and tells their
    // client. The caller has already set player.pos for the new room. The room they left
    // resets if nobody is left in it, unless `keepRoom` (people who leave on purpose, like
    // through a spell, shouldn't hand the room's enemies a refresh).
    function moveToRoom(clientId, player, fromState, destination, keepRoom = false){
        game.clientRooms[clientId] = destination;
        getRoom(destination).players[clientId] = player;
        delete fromState.players[clientId];
        if (!keepRoom || !isPermanent(fromState)){
            leftRoom(fromState);
        }
        const send = sends.get(clientId);
        if (send) send('changeRoom', gamePaint(game, clientId));
    }

    // What instance types get to work with (see instances.js).
    const world = {game: game, moveToRoom: moveToRoom};

    function connect(clientId, send) {
        sends.set(clientId, send);
        const allowMessage = createRateLimiter();

        function handleJoinGame(color, name, playerClass){
            const request = validateJoin(color, name, playerClass);
            if (!request) return;
            if (game.clientRooms[clientId] !== undefined) return; // already joined

            console.log("Client's id: " + clientId);

            game.clientRooms[clientId] = 0;

            joined.add(clientId);
            createPlayer(game.rooms[0], clientId, request.color, request.name, request.playerClass);
            send('init', gamePaint(game, clientId), clientId);
        }

        function handleKeyDown(keyCode){
            const roomName = game.clientRooms[clientId];

            if (!roomName && roomName != 0) {
                return;
            }

            keyCode = validateKeyCode(keyCode);
            if (keyCode === null) {
                return;
            }

            let currState = getRoom(roomName);
            let currentPlayer = currState.players[clientId];

            if (currentPlayer){
                if (keyCode == 32){ // spacebar
                    shootProjectile(currState, clientId);
                }
                else if (keyCode >= 48 && keyCode <= 57){ // number keys
                    send('changeMove', changeMove(currState, clientId, keyCode - 48));
                }
                else if (keyCode == 81){ // 'q'
                    send('changeMove', cycleMove(currState, clientId));
                }
                else if (keyCode == 84){ // 't'
                    if (currentPlayer.door != null && currentPlayer.door.unlocked){
                        const door = currentPlayer.door;
                        door.spawnFunc(currentPlayer.pos, game.rooms[door.destination].gridsize);
                        currentPlayer.door = null;
                        moveToRoom(clientId, currentPlayer, currState, door.destination);
                    }
                }
                else if (keyCode == 72){ // 'h'
                    if (currentPlayer.npc != null){
                        if (currentPlayer.npc.type == "nurse"){
                            nurseHeal(currentPlayer); // the nurse has no screen: just heals
                        } else {
                            send('npcTransaction', paintableNpcPlayer(currentPlayer));
                        }
                    }
                }
                else {
                    const pos = getUpdatedPos(keyCode, currentPlayer, currState);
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
            const player = getRoom(roomName).players[clientId];
            if (!player || typeof action !== "string") return;
            npcAction(player, action, arg, extra, teacherCatalog(game));
            if (player.npc != null){
                send('npcTransaction', paintableNpcPlayer(player));
            }
        }

        // The player rearranged which spells are on their hot keys (inventory menu).
        function handleHotbar(hotbar){
            const roomName = game.clientRooms[clientId];
            if (roomName === undefined) return;
            const player = getRoom(roomName).players[clientId];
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
            destination = validateDeathDestination(destination, (id) => isPermanent(game.rooms[id]));
            if (destination === null) return;
            let currState = getRoom(roomName);
            let player = currState.players[clientId];
            // only a player who is actually dead can respawn
            if (!player || player.hp > 0) return;
            player.hp = player.totalHp;
            player.mana = player.totalMana;
            // whatever was on you when you died (frozen, slowed...) doesn't follow you back
            removeAllEffects(player);
            // this if statement is here in case you respawn where you die, or if the
            // signal is emitted more than once, which happens if you aren't looking
            // at your screen when you die.
            if (destination != game.clientRooms[clientId]){
                let nextState = getRoom(destination);
                let gridsizeRatio = nextState.gridsize / currState.gridsize;
                player.pos.x = Math.floor(player.pos.x * gridsizeRatio);
                player.pos.y = Math.floor(player.pos.y * gridsizeRatio);
                player.gold = 0;
                moveToRoom(clientId, player, currState, destination);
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
                    let state = getRoom(roomName);
                    delete state.players[clientId];
                    leftRoom(state);
                }
                delete game.clientRooms[clientId];
                joined.delete(clientId);
                sends.delete(clientId);
            },
        };
    }

    // Requests that spells queue on their room (state.transfers) are run here, between frames, so
    // nothing is moved while the game loop is still walking a room's lists.
    function runTransfers(){
        for (const room of allRooms()){
            while (room.transfers && room.transfers.length > 0){
                startInstance(room, room.transfers.shift());
            }
        }
    }

    // Makes the instance a request asks for and moves its travelers in. What is particular to the kind
    // of instance is the type's business (see instances.js); this is what all of them share. An instance
    // leads back to a room that lasts, so only a permanent room can ask for one. The room the travelers
    // leave is not reset, so a spell never hands its enemies a refresh.
    function startInstance(room, request){
        const type = instanceTypes[request.kind];
        if (!type || !isPermanent(room)) return;
        const started = type.start(world, room, request, room.id);
        if (!started) return;
        const instance = started.room;
        instance.instance = Object.assign({kind: request.kind, origin: room.id}, started.data);
        instance.allowsInstances = false; // no instances inside an instance
        addRoom(game, instance);
        for (const traveler of started.travelers){
            const player = traveler.player;
            player.pos.x = traveler.x;
            player.pos.y = traveler.y;
            if (traveler.direction) player.pos.direction = traveler.direction;
            player.door = null;
            player.npc = null;
            moveToRoom(player.id, player, room, instance.id, true);
        }
    }

    function tickInstances(){
        for (const room of temporaryRooms()){
            const type = room.instance && instanceTypes[room.instance.kind];
            if (type && type.onTick) type.onTick(world, room);
        }
    }

    /** Advance the game one frame and send the new state to every joined client. */
    function tick() {
        gameLoop(allRooms());
        runTransfers();
        tickInstances();
        if (joined.size === 0) return;
        for (const clientId of joined) {
            sends.get(clientId)('gameState', JSON.stringify(gamePaint(game, clientId)));
        }
    }

    // The temporary rooms that exist right now, by id (for tests and tools).
    function instances(){
        return Object.fromEntries(temporaryRooms().map((room) => [room.id, room]));
    }

    return { connect, tick, instances };
}
