const {SAFE_PLACE, BATTLE_PLACE, UP, DOWN, LEFT, RIGHT,
    } = require('./constants.js');
const { createDimensions, obstacleHash, len } = require("./utils");
const {createDoor, createTopDoor, createBottomDoor, createLeftDoor, createRightDoor,
createTrainer, createTeacher, createNurse, createUpgrader, createNpc, createBanker} = require('./friends.js');
const { createDummy, createChaser, createLineWalker, createFreezer, createBoss, createFireballGuy, createSpawner, createRandomEnemies } = require('./enemy.js');
const { createPos, randomDirection } = require('./algorithm/move.js');
const { createObstacles, createLava, createWall, createHole } = require('./obstacles.js');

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
        allowsInstances: type == BATTLE_PLACE,  // spells that make an instance (rest wave, duel) only work in these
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

function initHomePlace(){
    const GRID_SIZE = 30;
    let obstacles = () => {return createObstacles([
        createWall(createPos(0, 0), createDimensions(14, 1)),
        createWall(createPos(16, 0), createDimensions(14, 1)),
    ])};
    let friends = [ 
        createTrainer(Math.floor(GRID_SIZE * .2), Math.floor(GRID_SIZE / 2)),
        createTeacher(Math.floor(GRID_SIZE * .8), Math.floor(GRID_SIZE * .4)),
        createNurse(Math.floor(GRID_SIZE * .6), Math.floor(GRID_SIZE * .9)),
        createUpgrader(Math.floor(GRID_SIZE * .3), Math.floor(GRID_SIZE * .2)),
        createBanker(Math.floor(GRID_SIZE * .15), Math.floor(GRID_SIZE * .85)),
    ];
    return createPlace(GRID_SIZE, emptyList, emptyList, friends, 
    obstacles, "grass", SAFE_PLACE, "passiveSong.mp3");
}

function initFirstPlace(){
    enemies = () => {return [createChaser(15, 3), createDummy(5, 3), createLineWalker(7, 6, DOWN)]};
    let obstacles = () => {return createObstacles([
            createWall(createPos(7, 10), createDimensions(7, 1)),
            createLava(createPos(18, 18), createDimensions(2, 2)),
    ])};
    return createBattlePlace(20, enemies, emptyList, [], obstacles, "stone_floor2", "intenseSong.mp3");
}

function initFireballHole(){
    enemies = () => {return [createFireballGuy(7, 2), createFireballGuy(21, 3)]};
    let obstacles = () => {return createObstacles([
            createHole(createPos(10, 10), createDimensions(10, 10))
        ])};
    return createBattlePlace(30, enemies, emptyList, [], obstacles, "stone_floor2", "intenseSong.mp3")
}

function initArmyPlace(){
    enemies = () => {
        let l = [];
        for (let y = 0; y < 30; y += 3){
            for (let x = 0; x < 25; x += 2){
                let enemyFunc = function (x,y){return createLineWalker(x, y, randomDirection())};
                if (y % 6 == 0){
                    enemyFunc = createChaser;
                }
                l.push(enemyFunc(x, y));
            }
        }
        return l;
    }
    return createBattlePlace(30, enemies, emptyList, [], emptyObstacles, "stone_floor", "intenseSong.mp3");
}

// Starts with 10 enemies; one new enemy per tick while fewer than 10 are alive.
function initEndlessPlace(){
    const gridsize = 20;
    const MAX_ENEMIES = 10;
    let enemies = () => createRandomEnemies(MAX_ENEMIES, gridsize, 6);
    let place = createBattlePlace(gridsize, enemies, emptyList, [], emptyObstacles, "stone_floor", "intenseSong.mp3");
    place.spawner = createSpawner(MAX_ENEMIES);
    return place;
}

function initBossTest(){
    let gridsize = 30;
    let enemies = () => {return [createBoss(createPos(2, 10), 100, "#FFFFFF", 5, 100)];};
    let obstacles = () => {return createObstacles([
        createHole(createPos(0, 15), createDimensions(gridsize, 2))
])}
    return createBattlePlace(gridsize, enemies, emptyList, [], obstacles, "stone_floor", "bossMusic.m4a");
}

const homePlace = initHomePlace();
const firstPlace = initFirstPlace();
const fireballHole = initFireballHole();
const armyPlace = initArmyPlace();
const bossPlace = initBossTest();
const endlessPlace = initEndlessPlace();

function initStates(){
    const states =  [
        homePlace,
        firstPlace,
        fireballHole,
        armyPlace,
        bossPlace,
        endlessPlace
    ];
    states.forEach((room, i) => { room.id = i; }); // doors lead to a room by id, so they come first
    setupDoors(states);
    return states
}

function setupDoors(states){
    homePlace.friends.push(createTopDoor(homePlace.gridsize, firstPlace));
    firstPlace.friends.push(createBottomDoor(firstPlace.gridsize, homePlace),
     createTopDoor(firstPlace.gridsize, fireballHole, 2),
     createLeftDoor(firstPlace.gridsize, armyPlace, 0),
     createRightDoor(firstPlace.gridsize, endlessPlace, 0));
    fireballHole.friends.push(createBottomDoor(fireballHole.gridsize, firstPlace),
     createTopDoor(fireballHole.gridsize, bossPlace, 0));
    armyPlace.friends.push(createRightDoor(armyPlace.gridsize, firstPlace, 0));
    bossPlace.friends.push(createBottomDoor(bossPlace.gridsize, fireballHole, 1));
    endlessPlace.friends.push(createLeftDoor(endlessPlace.gridsize, firstPlace, 10));
}

const states = initStates();

// A quiet 10x10 room made for one cast of the rest wave: no enemies, and one door back to the room
// the group left. Not part of `states`: the engine keeps it only while someone is inside.
function createRestRoom(origin){
    const size = 10;
    const room = createPlace(size, emptyList, emptyList, [], emptyObstacles, "grass", SAFE_PLACE, "passiveSong.mp3");
    room.friends.push(createBottomDoor(size, origin));
    return room;
}

// A private 10x10 arena for one duel. No door: you leave by winning (or by dying). The engine puts
// the one enemy in.
function createDuelRoom(){
    const room = createBattlePlace(10, emptyList, emptyList, [], emptyObstacles, "stone_floor", "intenseSong.mp3");
    return room;
}

module.exports = {
    states,
    createRestRoom,
    createDuelRoom,
}
