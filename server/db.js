const {SAFE_PLACE, BATTLE_PLACE, UP, DOWN, LEFT, RIGHT,
    } = require('./constants.js');
const { createDimensions, obstacleHash, len } = require("./utils");
const {createDoor, createTopDoor, createBottomDoor, createLeftDoor, createRightDoor,
createTrainer, createTeacher, createNurse, createUpgrader, createNpc, createBanker, createHirer} = require('./friends.js');
const { createDummy, createChaser, createLineWalker, createTrapper, createChasingShooter, createFreezer, createBoss, createFireballGuy, createSpawner, createRandomEnemies } = require('./enemy.js');
const { createPos, randomDirection } = require('./algorithm/move.js');
const { createObstacles, createLava, createWall, createHole, createWater } = require('./obstacles.js');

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
        enemiesFunc: enemiesFunc,
        enemies: enemiesFunc(),
        friends: friends,
        alliesFunc: alliesFunc,
        allies: alliesFunc(),
        goodGuys: [],
        all: [],
        obstaclesFunc: obstaclesFunc,
        obstacles: obstaclesFunc(),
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

function initTownPlace(){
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
        createHirer(Math.floor(GRID_SIZE * .5), Math.floor(GRID_SIZE * .7)),
    ];
    return createPlace(GRID_SIZE, emptyList, emptyList, friends, 
    obstacles, "grass", SAFE_PLACE, "passiveSong.mp3");
}

function initStarterPlace(){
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

function initCrowdedPlace(){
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

// Room names: town (safe start) -> starter room -> trapper room (left of starter) -> crowded room
// (left of trapper). The door in is on the right; a 3 thick square moat of water rings the middle,
// and two trappers and six magic bolt shooters wait inside it.
function initTrapperPlace(){
    const gridsize = 30;
    const enemies = () => [
        createTrapper(12, 14), createTrapper(17, 15),
        createChasingShooter(9, 9), createChasingShooter(20, 9),
        createChasingShooter(9, 20), createChasingShooter(20, 20),
        createChasingShooter(14, 10), createChasingShooter(15, 19),
    ];
    const obstacles = () => createObstacles([
        createWater(createPos(3, 3), createDimensions(24, 3)),
        createWater(createPos(3, 24), createDimensions(24, 3)),
        createWater(createPos(3, 6), createDimensions(3, 18)),
        createWater(createPos(24, 6), createDimensions(3, 18)),
    ]);
    return createBattlePlace(gridsize, enemies, emptyList, [], obstacles, "stone_floor", "intenseSong.mp3");
}

// Up from the trapper room: scattered line walkers, and a freezer (ice bolts) near each upper corner.
function initIceRoom(){
    const enemies = () => [
        createFreezer(2, 2), createFreezer(17, 2),
        createLineWalker(5, 6, RIGHT), createLineWalker(14, 7, LEFT),
        createLineWalker(9, 4, DOWN), createLineWalker(3, 11, UP),
        createLineWalker(16, 12, DOWN), createLineWalker(8, 14, RIGHT),
        createLineWalker(12, 10, LEFT), createLineWalker(6, 16, UP),
    ];
    return createBattlePlace(20, enemies, emptyList, [], emptyObstacles, "stone_floor", "intenseSong.mp3");
}

const townPlace = initTownPlace();
const starterPlace = initStarterPlace();
const fireballHole = initFireballHole();
const crowdedPlace = initCrowdedPlace();
const bossPlace = initBossTest();
const endlessPlace = initEndlessPlace();
const trapperPlace = initTrapperPlace();
const icePlace = initIceRoom();

function initStates(){
    const states =  [
        townPlace,
        starterPlace,
        fireballHole,
        crowdedPlace,
        bossPlace,
        endlessPlace,
        trapperPlace,
        icePlace
    ];
    setupDoors(states);
    return states
}

function setupDoors(states){
    townPlace.friends.push(createTopDoor(states, townPlace.gridsize, starterPlace));
    starterPlace.friends.push(createBottomDoor(states, starterPlace.gridsize, townPlace),
     createTopDoor(states, starterPlace.gridsize, fireballHole, 2),
     createLeftDoor(states, starterPlace.gridsize, trapperPlace, 0),
     createRightDoor(states, starterPlace.gridsize, endlessPlace, 0));
    fireballHole.friends.push(createBottomDoor(states, fireballHole.gridsize, starterPlace),
     createTopDoor(states, fireballHole.gridsize, bossPlace, 0));
    trapperPlace.friends.push(createRightDoor(states, trapperPlace.gridsize, starterPlace, 0),
     createLeftDoor(states, trapperPlace.gridsize, crowdedPlace, 0),
     createTopDoor(states, trapperPlace.gridsize, icePlace, 0));
    icePlace.friends.push(createBottomDoor(states, icePlace.gridsize, trapperPlace, 0));
    crowdedPlace.friends.push(createRightDoor(states, crowdedPlace.gridsize, trapperPlace, 0));
    bossPlace.friends.push(createBottomDoor(states, bossPlace.gridsize, fireballHole, 1));
    endlessPlace.friends.push(createLeftDoor(states, endlessPlace.gridsize, starterPlace, 10));
}

const states = initStates();

module.exports = {
    states,
}
