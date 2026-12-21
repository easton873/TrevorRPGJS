// Finding rooms by id. The rooms everyone shares live in `game.states`, and their id is their index there.
// A room that belongs to one player (the tutorial) is an "instance": it is made for them when they join, lives in
// `game.instances` under a string id, and is thrown away when they leave it. Anything that holds on to a room
// (where a client is, where a door leads) holds its id and asks here for the room.

module.exports = {
    roomOf,
    allRooms,
    isInstanceId,
    addInstance,
    removeInstance,
};

function isInstanceId(id){
    return typeof id === 'string';
}

function roomOf(game, id){
    return isInstanceId(id) ? game.instances[id] : game.states[id];
}

// The shared rooms, then the instances: everything that has to run each frame.
function allRooms(game){
    return game.states.concat(Object.values(game.instances));
}

function addInstance(game, id, room){
    game.instances[id] = room;
    return room;
}

function removeInstance(game, id){
    delete game.instances[id];
}
