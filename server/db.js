const {SAFE_PLACE, BATTLE_PLACE, UP, DOWN, LEFT, RIGHT, FRAME_RATE,
    } = require('./constants.js');
const { createDimensions, obstacleHash, len, getCenter } = require("./utils");
const { generateMap, roomGroup, disconnectRooms, seededRandom } = require('./generate.js');
const { progress } = require('./progress.js');
const {createEntranceDoor, createExitDoor, connectRooms,
createTrainer, createTeacher, createNurse, createUpgrader, createNpc, createBanker, createHirer, createVillager,
createBuildingDoor, createBuildingExit} = require('./friends.js');
const { createDummy, createEvilHexagon, createChaser, createLineWalker, createTrapper, createEnergyDemon, createShockwaver, createSeekerShooter, createChasingShooter, createFreezer, createBoss, createFireballGuy, createSpawner, createRandomEnemies, basicEnemies, createKamakaze, createStagnentShooter, createMagicBoltShooter,
    createMagicOrbShooter, createLichBoltShooter, createLightningShooter, createSiphonShooter, createSummoner } = require('./enemy.js');
const { createPos, randomDirection } = require('./algorithm/move.js');
const { actor, addScene } = require('./scenes.js');
const { createObstacles, createLava, createRoad, createFloor, createWall, createHole, createWater, removeObstacle } = require('./obstacles.js');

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
        scenes: [],     // the cut scenes this room can play (see scenes.js)
        scene: null,    // the one playing now
        scenesSeen: {}, // the ones that have been played since the room was last reset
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

// A room that is not square.
function sized(place, width, height){
    place.width = width;
    place.height = height;
    place.gridsize = Math.max(width, height);
    return place;
}

// Everyone who lives in the safe place. The trainer, upgrader and nurse are always there; the rest move in as
// bosses are beaten (see applyTownPhase). The banker lives in the bank, a building: it is there from the start,
// but its door only opens once the banker has moved in.
const TOWN_WIDTH = 50;
const TOWN_HEIGHT = 40;
// Where you land in the town when you walk out of the intro, and when you come back to life.
const TOWN_SPAWN = {x: Math.floor(TOWN_WIDTH / 2), y: TOWN_HEIGHT - 3};
// The trainer and upgrader live in the house: the upgrader at its north end, the trainer at its west end.
const trainerNpc = createTrainer(1, 3);
const teacherNpc = createTeacher(38, 16);
const nurseNpc = createNurse(8, 4);
const upgraderNpc = createUpgrader(3, 1);
const bankerNpc = createBanker(4, 2);
const hirerNpc = createHirer(20, 26);
const TOWN_NPCS = [teacherNpc, hirerNpc];
const TOWN_UNLOCKED_BY = new Map([
    [teacherNpc, 'firstBossBeaten'],
    [hirerNpc, 'secondBossBeaten'],
]);

// The way out of a boss room: back to the town, landing down at the bottom of the village where you spawn, not at a building's door.
function bossExitDoor(gridsize){
    const door = createExitDoor(gridsize);
    door.arrival = Object.assign({}, TOWN_SPAWN);
    return door;
}

// A building in the town is a white block you can't walk through, with a two wide doorway in the middle of one
// side (`side`: which way the door faces). Its door leads to a room of its own (a safe place inside the safe place).
// `picture` stretches one picture (res/bg/<name>.png) over the whole building instead of plain white. The doorway is in
// the middle of its side unless `doorAt` says which square along the side it starts at.
function buildingDoorSpot(building){
    const middle = building.doorAt === undefined ? getCenter(building.size) : building.doorAt;
    switch(building.side){
        case DOWN: return {x: building.x + middle, y: building.y + building.size - 1};
        case UP: return {x: building.x + middle, y: building.y};
        case LEFT: return {x: building.x, y: building.y + middle};
        case RIGHT: return {x: building.x + building.size - 1, y: building.y + middle};
    }
}

