const {SAFE_PLACE, BATTLE_PLACE, UP, DOWN, LEFT, RIGHT,
    } = require('./constants.js');
const { createDimensions, obstacleHash, len } = require("./utils");
const { generateMap, disconnectRooms, seededRandom } = require('./generate.js');
const {createEntranceDoor, connectRooms,
createTrainer, createTeacher, createNurse, createUpgrader, createNpc, createBanker, createHirer} = require('./friends.js');
const { createDummy, createChaser, createLineWalker, createTrapper, createEnergyDemon, createShockwaver, createSeekerShooter, createChasingShooter, createFreezer, createBoss, createFireballGuy, createSpawner, createRandomEnemies, basicEnemies, createKamakaze, createStagnentShooter, createMagicBoltShooter,
    createMagicOrbShooter, createLichBoltShooter, createLightningShooter, createSiphonShooter } = require('./enemy.js');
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

// Every room is built to be entered from the bottom: this gives it the one door it is made with.
// requiredKills is how many kills it takes to leave through it, back the way you came.
function withEntrance(place, requiredKills){
    place.friends.push(createEntranceDoor(place.gridsize, requiredKills));
    return place;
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
    ])};
    return withEntrance(createBattlePlace(20, enemies, emptyList, [], obstacles, "stone_floor2", "intenseSong.mp3"));
}

function initFireballHole(){
    enemies = () => {return [createFireballGuy(7, 2), createFireballGuy(21, 3)]};
    let obstacles = () => {return createObstacles([
            createHole(createPos(10, 10), createDimensions(10, 10))
        ])};
    return withEntrance(createBattlePlace(30, enemies, emptyList, [], obstacles, "stone_floor2", "intenseSong.mp3"));
}

// Between the fireball place and the boss: seeker shooters and chasing shooters among a few scattered
// walls, with a pool of water off to one side of the middle.
function initSeekerRoom(){
    const enemies = () => [
        createSeekerShooter(4, 3), createSeekerShooter(25, 4), createSeekerShooter(15, 2),
        createChasingShooter(8, 10), createChasingShooter(22, 11), createChasingShooter(12, 16),
        createChasingShooter(26, 17),
    ];
    const obstacles = () => createObstacles([
        createWall(createPos(6, 7), createDimensions(4, 1)),
        createWall(createPos(20, 8), createDimensions(1, 4)),
        createWall(createPos(11, 13), createDimensions(1, 3)),
        createWall(createPos(24, 15), createDimensions(3, 1)),
        createWall(createPos(4, 19), createDimensions(1, 3)),
        createWater(createPos(16, 18), createDimensions(6, 4)),
    ]);
    return withEntrance(createBattlePlace(30, enemies, emptyList, [], obstacles, "stone_floor", "intenseSong.mp3"));
}

function initCrowdedPlace(){
    enemies = () => {
        let l = [];
        // rows of enemies, nearest the entrance (bottom) last: every other row is chasers
        for (let x = 29; x >= 2; x -= 3){
            for (let y = 0; y < 25; y += 2){
                let enemyFunc = function (x,y){return createLineWalker(x, y, randomDirection())};
                if ((29 - x) % 6 == 0){
                    enemyFunc = createChaser;
                }
                l.push(enemyFunc(x, y));
            }
        }
        return l;
    }
    return withEntrance(createBattlePlace(30, enemies, emptyList, [], emptyObstacles, "stone_floor", "intenseSong.mp3"));
}

// Starts with 10 enemies; one new enemy per tick while fewer than 10 are alive.
function initEndlessPlace(){
    const gridsize = 20;
    const MAX_ENEMIES = 10;
    let enemies = () => createRandomEnemies(MAX_ENEMIES, gridsize, 6);
    let place = createBattlePlace(gridsize, enemies, emptyList, [], emptyObstacles, "stone_floor", "intenseSong.mp3");
    place.spawner = createSpawner(MAX_ENEMIES);
    return withEntrance(place, 10);
}

