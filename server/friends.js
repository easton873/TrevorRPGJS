const {UP, LEFT, DOWN, RIGHT, SAFE_PLACE} = require('./constants.js');
const {getDistance, getCenter} = require("./utils");
const { roomWidth, roomHeight } = require('./algorithm/move.js');
const {createAll} = require('./moves.js');
const { entitySingleCollision } = require('./entity.js');
const { orientRoom } = require('./rotate.js');
    
module.exports = {
    handleFriends,
    createDoor,
    createSideDoor,
    createEntranceDoor,
    createExitDoor,
    createBuildingDoor,
    createBuildingExit,
    addDoor,
    connectRooms,
    findEntrance,
    findArrivalDoor,
    createTrainer,
    createTeacher,
    getTeacherMoves,
    createNurse,
    createUpgrader,
    createBanker,
    createHirer,
    createVillager,
}

function findStateIndex(states, state){
    for (let i = 0; i < states.length; ++i){
        if (states[i] == state){
            return i;
        }
    }
    return null;
}

function createDoor(states, x, y, direction, destination, requiredKills){
    if (!requiredKills){
        requiredKills = 0;
    }
    return {
        type: "door",
        pos: {
            x: x,
            y: y,
            direction: direction
        },
        destination: findStateIndex(states, destination),
        color: "#7E3535",
        unlocked: false,
        requiredKills: requiredKills,
        actionFunc: doorAction,
        collisionFunc: entitySingleCollision
    }
}

function createNPC(x, y, type){
    return {
        type: type,
        pos: {
            x: x, 
            y: y,
            direction: null
        },
        animation: 0,
        counter: 0,
        timer: 2,
        actionFunc: npcAction,
        collisionFunc: entitySingleCollision
    };
}

function createTrainer(x, y){
    return createNPC(x, y, "trainer");
}

// What every teacher sells. One list, made once, so the catalog clients ask for (static-data.js) is the same
// whether or not a teacher is in the safe place yet (the teacher moves in after the first boss).
let teacherMoves = null;
function getTeacherMoves(){
    if (!teacherMoves){
        teacherMoves = createAll();
    }
    return teacherMoves;
}

function createTeacher(x, y){
    let teacher = createNPC(x, y, "teacher");
    teacher.moves = getTeacherMoves();
    return teacher;
}

function createNurse(x, y){
    return createNPC(x, y, "nurse");
}

function createUpgrader(x, y){
    return createNPC(x, y, "upgrader");
}

function createBanker(x, y){
    return createNPC(x, y, "banker");
}

// A villager who only stands there and takes part in cut scenes: you can't talk to it (so, unlike the NPCs, it
// does nothing when you are near), and it is drawn as a plain white square until it has a picture.
function createVillager(x, y){
    const villager = createNPC(x, y, "villager");
    villager.actionFunc = function(){};
    return villager;
}

function createHirer(x, y){
    return createNPC(x, y, "hirer");
}

// door buisness

// A door sits in the middle of one side of a room and is two squares wide. `direction` is the side
// of the room it is on (UP is the top wall...), so it also says which way you walk out through it.
// `size` is the room (or just its gridsize, for a square one).
function createSideDoor(states, size, side, destination, requiredKills){
    const room = typeof size === "number" ? {gridsize: size} : size;
    const width = roomWidth(room);
    const height = roomHeight(room);
    switch(side){
        case UP:
            return createDoor(states, getCenter(width), 0, UP, destination, requiredKills);
        case DOWN:
            return createDoor(states, getCenter(width), height - 1, DOWN, destination, requiredKills);
        case LEFT:
            return createDoor(states, 0, getCenter(height), LEFT, destination, requiredKills);
        case RIGHT:
            return createDoor(states, width - 1, getCenter(height), RIGHT, destination, requiredKills);
    }
    throw new Error("Not a side of a room: " + side);
}

// Every room is built to be entered from the bottom, so the entrance is the one door a room is
// made with. It doesn't know where it leads until the room is connected (see connectRooms).
// requiredKills is how many kills it takes to leave through it, back the way you came.
function createEntranceDoor(gridsize, requiredKills){
    const door = createSideDoor([], gridsize, DOWN, null, requiredKills);
    door.entrance = true;
    return door;
}

// The way out of a boss room: on the far side from the entrance, back to the safe place (always room 0).
// Unlike the doors connectRooms adds, it is part of the room and survives the map being laid out again.
function createExitDoor(gridsize){
    const door = createSideDoor([], gridsize, UP, null, 0);
    door.destination = 0;
    door.exit = true;
    return door;
}

