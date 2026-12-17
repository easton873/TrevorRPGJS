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
// To add a type: put a file in server/instance-types/ that calls registerInstanceType(name, type) (rest.js
// and duel.js are the examples), and have the spell queue {kind: "<its name>"}. Nothing else changes: not
// engine.js, not db.js, not the other types.

const instanceTypes = {};

module.exports = {
    instanceTypes,
    registerInstanceType,
};

function registerInstanceType(name, type){
    instanceTypes[name] = type;
}

// Every type in server/instance-types/ registers itself here. (Last, so the registry above exists when
// they load.)
require('./instance-types/index.js');