// The building's tiles, a row at a time, with runs of the same colour joined into one wall, and rows stacked up (frames are sent often).
function buildingWalls(building){
    const spot = buildingDoorSpot(building);
    const sideways = building.side == UP || building.side == DOWN;
    const walls = [];
    const tileImage = function(i, j){
        const x = building.x + i;
        const y = building.y + j;
        const inDoorway = sideways ? (y == spot.y && (x == spot.x || x == spot.x + 1)) :
                                     (x == spot.x && (y == spot.y || y == spot.y + 1));
        if (inDoorway){
            return null;
        }
        if (building.picture){
            return building.picture; // every tile of it is the same wall: the picture is told which tile each square is
        }
        return "white";
    };
    for (let j = 0; j < building.size; ++j){
        let runStart = 0;
        for (let i = 1; i <= building.size; ++i){
            const image = tileImage(runStart, j);
            if (i < building.size && tileImage(i, j) == image){
                continue;
            }
            if (image){
                const wall = createWall(createPos(building.x + runStart, building.y + j), createDimensions(i - runStart, 1), image);
                if (building.picture){
                    // one picture (bank.png) stretched over the whole building: where its corner is and how many squares across
                    wall.picture = {name: building.picture, x: building.x, y: building.y, size: building.size};
                }
                walls.push(wall);
            }
            runStart = i;
        }
    }
    return stackRuns(walls);
}

// Joins runs that sit directly on top of each other, with the same width, left edge and image, into one taller wall.
function stackRuns(walls){
    const stacked = [];
    walls.forEach(function(wall){
        const above = stacked.find((other) => other.image == wall.image && other.pos.x == wall.pos.x &&
            other.dimensions.x == wall.dimensions.x && other.pos.y + other.dimensions.y == wall.pos.y);
        if (above){
            above.dimensions.y += wall.dimensions.y;
        }
        else{
            stacked.push(wall);
        }
    });
    return stacked;
}

// Which buildings the town has, where, and what unlocks the door (nothing: always open). `room` (the inside) is set below.
const TOWN_BUILDINGS = [
    {name: "bank", x: 13, y: 5, size: 6, side: DOWN, picture: "bank", unlockedBy: 'firstBossBeaten'},
    {name: "hospital", x: 29, y: 5, size: 8, side: LEFT, doorAt: 1, picture: "hospital"},
    {name: "house", x: 12, y: 18, size: 6, side: RIGHT, picture: "house"},
].map(function(building){
    const spot = buildingDoorSpot(building);
    return Object.assign(building, {door: createBuildingDoor(spot.x, spot.y, building.side, null)});
});

// Cracks in the walls of the buildings in the starter village (which is run down, with dead grass: nobody has moved in). Each is
// [building, squares along from its left edge, squares down from its top, which of the three pictures]. A crack
// is a picture over one square of wall (a decoration: see paint.js), so none of them may be a doorway.
const VILLAGE_CRACKS = [
    ["bank", 1, 1, 1], ["bank", 4, 3, 2], ["bank", 1, 5, 3], ["bank", 3, 0, 1], ["bank", 0, 3, 3], ["bank", 5, 4, 2],
    ["hospital", 2, 2, 3], ["hospital", 6, 4, 1], ["hospital", 3, 6, 2], ["hospital", 7, 7, 3],
    ["hospital", 0, 5, 2], ["hospital", 5, 1, 2], ["hospital", 1, 7, 1], ["hospital", 4, 3, 3],
    ["house", 1, 2, 2], ["house", 4, 1, 3], ["house", 3, 4, 1], ["house", 0, 5, 3], ["house", 2, 0, 1], ["house", 4, 5, 2],
];
function villageCracks(){
    return VILLAGE_CRACKS.map(function([name, across, down, picture]){
        const building = TOWN_BUILDINGS.find((one) => one.name == name);
        return {image: "crack_" + picture, x: building.x + across, y: building.y + down};
    });
}