// Like the endless room, but it only spawns chasers, line walkers and dummies.
function initBasicSpawnPlace(){
    const gridsize = 20;
    const MAX_ENEMIES = 10;
    let enemies = () => createRandomEnemies(MAX_ENEMIES, gridsize, 6, basicEnemies());
    let place = createBattlePlace(gridsize, enemies, emptyList, [], emptyObstacles, "stone_floor", "intenseSong.mp3");
    place.spawner = createSpawner(MAX_ENEMIES, basicEnemies());
    return withEntrance(place, 10);
}

// Right of the basic spawn room (20x20): a kamikaze waits far from the entrance, five stagnant shooters
// are spread around the room, and one more sits against the wall, level with the entrance door, so it has a shot at you
// the moment you come in (you arrive in line with it).
function initKamikazeRoom(){
    const enemies = () => [
        createKamakaze(10, 1),
        createMagicBoltShooter(1, 19),
        createStagnentShooter(3, 4), createMagicBoltShooter(16, 4),
        createMagicBoltShooter(3, 12), createStagnentShooter(16, 12),
        createStagnentShooter(10, 9),
    ];
    return withEntrance(createBattlePlace(20, enemies, emptyList, [], emptyObstacles, "stone_floor", "intenseSong.mp3"));
}

// North of the kamikaze room (20x20): chasing shooters that fire magic orbs and lichbolts instead of magic bolts.
function initOrbRoom(){
    const enemies = () => [
        createMagicOrbShooter(3, 3), createMagicOrbShooter(10, 5), createMagicOrbShooter(16, 3),
        createLichBoltShooter(4, 9), createLichBoltShooter(10, 11), createLichBoltShooter(15, 9),
    ];
    // Two walls divide the room into thirds. They stop 2 squares short of the top wall and 2 short of the bottom.
    const obstacles = () => createObstacles([
        createWall(createPos(6, 2), createDimensions(1, 16)),
        createWall(createPos(13, 2), createDimensions(1, 16)),
    ]);
    return withEntrance(createBattlePlace(20, enemies, emptyList, [], obstacles, "stone_floor", "intenseSong.mp3"));
}

// North of the orb room (20x20): 2 chasing shooters that fire lightning and 3 that fire siphon health.
function initLightningRoom(){
    const enemies = () => [
        createLightningShooter(4, 4), createLightningShooter(15, 4),
        createSiphonShooter(3, 7), createSiphonShooter(10, 7), createSiphonShooter(16, 7),
    ];
    // A 2 thick border of lava around the room, with a break (2 wide, where a door sits) in the middle of every
    // side, since any of them can end up with a door on it.
    const obstacles = () => createObstacles([
        createLava(createPos(0, 0), createDimensions(9, 2)),      // top, up to the door
        createLava(createPos(11, 0), createDimensions(9, 2)),     // top, past the door
        createLava(createPos(0, 2), createDimensions(2, 7)),      // left, above the door
        createLava(createPos(0, 11), createDimensions(2, 7)),     // left, below the door
        createLava(createPos(18, 2), createDimensions(2, 7)),     // right, above the door
        createLava(createPos(18, 11), createDimensions(2, 7)),    // right, below the door
        createLava(createPos(0, 18), createDimensions(9, 2)),     // bottom, up to the door
        createLava(createPos(11, 18), createDimensions(9, 2)),    // bottom, past the door
    ]);
    return withEntrance(createBattlePlace(20, enemies, emptyList, [], obstacles, "stone_floor", "intenseSong.mp3"));
}

function initBossTest(){
    let gridsize = 30;
    let enemies = () => {return [createBoss(createPos(2, 10), 100, "#FFFFFF", 5, 100)];};
    let obstacles = () => {return createObstacles([
        createHole(createPos(0, 15), createDimensions(gridsize, 2))
])}
    return withEntrance(createBattlePlace(gridsize, enemies, emptyList, [], obstacles, "stone_floor", "bossMusic.m4a"), 1);
}

