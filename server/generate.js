// Builds the map out of a pool of rooms instead of by hand.
//
// The layout is a graph, not a grid: a room is hung off any side of any room that still has a free
// side, and nothing checks whether two rooms would overlap on a real grid (they never share a screen,
// so it doesn't matter). Easy rooms go down first, so the hard ones end up further from the start.
// Once every room is down, the boss room is hung off the last room that can have one.
//
// A room is {room, difficulty} and may say `noExits: true` when its walls or hazards would block a door
// (it can be walked into but nothing is hung off it).

const { UP, RIGHT, DOWN, LEFT } = require('./constants.js');
const { connectRooms, findEntrance } = require('./friends.js');

module.exports = {
    generateMap,
    disconnectRooms,
    seededRandom,
}

const SIDES = [UP, RIGHT, DOWN, LEFT];

// A small repeatable random number generator (mulberry32), so a map can be rebuilt from its seed.
function seededRandom(seed){
    let a = seed >>> 0;
    return function(){
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function shuffle(list, random){
    for (let i = list.length - 1; i > 0; --i){
        const j = Math.floor(random() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
}

function pick(list, random){
    return list[Math.floor(random() * list.length)];
}

// Sides of `room` with no door on them yet (the entrance's side counts as used).
function freeSides(room){
    const used = room.friends.filter((friend) => friend.type == "door").map((door) => door.pos.direction);
    return SIDES.filter((side) => !used.includes(side));
}

// Easiest tier first, in random order inside a tier.
function easiestFirst(entries, random){
    return shuffle(entries.slice(), random).sort((a, b) => a.difficulty - b.difficulty);
}

// Takes every door off every room (but the entrances and boss exits, which are part of a room), so generateMap can lay the rooms out again. Entrances stay (they are part
// of the room) but lead nowhere, and rooms stay turned however they were: connecting turns them as needed.
// Only do this while nobody is in a room, and nobody is standing at a door.
function disconnectRooms(states){
    states.forEach(function(room){
        room.friends = room.friends.filter((friend) => friend.type != "door" || friend.entrance || friend.exit);
        const entrance = findEntrance(room);
        if (entrance){
            entrance.destination = null;
            entrance.unlocked = false;
        }
        Object.values(room.players).forEach((player) => player.door = null);
    });
}

// `states` holds every room and the town is first. `pool` is every room to place (the easiest go first, so
// the first one hangs off the town's UP door, the one gap in its wall), `boss` goes last.
// Nothing is returned: the rooms are connected in place.
function generateMap(states, town, pool, boss, random){
    random = random || Math.random;
    const ordered = easiestFirst(pool, random);
    const start = ordered.shift();
    connectRooms(states, town, UP, start.room);

    const placed = [start];
    ordered.forEach(function(entry){
        hangOff(states, placed, entry, random);
        placed.push(entry);
    });
    hangOff(states, placed, boss, random, true);
}

// Connects `entry` to a random placed room that has a free side. The boss goes on the most recently
// placed room that can take it, which is the deepest, hardest end of the map.
function hangOff(states, placed, entry, random, deepest){
    const parents = placed.filter((candidate) => !candidate.noExits && freeSides(candidate.room).length > 0);
    if (parents.length == 0){
        throw new Error("No room has a free side left for another room");
    }
    const parent = deepest ? parents[parents.length - 1] : pick(parents, random);
    const side = pick(freeSides(parent.room), random);
    connectRooms(states, parent.room, side, entry.room);
}
