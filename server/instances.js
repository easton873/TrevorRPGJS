// Instance types: rooms made on demand for one cast of a spell (a rest room, a duel arena).
//
// A spell asks for one by queueing a request on its room:  state.transfers.push({kind: "duel", ...}).
// The engine looks `kind` up in the table below and does everything every instance has in common
// (making the room, moving the players, tracking it, throwing it away when it is empty). A type only says
// what is particular to it, with these functions:
//
//   start(world, room, request, origin)
//       Decide whether the request can go ahead. Return null if not (and change nothing), otherwise
//       { room: the new room (a temporary room: see rooms.js),
//         travelers: [{player, x, y, direction?}] who goes in, and where they stand,
//         data: fields to keep on room.instance (it also gets kind and origin) }.
//       `room` is the room the request came from and `origin` its id.
//   onTick(world, arena)    optional: called every frame while the instance exists.
//   onEmpty(world, arena)   optional: called when the last player has left, just before it is thrown away.
//
// `world` is { game, moveToRoom(clientId, player, fromRoom, destinationId, keepRoom) }.
//
// To add a type: write one here (or call registerInstanceType from anywhere) and have the spell queue
// {kind: "<its name>"}. Nothing in engine.js changes.

const { createRestRoom, createDuelRoom } = require('./db.js');
const { removeAllEffects } = require('./effects.js');
const { getCenter } = require('./utils.js');
const { LEFT, RIGHT } = require('./constants.js');
const { freeSquare } = require('./rooms.js');

const instanceTypes = {};

module.exports = {
    instanceTypes,
    registerInstanceType,
};

function registerInstanceType(name, type){
    instanceTypes[name] = type;
}

// ---- rest: a quiet room for the players a rest wave gathered ----------------------------------------

// request: { players }. Anyone who died or left in the meantime stays behind. The room they leave is
// not reset (the engine only resets rooms people leave normally), so resting never refreshes its enemies.
registerInstanceType("rest", {
    start(world, room, request, origin){
        const riders = request.players.filter((p) => p.hp > 0 && room.players[p.id] === p);
        if (riders.length == 0) return null;
        const rest = createRestRoom(room);
        const middle = getCenter(rest.gridsize);
        return {
            room: rest,
            travelers: riders.map((player, i) => ({
                player: player,
                x: middle - 2 + (i % 4) * 2 + (i % 4 > 1 ? 1 : 0),
                y: middle - 1 + Math.floor(i / 4) * 2,
            })),
            data: {},
        };
    },
});

// ---- duel: the caster and the enemy their bolt hit, alone, to the death ------------------------------

// Frames to wait after the enemy dies before the winner is taken back, so the kill is seen.
const DUEL_RETURN_DELAY = 10;

// request: { player, enemy }. A player who died or left, or an enemy that died in the same frame, means
// no duel. Everything else in the room stays where it is.
registerInstanceType("duel", {
    start(world, room, request, origin){
        const { player, enemy } = request;
        if (room.players[player.id] !== player || player.hp <= 0) return null;
        const at = room.enemies.indexOf(enemy);
        if (at < 0 || enemy.hp <= 0) return null;
        const data = {
            enemy: enemy,
            resets: room.resets || 0,  // to tell later whether the room has been refreshed
            won: 0,
            from: {x: player.pos.x, y: player.pos.y},
            enemyFrom: {x: enemy.pos.x, y: enemy.pos.y},
        };
        const arena = createDuelRoom();
        room.enemies.splice(at, 1);
        removeAllEffects(enemy);
        enemy.target = null;
        enemy.pos.x = 7;
        enemy.pos.y = 4;
        enemy.pos.direction = LEFT;
        arena.enemies.push(enemy);
        return {room: arena, travelers: [{player: player, x: 2, y: 4, direction: RIGHT}], data: data};
    },

    // Won when the enemy is dead and the player still stands: after a short wait the winner goes back
    // where they were. (A loser goes through the normal death flow instead, which ends in onEmpty.)
    onTick(world, arena){
        const duel = arena.instance;
        const players = Object.values(arena.players);
        if (players.length != 1 || arena.enemies.length > 0 || players[0].hp <= 0){
            return;
        }
        if (++duel.won < DUEL_RETURN_DELAY) return;
        const winner = players[0];
        const spot = freeSquare(world.game.rooms[duel.origin], duel.from);
        winner.pos.x = spot.x;
        winner.pos.y = spot.y;
        world.moveToRoom(winner.id, winner, arena, duel.origin, true);
    },

    // The duel ended without the enemy dying (its player died or left): it goes back to the room it was
    // taken from, as wounded as it is, unless that room has been refreshed since (then it has a fresh
    // copy of everything and this one is just gone).
    onEmpty(world, arena){
        const duel = arena.instance;
        if (!arena.enemies.includes(duel.enemy)) return;
        const origin = world.game.rooms[duel.origin];
        if ((origin.resets || 0) !== duel.resets) return;
        const enemy = duel.enemy;
        removeAllEffects(enemy);
        enemy.target = null;
        const spot = freeSquare(origin, duel.enemyFrom);
        enemy.pos.x = spot.x;
        enemy.pos.y = spot.y;
        origin.enemies.push(enemy);
    },
});
