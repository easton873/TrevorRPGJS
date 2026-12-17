// duel: the caster and the enemy their bolt hit, alone in a private 10x10 arena with no door, to the
// death. Win and you are brought back to where you stood; die and you respawn as usual, and the enemy
// goes back to its room with the health it has left.
//
// request: { player, enemy }. A player who died or left, or an enemy that died in the same frame, means
// no duel. Everything else in the room stays where it is.

const { registerRoomSpawner } = require('../room-spawners.js');
const { createBattlePlace, emptyList, emptyObstacles } = require('../room-factories.js');
const { removeAllEffects } = require('../effects.js');
const { freeSquare } = require('../rooms.js');
const { LEFT, RIGHT } = require('../constants.js');

// Frames to wait after the enemy dies before the winner is taken back, so the kill is seen.
const DUEL_RETURN_DELAY = 10;

function createDuelRoom(){
    return createBattlePlace(10, emptyList, emptyList, [], emptyObstacles, "stone_floor", "intenseSong.mp3");
}

registerRoomSpawner("duel", function(world, room, request){
    const { player, enemy } = request;
    if (room.players[player.id] !== player || player.hp <= 0) return null;
    const at = room.enemies.indexOf(enemy);
    if (at < 0 || enemy.hp <= 0) return null;

    // what the arena needs to remember, kept here rather than on the room
    const origin = room.id;
    const resets = room.resets || 0; // to tell later whether the room has been refreshed
    const from = {x: player.pos.x, y: player.pos.y};
    const enemyFrom = {x: enemy.pos.x, y: enemy.pos.y};
    let framesSinceWin = 0;

    const arena = createDuelRoom();
    room.enemies.splice(at, 1);
    removeAllEffects(enemy);
    enemy.target = null;
    enemy.pos.x = 7;
    enemy.pos.y = 4;
    enemy.pos.direction = LEFT;
    arena.enemies.push(enemy);

    // Won when the enemy is dead and the player still stands: after a short wait the winner goes back
    // where they were. (A loser goes through the normal death flow instead, which ends in onEmpty.)
    arena.afterTick = function(arena, world){
        const players = Object.values(arena.players);
        if (players.length != 1 || arena.enemies.length > 0 || players[0].hp <= 0){
            return;
        }
        if (++framesSinceWin < DUEL_RETURN_DELAY) return;
        const winner = players[0];
        const spot = freeSquare(world.game.rooms[origin], from);
        winner.pos.x = spot.x;
        winner.pos.y = spot.y;
        world.moveToRoom(winner.id, winner, arena, origin, true);
    };

    // The duel ended without the enemy dying (its player died or left): it goes back to the room it was
    // taken from, as wounded as it is, unless that room has been refreshed since (then it has a fresh
    // copy of everything and this one is just gone). Then the arena is thrown away as usual.
    const throwAway = arena.onEmpty;
    arena.onEmpty = function(arena, world){
        const home = world.game.rooms[origin];
        if (arena.enemies.includes(enemy) && (home.resets || 0) === resets){
            removeAllEffects(enemy);
            enemy.target = null;
            const spot = freeSquare(home, enemyFrom);
            enemy.pos.x = spot.x;
            enemy.pos.y = spot.y;
            home.enemies.push(enemy);
        }
        throwAway(arena, world);
    };

    return {room: arena, travelers: [{player: player, x: 2, y: 4, direction: RIGHT}]};
});