// The trapper room: a 3 thick square moat of water rings the middle, with a couple of free squares
// between it and the entrance, and two trappers and six magic bolt shooters wait inside it.
function initTrapperPlace(){
    const gridsize = 30;
    const enemies = () => [
        createTrapper(15, 12), createTrapper(14, 17),
        createChasingShooter(20, 9), createChasingShooter(20, 20),
        createChasingShooter(9, 9), createChasingShooter(9, 20),
        createChasingShooter(19, 14), createChasingShooter(10, 15),
    ];
    const obstacles = () => createObstacles([
        createWater(createPos(3, 3), createDimensions(3, 24)),
        createWater(createPos(24, 3), createDimensions(3, 24)),
        createWater(createPos(6, 3), createDimensions(18, 3)),
        createWater(createPos(6, 24), createDimensions(18, 3)),
    ]);
    return withEntrance(createBattlePlace(gridsize, enemies, emptyList, [], obstacles, "stone_floor", "intenseSong.mp3"));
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
    return withEntrance(createBattlePlace(20, enemies, emptyList, [], emptyObstacles, "stone_floor", "intenseSong.mp3"));
}

// South of the trapper room: a handful of energy demons spread across an open room.
function initEnergyDemonRoom(){
    const enemies = () => [
        createEnergyDemon(4, 4), createEnergyDemon(15, 4),
        createEnergyDemon(9, 9), createEnergyDemon(3, 13),
        createEnergyDemon(16, 12),
    ];
    return withEntrance(createBattlePlace(20, enemies, emptyList, [], emptyObstacles, "stone_floor", "intenseSong.mp3"));
}

// Left of the energy demon room: three shockwavers in an open room.
function initShockwaverRoom(){
    const enemies = () => [
        createShockwaver(4, 5), createShockwaver(15, 5), createShockwaver(10, 10),
    ];
    return withEntrance(createBattlePlace(20, enemies, emptyList, [], emptyObstacles, "stone_floor", "intenseSong.mp3"));
}

// North of the shockwaver room (30x30): 3 fireball throwers, 2 trappers, 2 chasers and 3 dummies, with a
// few pools of lava, mostly around the middle.
const LAVA_ROOM_ENEMIES = () => [
    createFireballGuy(6, 6), createFireballGuy(23, 6), createFireballGuy(15, 12),
    createTrapper(8, 18), createTrapper(22, 18),
    createChaser(13, 8), createChaser(17, 16),
    createDummy(10, 4), createDummy(20, 10), createDummy(4, 14),
];

// Four pools: one in the top left corner and three around the middle. The lanes through the middle (the 6
// columns and 6 rows around the centre) stay clear, so whichever sides the doors end up on, nothing is in
// front of them.
function initLavaRoom(){
    const gridsize = 30;
    const obstacles = () => createObstacles([
        createLava(createPos(2, 2), createDimensions(4, 3)),    // the corner one
        createLava(createPos(8, 8), createDimensions(4, 4)),
        createLava(createPos(18, 6), createDimensions(3, 3)),
        createLava(createPos(18, 19), createDimensions(3, 3)),
    ]);
    return withEntrance(createBattlePlace(gridsize, LAVA_ROOM_ENEMIES, emptyList, [], obstacles, "stone_floor", "intenseSong.mp3"));
}

const townPlace = initTownPlace();
const starterPlace = initStarterPlace();
const fireballHole = initFireballHole();
const crowdedPlace = initCrowdedPlace();
const seekerPlace = initSeekerRoom();
const bossPlace = initBossTest();
const endlessPlace = initEndlessPlace();
const basicSpawnPlace = initBasicSpawnPlace();
const kamikazePlace = initKamikazeRoom();
const orbPlace = initOrbRoom();
const lightningPlace = initLightningRoom();
const trapperPlace = initTrapperPlace();
const icePlace = initIceRoom();
const demonPlace = initEnergyDemonRoom();
const shockwaverPlace = initShockwaverRoom();
const lavaPlace = initLavaRoom();

