// duel: the caster and the enemy their bolt hit, alone in a private 10x10 arena with no door, to the
// death. Win and you are brought back to where you stood; die and you respawn as usual, and the enemy
// goes back to its room with the health it has left.
//
// request: { player, enemy }. A player who died or left, or an enemy that died in the same frame, means
// no duel. Everything else in the room stays where it is.

const { registerInstanceType } = require('../instances.js');
const { createBattlePlace, emptyList, emptyObstacles } = require('../room-factories.js');
const { removeAllEffects } = require('../effects.js');
const { freeSquare } = require('../rooms.js');
const { LEFT, RIGHT } = require('../constants.js');

// Frames to wait after the enemy dies before the winner is taken back, so the kill is seen.
const DUEL_RETURN_DELAY = 10;

function createDuelRoom(){
    return createBattlePlace(10, emptyList, emptyList, [], emptyObstacles, "stone_floor", "intenseSong.mp3");
}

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