// The cobblestone road: down the middle from the way to the rooms to where you spawn, with a branch to the
// front of each building's door and to each NPC who stands in the open.
function townRoads(){
    const left = getCenter(TOWN_WIDTH);
    const roads = [createRoad(createPos(left, 1), createDimensions(2, TOWN_HEIGHT - 1))];
    TOWN_BUILDINGS.forEach(function(building){
        const landing = building.door.landing;
        const from = Math.min(landing.x, left);
        const to = Math.max(landing.x, left + 1);
        roads.push(createRoad(createPos(from, landing.y), createDimensions(to - from + 1, 2)));
    });
    // and to the teacher and the hirer, who stand out in the open (once the bosses are beaten): the roads are there already
    [teacherNpc, hirerNpc].forEach(function(npc){
        const from = npc.pos.x < left ? npc.pos.x : left;
        const to = npc.pos.x < left ? left + 1 : npc.pos.x;
        roads.push(createRoad(createPos(from, npc.pos.y), createDimensions(to - from + 1, 2)));
    });
    return roads;
}

// The fountain: a 4x4 pool with a ring of stone tile round it (so 6x6), just south of the teacher and the path to him, the
// ring's top row touching the path. In the starter village it has dried out: the stone floor shows where the water is.
// (The water slows you, as water does; the rest is only to look at.)
const FOUNTAIN_POOL = 4;
const FOUNTAIN_SIZE = FOUNTAIN_POOL + 2;
function fountainSpot(){
    // the path to the teacher runs along the teacher's row and the one below, ending at the teacher: the ring goes right below
    // it, its last column under the teacher
    return {x: teacherNpc.pos.x - (FOUNTAIN_SIZE - 1), y: teacherNpc.pos.y + 2};
}

function fountain(dried){
    const at = fountainSpot();
    const strip = (x, y, across, down) => createFloor(createPos(x, y), createDimensions(across, down), "stone_tile");
    const inside = createPos(at.x + 1, at.y + 1);
    const pool = createDimensions(FOUNTAIN_POOL, FOUNTAIN_POOL);
    const water = dried ? createFloor(inside, pool, "stone_floor") : Object.assign(createWater(inside, pool), {image: "water_flowing"});
    return [
        strip(at.x, at.y, FOUNTAIN_SIZE, 1),
        strip(at.x, at.y + FOUNTAIN_SIZE - 1, FOUNTAIN_SIZE, 1),
        strip(at.x, at.y + 1, 1, FOUNTAIN_POOL),
        strip(at.x + FOUNTAIN_SIZE - 1, at.y + 1, 1, FOUNTAIN_POOL),
        water,
    ];
}

// The castle: its wall runs along the north of the town and the village (with the gap the way in goes through), and the
// same stone goes on, row after row, past the edge of the map for as far as anyone can see (the client draws it: see
// drawBoard), so the castle looks as tall as the view is.
const CASTLE_WALL_IMAGE = "stone";

// The roads, the stone wall along the north (with the gap the way to the rooms goes through), the fountain and the buildings.
// `dried`: the starter village's fountain has no water.
function townObstacles(dried){
    return createObstacles(townRoads().concat([
        createWall(createPos(0, 0), createDimensions(getCenter(TOWN_WIDTH), 1)),
        createWall(createPos(getCenter(TOWN_WIDTH) + 2, 0), createDimensions(TOWN_WIDTH - getCenter(TOWN_WIDTH) - 2, 1)),
    ]).concat(fountain(dried)).concat(...TOWN_BUILDINGS.map(buildingWalls)));
}

function initTownPlace(){
    const obstacles = () => townObstacles(false);
    const town = sized(createPlace(TOWN_WIDTH, emptyList, emptyList, townFriends(false),
        obstacles, "grass", SAFE_PLACE, "passiveSong.mp3"), TOWN_WIDTH, TOWN_HEIGHT);
    town.spawn = TOWN_SPAWN;
    town.beyondNorth = CASTLE_WALL_IMAGE;
    return town;
}

