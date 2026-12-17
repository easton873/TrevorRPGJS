// Rooms. Every room in a game, however it came to be, is in one registry (game.rooms) under its id,
// a number, and anything that needs a room (a client's position, a door's destination, the painter)
// uses the id. A room has a `lifetime`:
//   "permanent"  one of the rooms the world is built from (db.js). When the last player leaves, it resets.
//   "temporary"  made for one cast of a spell (see room-spawners.js). When the last player leaves, it is
//                thrown away. Its id is never used again.

const { lookUpObstacle } = require('./obstacles.js');
const { resetState } = require('./game.js');

module.exports = {
    createRegistry,
    addRoom,
    removeRoom,
    isPermanent,
    defaultOnEmpty,
    freeSquare,
};

/** The registry for a new game: the world's rooms (which already have ids), and the next free id. */
function createRegistry(permanentRooms){
    const registry = {rooms: {}, nextRoomId: 0};
    permanentRooms.forEach(function(room){
        registry.rooms[room.id] = room;
        registry.nextRoomId = Math.max(registry.nextRoomId, room.id + 1);
    });
    return registry;
}

/** Registers a new temporary room and gives it its id. */
function addRoom(game, room){
    room.lifetime = "temporary";
    room.id = game.nextRoomId++;
    game.rooms[room.id] = room;
    return room.id;
}

function removeRoom(game, room){
    delete game.rooms[room.id];
}

function isPermanent(room){
    return room !== undefined && room.lifetime === "permanent";
}

/**
 * What a room does when its last player has left, unless it says otherwise: a permanent room resets, a
 * temporary room is thrown away. (A room's own onEmpty can do something first and then call this.)
 */
function defaultOnEmpty(room, world){
    if (isPermanent(room)){
        resetState(room);
    }
    else {
        world.removeRoom(room);
    }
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