function initStates(){
    const states =  [
        townPlace,
        starterPlace,
        fireballHole,
        crowdedPlace,
        bossPlace,
        endlessPlace,
        trapperPlace,
        icePlace,
        demonPlace,
        shockwaverPlace,
        seekerPlace,
        lavaPlace,
        basicSpawnPlace,
        kamikazePlace,
        orbPlace,
        lightningPlace
    ];
    if (USE_GENERATED_MAP){
        buildGeneratedMap(states);
        // Whenever everyone is back in the safe place (see resetRoomsOnSafeArrival) the map is dealt out again.
        // Not enumerable, so it isn't mistaken for a room.
        Object.defineProperty(states, "regenerate", {value: function(){
            disconnectRooms(states);
            buildGeneratedMap(states);
        }});
    }
    else{
        setupDoors(states);
    }
    return states
}

// Off: the hand-built map below (setupDoors). On: every room is dealt out at random by generateMap,
// easiest first, with the boss at the end. Rooms are only ever connected once, so it is one or the other.
// The tests set HAND_BUILT_MAP, since they expect rooms where the hand-built map puts them.
const USE_GENERATED_MAP = !(typeof process !== 'undefined' && process.env && process.env.HAND_BUILT_MAP);

function buildGeneratedMap(states){
    const seed = Math.floor(Math.random() * 4294967296);
    console.log("Map seed: " + seed);
    const [start, pool, boss] = generatedRooms();
    generateMap(states, townPlace, start, pool, boss, seededRandom(seed));
}

// Difficulty of each battle room for generateMap: 0 is the easiest. Rooms not listed are 2.
// noExits: its walls or lava would block a door, so nothing is hung off it (no room needs it at the moment).
function generatedRooms(){
    const difficulty = new Map([[starterPlace, 0], [basicSpawnPlace, 1]]);
    const noExits = new Set([]);
    const entry = (room) => ({room: room, difficulty: difficulty.has(room) ? difficulty.get(room) : 2, noExits: noExits.has(room)});
    const pool = [fireballHole, crowdedPlace, seekerPlace, endlessPlace, basicSpawnPlace, kamikazePlace, orbPlace,
        lightningPlace, trapperPlace, icePlace, demonPlace, shockwaverPlace, lavaPlace].map(entry);
    return [entry(starterPlace), pool, {room: bossPlace, difficulty: 3}];
}

// The map. connectRooms(states, parent, side, child, kills) hangs `child` off `side` of `parent`
// (kills is what the parent's door asks for), turning the child so its entrance faces the parent, so
// connect a room to its parent before hanging rooms off it. Sides are the room as it ended up.
//
//                    boss
//                     |
//                   endless
//                     |
//                   seeker                       lightning
//                     |                              |
//          ice    fireball hole                     orb
//           |         |                              |
// crowded - trapper - starter - basic spawner - kamikaze
//             |       |
//   shockwaver-demon town
//       |
//      lava
function setupDoors(states){
    connectRooms(states, townPlace, UP, starterPlace);
    connectRooms(states, starterPlace, UP, fireballHole, 2);
    connectRooms(states, starterPlace, LEFT, trapperPlace);
    connectRooms(states, starterPlace, RIGHT, basicSpawnPlace);
    connectRooms(states, basicSpawnPlace, RIGHT, kamikazePlace);
    connectRooms(states, kamikazePlace, UP, orbPlace);
    connectRooms(states, orbPlace, UP, lightningPlace);
    connectRooms(states, fireballHole, UP, seekerPlace);
    connectRooms(states, seekerPlace, UP, endlessPlace);
    connectRooms(states, endlessPlace, UP, bossPlace);
    connectRooms(states, trapperPlace, LEFT, crowdedPlace);
    connectRooms(states, trapperPlace, UP, icePlace);
    connectRooms(states, trapperPlace, DOWN, demonPlace);
    connectRooms(states, demonPlace, LEFT, shockwaverPlace);
    connectRooms(states, shockwaverPlace, UP, lavaPlace);
}

const states = initStates();

module.exports = {
    states,
}
