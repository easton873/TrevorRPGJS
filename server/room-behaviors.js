// What is particular to a kind of room each frame. The game loop (game.js) does the steps every room
// shares (projectiles, friends, allies, players...) and then calls the room's own `onTick(room)`. A room
// gets its behavior when it is made (see createPlace in room-factories.js); to make a room that behaves
// differently, give it a different onTick. Nothing in game.js changes.

const { SAFE_PLACE, BATTLE_PLACE } = require('./constants.js');
const { combineStructures } = require('./utils.js');
const { handleEnemies } = require('./enemy.js');
const { handleObstacles } = require('./obstacles.js');
const { handleEffects, removeAllEffects } = require('./effects.js');

module.exports = {
    battleTick,
    safeTick,
    defaultTick,
};

// A battle room: enemies act, obstacles and effects run their course.
function battleTick(state){
    state.all = combineStructures(state.goodGuys, state.enemies);
    handleEnemies(state);
    handleObstacles(state);
    handleEffects(state);
}

// A safe room cleanses you: effects only tick down in battle rooms, so one that came along (slow,
// freeze...) would otherwise last until you went back out.
function safeTick(state){
    for (var key in state.players){
        removeAllEffects(state.players[key]);
    }
}

/** The behavior a room gets from its type, unless it is given another. */
function defaultTick(type){
    switch (type){
        case BATTLE_PLACE:
            return battleTick;
        case SAFE_PLACE:
            return safeTick;
    }
    return null;
}
