const {UP, LEFT, DOWN, RIGHT, SAFE_PLACE} = require('./constants.js');
const {getDistance, spawnTop, spawnRight, spawnLeft, spawnBottom, getCenter} = require("./utils");
const {createAll} = require('./moves.js');
const { entitySingleCollision } = require('./entity.js');
    
module.exports = {
    handleFriends,
    createDoor,
    createTopDoor,
    createBottomDoor,
    createLeftDoor,
    createRightDoor,
    createTrainer,
    createTeacher,
    createNurse,
    createUpgrader,
    createBanker,
    createHirer,
}

function findStateIndex(states, state){
    for (let i = 0; i < states.length; ++i){
        if (states[i] == state){
            return i;
        }
    }
    return null;
}

function createDoor(states, x, y, direction, destination, spawnFunc, requiredKills){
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
        spawnFunc: spawnFunc,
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

function createTeacher(x, y){
    let teacher = createNPC(x, y, "teacher");
    teacher.moves = createAll();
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

function createHirer(x, y){
    return createNPC(x, y, "hirer");
}

// door buisness

function createTopDoor(states, gridsize, destination, requiredKills,){
    return createDoor(states, getCenter(gridsize), 0, UP, destination, spawnBottom, requiredKills);
}

function createBottomDoor(states, gridsize, destination, requiredKills){
    return createDoor(states, getCenter(gridsize), gridsize - 1, DOWN, destination, spawnTop, requiredKills);
}

function createLeftDoor(states, gridsize, destination, requiredKills){
    return createDoor(states, 0, getCenter(gridsize), LEFT, destination, spawnRight, requiredKills);
}

function createRightDoor(states, gridsize, destination, requiredKills){
    return createDoor(states, gridsize - 1, getCenter(gridsize), RIGHT, destination, spawnLeft, requiredKills);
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