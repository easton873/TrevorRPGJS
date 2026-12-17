// Room spawners: how a spell gets a new room made for it (a rest room, a duel arena).
//
// A spell asks by queueing a request on its room:  state.transfers.push({kind: "duel", ...}). The engine
// looks `kind` up in the table below and calls the spawner:
//
//   spawner(world, room, request) -> null | { room: the new room, travelers: [{player, x, y, direction?}] }
//
// `room` is the room the request came from (a room that lasts: the new room leads back to it). Return null
// if the request can't go ahead, and change nothing. Otherwise build the room (with room-factories.js) and
// say who goes in and where they stand; the engine registers the room as a temporary one and moves them.
//
// The new room is an ordinary room, and it is in charge of itself. A spawner gives it behavior by setting
// the same hooks every room has (a spawner's closure keeps whatever state the room needs):
//   room.onTick(room)             every frame, for what happens inside the room (room-behaviors.js)
//   room.afterTick(room, world)   after every frame; this is where a room may move players to other rooms
//   room.onEmpty(room, world)     when the last player leaves; the default (see defaultOnEmpty in rooms.js)
//                                 throws a temporary room away, so wrap it to do something first
// `world` is { game, moveToRoom(clientId, player, fromRoom, destinationId, keepRoom), removeRoom(room) }.
//
// To add a spawner: put a file in server/spawners/ that calls registerRoomSpawner(kind, spawner) (rest.js and
// duel.js are the examples), and have the spell queue {kind}. Nothing else changes: not engine.js, not
// db.js, not the other spawners.

const roomSpawners = {};

module.exports = {
    roomSpawners,
    registerRoomSpawner,
};

function registerRoomSpawner(kind, spawner){
    roomSpawners[kind] = spawner;
}

// Every spawner in server/spawners/ registers itself here. (Last, so the registry above exists when they
// load.)
require('./spawners/index.js');
