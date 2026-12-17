// The building blocks for making a room. db.js builds the world's rooms from these; a room spawner
// (see room-spawners.js) builds its own room from them too.

const { BATTLE_PLACE } = require('./constants.js');
const { defaultTick } = require('./room-behaviors.js');
const { defaultOnEmpty } = require('./rooms.js');

module.exports = {
    emptyList,
    emptyObstacles,
    createPlace,
    createBattlePlace,
};

function emptyList(){
    return [];
}

function emptyObstacles(){
    return {content: [], lookup: {}};
}

function createPlace(GRID_SIZE, enemiesFunc, alliesFunc, friends, obstaclesFunc, image, type, music){
    let gameState = {
        players: {},
        projectiles: [],
        transfers: [],  // requests to move players between rooms, run by the engine after each frame
        enemiesFunc: enemiesFunc,
        enemies: enemiesFunc(),
        friends: friends,
        alliesFunc: alliesFunc,
        allies: alliesFunc(),
        goodGuys: [],
        all: [],
        obstaclesFunc: obstaclesFunc,
        obstacles: obstaclesFunc(),
        id: null,               // set when the room is registered (see rooms.js); doors lead to a room by its id
        lifetime: "permanent",  // or "temporary": made for one cast of a spell and thrown away when empty
        onTick: defaultTick(type),  // what this room does each frame beyond the shared steps (room-behaviors.js)
        afterTick: null,            // after each frame, for a room that moves players elsewhere: afterTick(room, world)
        onEmpty: defaultOnEmpty,    // when the last player leaves: onEmpty(room, world)
        allowsSpawnedRooms: type == BATTLE_PLACE,  // spells that make a room (rest wave, duel) only work in these
        gridsize: GRID_SIZE,
        backgroundImage: image,
        type: type,
        music: music,
    }
    return gameState;
}

function createBattlePlace(gridsize, enemiesFunc, alliesFunc, friends, obstaclesFunc, color, music){
    let place = createPlace(gridsize, enemiesFunc, alliesFunc, friends, obstaclesFunc, color, BATTLE_PLACE, music);
    place.killCount = 0;
    return place;
}
