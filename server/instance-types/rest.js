// rest: a quiet room for the players a rest wave gathered. No enemies, no healing, no timer, and one
// door back to the room they left.
//
// request: { players }. Anyone who died or left in the meantime stays behind. The room they leave is
// not reset, so resting never refreshes its enemies.

const { registerInstanceType } = require('../instances.js');
const { SAFE_PLACE } = require('../constants.js');
const { createPlace, emptyList, emptyObstacles } = require('../room-factories.js');
const { createBottomDoor } = require('../friends.js');
const { getCenter } = require('../utils.js');

const SIZE = 10;

function createRestRoom(origin){
    const room = createPlace(SIZE, emptyList, emptyList, [], emptyObstacles, "grass", SAFE_PLACE, "passiveSong.mp3");
    room.friends.push(createBottomDoor(SIZE, origin));
    return room;
}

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