// Where you start the game: the village as it is before anyone has moved in. It is the player's own (the engine
// makes it when they join and throws it away when they walk out of it), with the same roads, wall and buildings as
// the town, but nobody lives in it yet and the doors of the buildings do nothing. The way through the wall at the
// top is the castle door: it leads to the tutorial. As you come up the road and the wall and the door come into
// view, a villager who is standing by the road tells you about the castle.
const VILLAGE_SPAWN = Object.assign({}, TOWN_SPAWN, {direction: UP});
// Said a line at a time, so each fits in a speech bubble on a phone.
const CASTLE_STORY = [
    "This used to be a thriving town, now it's desolate.",
    "It all started when a dark wizard took over this castle, and began a reign of darkness.",
    "Few have dared to enter...",
];
function createStartingVillage(){
    const doors = TOWN_BUILDINGS.map(function(building){
        const spot = buildingDoorSpot(building);
        const door = createBuildingDoor(spot.x, spot.y, building.side, null);
        door.disabled = true;
        return door;
    });
    const village = sized(createPlace(TOWN_WIDTH, emptyList, emptyList, doors, () => townObstacles(true), "dead_grass", SAFE_PLACE, "passiveSong.mp3"),
        TOWN_WIDTH, TOWN_HEIGHT);
    village.spawn = Object.assign({}, VILLAGE_SPAWN);
    village.beyondNorth = CASTLE_WALL_IMAGE;
    village.decorations = villageCracks();
    const castleDoor = createBuildingExit(village, UP, 0);
    castleDoor.destination = null;
    castleDoor.instance = 'tutorial'; // a tutorial of their own
    castleDoor.arrival = Object.assign({}, TUTORIAL_SPAWN);
    village.friends.push(castleDoor);
    const road = getCenter(TOWN_WIDTH);
    village.friends.push(actor('villager', createVillager(road - 3, 8)));
    addScene(village, {
        id: 'castle-story',
        trigger: {x: road, y: 0, w: 2, h: 10}, // on the road, once the wall and the door are in view
        steps: CASTLE_STORY.map((text) => ({say: 'villager', text: text})),
    });
    return village;
}

// The town's NPCs and building doors: all of them, or just whoever the bosses have unlocked so far. Every building's door is
// always there to look at, but one that isn't unlocked yet is disabled (it does nothing, not even a prompt: see doorAction),
// so a building can be added with `unlockedBy` and nothing else.
function townFriends(onlyUnlocked){
    const open = (key) => !onlyUnlocked || !key || progress[key];
    TOWN_BUILDINGS.forEach((building) => { building.door.disabled = !open(building.unlockedBy); });
    return TOWN_NPCS.filter((npc) => open(TOWN_UNLOCKED_BY.get(npc)))
        .concat(TOWN_BUILDINGS.map((building) => building.door));
}

// Puts in the town whoever has been unlocked so far. Only call it with the town's doors off (it keeps the NPCs).
function applyTownPhase(){
    townPlace.friends = townFriends(true);
}

// The inside of the bank: 10 wide, 12 deep, the banker at the far end and the way out at the bottom.
function initBankPlace(){
    const bank = sized(createPlace(12, emptyList, emptyList, [bankerNpc], emptyObstacles, "stone_tile", SAFE_PLACE,
        "passiveSong.mp3"), 10, 12);
    bank.friends.push(createBuildingExit(bank, DOWN, 0));
    return bank;
}

// The inside of the hospital: 10 by 10 on a tiled floor, you come in by the door on the left, up in the north end, and the nurse is on the right.
function initHospitalPlace(){
    const hospital = sized(createPlace(10, emptyList, emptyList, [nurseNpc], emptyObstacles, "hospital_floor", SAFE_PLACE,
        "passiveSong.mp3"), 10, 10);
    hospital.friends.push(createBuildingExit(hospital, LEFT, 0, 1)); // up in the north end, like the door outside
    return hospital;
}