// A door in the wall of a building, on the outside, on `side` of it: it leads inside, and when you come back out you
// land on the square in front of it (`landing`), not on the door.
function createBuildingDoor(x, y, side, destination){
    const door = createDoor([], x, y, side, null, 0);
    door.destination = destination;
    door.landing = stepOut(door.pos, side);
    door.building = true;
    return door;
}

// The way out of a building's inside, on the side of the room you came in by (`side`): back to `destination`.
// It is part of the room, so it survives the map being laid out again.
// `at` is the square along that wall where the door starts; the middle if it is left out.
function createBuildingExit(room, side, destination, at){
    const door = createSideDoor([], room, side, null, 0);
    if (at !== undefined){
        if (side == UP || side == DOWN) door.pos.x = at;
        else door.pos.y = at;
    }
    door.destination = destination;
    door.exit = true;
    door.landing = stepOut(door.pos, oppositeSide(side)); // inside the room, away from the wall the door is in
    return door;
}

// The square one step from `pos` in the direction `side`.
function stepOut(pos, side){
    const step = {[UP]: [0, -1], [DOWN]: [0, 1], [LEFT]: [-1, 0], [RIGHT]: [1, 0]}[side];
    return {x: pos.x + step[0], y: pos.y + step[1]};
}

function findEntrance(room){
    return room.friends.find((friend) => friend.entrance) || null;
}

// Doors are added on the fly, to whichever side of the room (as it is now, rotated or not) you like.
function addDoor(states, room, side, destination, requiredKills){
    const door = createSideDoor(states, room, side, destination, requiredKills);
    room.friends.push(door);
    return door;
}

function oppositeSide(side){
    return (side + 1) % 4 + 1; // UP <-> DOWN, RIGHT <-> LEFT
}

// Puts a door on `side` of `parent` that leads to `child`, turns `child` so that its entrance is on
// the opposite side (the doors face each other) and points that entrance back at `parent`.
// requiredKills is for the door in `parent`; the one in `child` was set when the child was made.
// Connect a room to its parent before hanging its own rooms off it: that turns it.
function connectRooms(states, parent, side, child, requiredKills){
    orientRoom(child, oppositeSide(side));
    addDoor(states, parent, side, child, requiredKills);
    findEntrance(child).destination = findStateIndex(states, parent);
}

// Where you land when you come into `room` from room number `fromIndex`: at the door that leads
// back there. Rooms are only ever joined by doors in pairs, except the way out of a boss room, which goes
// straight back to the safe place: there you land at its first door.
function findArrivalDoor(room, fromIndex){
    return room.friends.find((friend) => friend.type == "door" && friend.destination === fromIndex) || findEntrance(room) ||
        room.friends.find((friend) => friend.type == "door");
}

function doorDistanceCheck(player, door){
    let secondBlockOfDoor;
    if (door.pos.direction == UP || door.pos.direction == DOWN){
        secondBlockOfDoor = {
            x: door.pos.x + 1,
            y: door.pos.y,
            direction: null
        }
    }
    else if (door.pos.direction == LEFT || door.pos.direction == RIGHT){
        secondBlockOfDoor = {
            x: door.pos.x,
            y: door.pos.y + 1,
            direction: null
        }
    }
    return getDistance(player.pos, door.pos) <= 1 ||
           getDistance(player.pos, secondBlockOfDoor) <= 1
}

function killedEnough(state, door){
    return state.type == SAFE_PLACE || state.killCount >= door.requiredKills;
}

function doorAction(state, door){
    if (door.disabled){
        return; // a door that does nothing (yet): not even a prompt
    }
    for (var key in state.players){
        let player = state.players[key];
        if (doorDistanceCheck(player, door)){
                player.door = door;
                door.unlocked = killedEnough(state, door);
        }
    }
}

function doorReset(state){
    for (var key in state.players){
        let player = state.players[key];
        if (player.door != null){
            if (!doorDistanceCheck(player, player.door)){
                player.door = null;
            }
        }
    }
}

function distanceCheck(player, npc, limit){
    return getDistance(player.pos, npc.pos) <= limit;
}

function npcAction(state, npc){
    npc.counter += 1;
    if (npc.counter >= npc.timer){
        npc.counter = 0;
        npc.animation = npc.animation ? 0 : 1;
    }
    for (var key in state.players){
        let player = state.players[key];
        if (distanceCheck(player, npc, 1)){
                player.npc = npc;
        }
    }
}

function npcReset(state){
    for (var key in state.players){
        let player = state.players[key];
        if (player.npc != null){
            if (!distanceCheck(player, player.npc, 1)){
                player.npc = null;
            }
        }
    }
}

// Teacher Business

function friendActions(state){
    state.friends.forEach(function(friend){
        friend.actionFunc(state, friend);
    })
}

function handleFriends(state){
    friendActions(state);
    doorReset(state);
    npcReset(state);
}