// Looking rooms up. A room is named by a key: a number for the rooms the world is built from (an index
// into game.states) or a string for an instance, a room made on demand for one cast of a spell
// (game.instances, e.g. "rest1"). Nothing else should care which kind a key is.

const { lookUpObstacle } = require('./obstacles.js');

module.exports = {
    findRoom,
    freeSquare,
};

/** The room a key names, or undefined. */
function findRoom(game, key){
    return typeof key === 'string' ? game.instances[key] : game.states[key];
}

/** The nearest square to `at` in `room` that nothing blocks (`at` itself if it is free). */
function freeSquare(room, at){
    const free = (x, y) => x >= 0 && y >= 0 && x < room.gridsize && y < room.gridsize &&
        !lookUpObstacle({x: x, y: y}, room.obstacles);
    for (let r = 0; r < room.gridsize; ++r){
        for (let dx = -r; dx <= r; ++dx){
            for (let dy = -r; dy <= r; ++dy){
                if (Math.max(Math.abs(dx), Math.abs(dy)) == r && free(at.x + dx, at.y + dy)){
                    return {x: at.x + dx, y: at.y + dy};
                }
            }
        }
    }
    return {x: at.x, y: at.y};
}