// The inside of the house: 8 by 8 on a wooden floor, you come in by the door on the right, the upgrader is at the north
// end and the trainer at the west end.
function initHousePlace(){
    const house = sized(createPlace(8, emptyList, emptyList, [upgraderNpc, trainerNpc], emptyObstacles, "wood_floor", SAFE_PLACE,
        "passiveSong.mp3"), 8, 8);
    house.friends.push(createBuildingExit(house, RIGHT, 0));
    return house;
}

// Hooks the buildings up to their insides: the door in the town leads to the building.
function connectBuildings(states){
    TOWN_BUILDINGS.forEach(function(building){
        building.door.destination = states.indexOf(building.room);
    });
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

// What a boss room does every tick: once no boss is left in it, whatever it called is gone, whatever blocks the
// way to the exit (obstacles marked `gate`) is taken away, and `beaten` is set in the progress.
function bossRoomTick(beaten){
    return function(state){
        if (state.enemies.some((enemy) => enemy.boss)){
            return;
        }
        progress[beaten] = true;
        state.enemies.length = 0;
        state.obstacles.content.filter((obstacle) => obstacle.gate).forEach((gate) => removeObstacle(state, gate));
    };
}

function gate(obstacle){
    obstacle.gate = true;
    return obstacle;
}

// The boss at the end of the difficulty 2 rooms. A hole across the room keeps you from the way out (a door on
// the far wall, back to the safe place) until the boss is dead.
function initBossTest(){
    let gridsize = 30;
    let enemies = () => {return [actor('boss', createBoss(createPos(2, 10), 100, "#FFFFFF", 5, 500))];};
    let obstacles = () => {return createObstacles([
        gate(createHole(createPos(0, 15), createDimensions(gridsize, 2)))
])}
    const room = withEntrance(createBattlePlace(gridsize, enemies, emptyList, [], obstacles, "stone_floor", "bossMusic.m4a"), 1);
    room.friends.push(bossExitDoor(gridsize));
    room.onTick = bossRoomTick('secondBossBeaten');
    // A cut scene (see scenes.js): as you come in the camera goes to the boss, who slides over until its middle is level
    // with you, fires a bolt past you and says its piece. (The scene turns with the room, so it works from any side.)
    addScene(room, {
        id: 'boss-intro',
        trigger: 'enter',
        steps: [
            {camera: 'boss', duration: 1.5},
            {parallel: [
                {move: 'boss', align: {with: 'trigger', axis: 'x'}, duration: 2},
                {follow: 'boss', duration: 2},
            ]},
            {shoot: 'boss', at: {near: 'trigger', dx: 1, dy: 0}, duration: 1, type: 'magicbolt'},
            {say: 'boss', text: 'You cannot stop me'},
            {camera: 'trigger', duration: 1.5},
            {say: 'trigger', text: 'Haha, right'},
        ],
    });
    return room;
}

// The first boss, after the basic spawner room (20x20): a summoner (50 hp) who keeps calling chasers and shooting
// chasers. A wall in front of the exit door on the far wall, two deep and wider than the door, so there is no way round
// the sides and nobody can get within reach of the door, comes down when it dies.
function initSummonerRoom(){
    const gridsize = 20;
    const enemies = () => [actor('summoner', createSummoner(9, 4))];
    const obstacles = () => createObstacles([gate(createWall(createPos(6, 0), createDimensions(8, 2)))]);
    const room = withEntrance(createBattlePlace(gridsize, enemies, emptyList, [], obstacles, "stone_floor", "bossMusic.m4a"));
    room.friends.push(bossExitDoor(gridsize));
    room.onTick = bossRoomTick('firstBossBeaten');
    // A cut scene (see scenes.js): walk far enough into the room and the summoner has a word first.
    addScene(room, {
        id: 'summoner-intro',
        trigger: {x: 0, y: 12, w: gridsize, h: 3},
        steps: [
            {camera: 'summoner', duration: 1.5},
            {say: 'summoner', text: 'So, another one wants to get past me...'},
            {say: 'summoner', text: 'Let me introduce you to my friends!'},
            {camera: 'trigger', duration: 1},
        ],
    });
    return room;
}

// The tutorial (12x12): eight dummies in two evenly spaced rows of four, and a line walker behind them at the back of the
// room. The door out needs all nine dead and leads to the intro, then the town. Everyone gets their own (the engine
// makes one when a player goes through the castle door and throws it away when they leave), so nothing in here is
// shared and it is not one of the `states`. As you come in, the dummy nearest to you calls out: it is named 'dummy'
// so the scene can have it speak.
const TUTORIAL_SIZE = 12;
const TUTORIAL_SPAWN = {x: getCenter(TUTORIAL_SIZE), y: TUTORIAL_SIZE - 2, direction: UP}; // dead center, one up from the bottom
const TUTORIAL_DUMMY_COLUMNS = [1, 4, 7, 10]; // evenly spaced, and as far from one side as the other
const TUTORIAL_DUMMY_ROWS = [4, 7];
function createTutorialRoom(){
    const dummySpots = [];
    TUTORIAL_DUMMY_ROWS.forEach((y) => TUTORIAL_DUMMY_COLUMNS.forEach((x) => dummySpots.push({x: x, y: y})));
    const distance = (spot) => Math.hypot(spot.x - TUTORIAL_SPAWN.x, spot.y - TUTORIAL_SPAWN.y);
    const nearest = dummySpots.reduce((best, spot) => distance(spot) < distance(best) ? spot : best);
    const enemies = () => dummySpots.map((spot) => spot === nearest ? actor('dummy', createDummy(spot.x, spot.y)) : createDummy(spot.x, spot.y))
        .concat([createLineWalker(7, 2, LEFT)]);
    const room = createBattlePlace(TUTORIAL_SIZE, enemies, emptyList, [], emptyObstacles, "stone_floor2", "intenseSong.mp3");
    room.spawn = Object.assign({}, TUTORIAL_SPAWN);
    const exit = createExitDoor(room.gridsize);
    exit.requiredKills = dummySpots.length + 1;
    exit.instance = 'intro';   // it leads to an intro room made for this player (see createIntroRoom), not to a shared room
    exit.arrival = Object.assign({}, INTRO_SPAWN);
    room.friends.push(exit);
    addScene(room, {
        id: 'tutorial-start',
        trigger: 'enter',
        steps: [{say: 'dummy', text: "Get the intruder! For the Dark Wizard!"}],
    });
    return room;
}

// The intro (9 wide, 20 long): the room between the tutorial and the town, which is only a cut scene. Like the
// tutorial it is the player's own: the engine makes it when they walk out of the tutorial and throws it away when they
// walk out of it. The scene starts as soon as they are in, and the way out (to the town) is open the whole time,
// though nothing moves while the scene plays. You arrive at the bottom, dead center, and the camera pans up to the door
// at the far end. The dark wizard (drawn with its picture, res/enemy/dark_wizard.png; a black hexagon until that loads) steps out of it and walks down the middle of the room, with the camera following,
// until you can see both of you at once, with room above you for your bubble. It speaks, the camera pans to you (half a second) while you answer and back (half a second) for its last line, then it fires a bolt at you, a square every frame: the screen goes white as it hits (the wizard is gone under it) and the title card comes up in black letters on the white, until a player continues.
const INTRO_WIDTH = 9;
const INTRO_HEIGHT = 20;
const INTRO_SPAWN = {x: getCenter(INTRO_WIDTH), y: INTRO_HEIGHT - 2, direction: UP};
function createIntroRoom(){
    const room = sized(createPlace(INTRO_WIDTH, () => [], emptyList, [], emptyObstacles, "stone_floor2", SAFE_PLACE, "intenseSong.mp3"),
        INTRO_WIDTH, INTRO_HEIGHT);
    room.spawn = Object.assign({}, INTRO_SPAWN);
    const exit = createBuildingExit(room, UP, 0);
    exit.arrival = Object.assign({}, TOWN_SPAWN);
    room.friends.push(exit);
    // it comes out of the door, straight across the room from where you arrive
    const x = exit.pos.x;
    const stop = {x: x, y: 12}; // far enough down that the camera, which follows it, has room above you for what you say
    room.enemiesFunc = () => [actor('evil', createEvilHexagon(x, exit.pos.y))];
    room.enemies = room.enemiesFunc();
    addScene(room, {
        id: 'intro',
        trigger: 'enter',
        steps: [
            {camera: {x: x, y: exit.pos.y}, duration: 1.8}, // 18 frames for the 18 squares up to the door: a square a frame
            {parallel: [
                {move: 'evil', to: stop, duration: 2.25},
                {follow: 'evil', duration: 2.25},
            ]},
            {say: 'evil', text: "Ahh a hero to liberate the castle."},
            {say: 'evil', text: "I've been waiting for you for a long time"},
            {camera: 'trigger', duration: 0.5}, // over to you for your line...
            {say: 'trigger', text: "The castle must be freed from your reign"},
            {camera: 'evil', duration: 0.5},    // ...and back to the wizard
            {say: 'evil', text: "I know you will free me, it is your destiny"},
            {shoot: 'evil', at: 'trigger', duration: (INTRO_SPAWN.y - stop.y) / FRAME_RATE}, // a square every frame; the camera stays where it is for the bolt
            {parallel: [
                {flash: 'white', hold: 1.5}, // the bolt hits: solid white (half a second for the hit, a second more before the title starts coming in), and the wizard is gone under it
                {remove: 'evil'},
            ]},
            {title: "Multiplayer Trevor", on: 'white'}, // black letters on the white, until a player continues, and then the scene is over
        ],
    });
    return room;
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

// A battle room's name, as the debug room picker shows it. Give every new battle room one where it is made.
function named(room, name){
    room.name = name;
    return room;
}

const townPlace = initTownPlace();
const starterPlace = named(initStarterPlace(), "Starter room");
const fireballHole = named(initFireballHole(), "Fireball hole");
const crowdedPlace = named(initCrowdedPlace(), "Crowded room");
const seekerPlace = named(initSeekerRoom(), "Seeker room");
const bossPlace = named(initBossTest(), "Tier 2 boss");
const endlessPlace = named(initEndlessPlace(), "Endless room");
const basicSpawnPlace = named(initBasicSpawnPlace(), "Basic spawner");
const kamikazePlace = named(initKamikazeRoom(), "Kamikaze room");
const orbPlace = named(initOrbRoom(), "Orb room");
const lightningPlace = named(initLightningRoom(), "Lightning room");
const trapperPlace = named(initTrapperPlace(), "Trapper room");
const icePlace = named(initIceRoom(), "Ice room");
const demonPlace = named(initEnergyDemonRoom(), "Energy demon room");
const shockwaverPlace = named(initShockwaverRoom(), "Shockwaver room");
const lavaPlace = named(initLavaRoom(), "Lava room");
const summonerPlace = named(initSummonerRoom(), "Summoner boss");
const bankPlace = initBankPlace();
const hospitalPlace = initHospitalPlace();
TOWN_BUILDINGS[0].room = bankPlace;
TOWN_BUILDINGS[1].room = hospitalPlace;
const housePlace = initHousePlace();
TOWN_BUILDINGS[2].room = housePlace;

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
        lightningPlace,
        summonerPlace,
        bankPlace,
        hospitalPlace,
        housePlace
    ];
    connectBuildings(states);
    if (USE_GENERATED_MAP){
        layoutMap(states);
        // Whenever everyone is back in the safe place (see resetRoomsOnSafeArrival) the map is laid out again,
        // which is when the town takes in whoever the bosses have unlocked. Not enumerable, so it isn't
        // mistaken for a room.
        Object.defineProperty(states, "regenerate", {value: () => layoutMap(states)});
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

// Lays the map out from how far the game has got. Before the first boss is beaten it is the same short run
// every time (starter, basic spawner, summoner); after it, the difficulty 2 rooms are dealt out at
// random with the current boss at the end, over and over until there is more.
function layoutMap(states){
    disconnectRooms(states);
    applyTownPhase();
    if (progress.firstBossBeaten){
        buildGeneratedMap(states);
    }
    else{
        buildFirstRun(states);
    }
}

// Each door needs as many kills as there are enemies to stop you running past (the spawner needs 10).
// It is a group of rooms (see roomGroup), the same one every time, built by the same generateMap as every other map.
function buildFirstRun(states){
    const firstRun = roomGroup(0, [
        {room: starterPlace},
        {room: basicSpawnPlace, kills: 3},
        {room: summonerPlace, kills: 10},
    ]);
    generateMap(states, townPlace, [firstRun], null);
}

function buildGeneratedMap(states){
    const seed = Math.floor(Math.random() * 4294967296);
    console.log("Map seed: " + seed);
    const [pool, boss] = generatedRooms(2);
    generateMap(states, townPlace, pool, boss, seededRandom(seed));
}

// How hard each room is for generateMap: 0 is the easiest. The first run uses the first rooms by hand;
// the generated map uses the rooms of one difficulty. Not listed: the bosses.
// noExits: its walls or lava would block a door, so nothing is hung off it (no room needs it at the moment).
function generatedRooms(wanted){
    const difficulty = new Map([[starterPlace, 0], [basicSpawnPlace, 1]]);
    const noExits = new Set([]);
    const entry = (room) => ({room: room, difficulty: difficulty.has(room) ? difficulty.get(room) : 2, noExits: noExits.has(room)});
    const pool = [starterPlace, basicSpawnPlace, fireballHole, crowdedPlace, seekerPlace, endlessPlace, kamikazePlace, orbPlace,
        lightningPlace, trapperPlace, icePlace, demonPlace, shockwaverPlace, lavaPlace].map(entry);
    return [pool.filter((e) => e.difficulty == wanted), {room: bossPlace, difficulty: 3}];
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

// What the debug room picker (see engine.js) needs to know about a battle room: its name, which is given where the
// room is made (named(...) below; a room that forgot gets a placeholder), and its tier, which comes from the lists
// the map is built from, so a room needs nothing extra there: the rooms generatedRooms deals out and the boss at the
// end of them are tier 2, and the rest (the starter, the basic spawner and the summoner of the first run) are tier 1.
// Safe places are not battle rooms and get nothing.
function roomInfo(room, index){
    if (room.type != BATTLE_PLACE){
        return null;
    }
    const [pool, boss] = generatedRooms(2);
    const tier = room === boss.room || pool.some((entry) => entry.room === room) ? 2 : 1;
    return {name: room.name || "Room " + index, tier: tier};
}

// The tier the game is on while you are in the safe place: the first run until the first boss is beaten.
function currentTier(){
    return progress.firstBossBeaten ? 2 : 1;
}

// The rooms made for one player when they walk through a door with `instance: <name>` (see engine.js).
const INSTANCE_ROOMS = {tutorial: createTutorialRoom, intro: createIntroRoom};

module.exports = {
    states,
    createTutorialRoom,
    createStartingVillage,
    INSTANCE_ROOMS,
    TOWN_SPAWN,
    TOWN_BUILDINGS,
    TOWN_NPCS,
    roomInfo,
    currentTier,
}
