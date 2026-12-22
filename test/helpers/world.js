'use strict';
// Shared setup for engine-level tests.
//
// The game world (server/db.js) is one shared object, so every test starts by
// resetting the room it uses. node:test runs each test file in its own process,
// so files can't interfere with each other.

const path = require('path');
const server = (file) => path.join(__dirname, '..', '..', 'server', file);

// Load order matters: the server modules require each other in a cycle, and this is
// the order the real app loads them in.
const { createEngine } = require(server('engine.js'));
const db = require(server('db.js'));
const { createPlayer, shootProjectile } = require(server('player.js'));
const { gameLoop } = require(server('game.js'));
const { gamePaint } = require(server('paint.js'));
const { createAll } = require(server('moves.js'));
const { createSkeleton, createGhost } = require(server('allies.js'));
const { addObstacle, createCorpse } = require(server('obstacles.js'));
const { createDimensions } = require(server('utils.js'));
const { RIGHT, UP, DOWN, LEFT } = require(server('constants.js'));

// The engine logs every join; keep test output readable.
const realLog = console.log;
console.log = (...args) => {
    if (typeof args[0] === 'string' && args[0].startsWith("Client's id")) return;
    realLog(...args);
};

const rooms = db.states;
const SAFE_ROOM = 0;   // the town: NPCs, no enemies
const BATTLE_ROOM = 1; // a normal battle room
const BOSS_ROOM = 4;

let counter = 0;

/** Fresh enemies/obstacles, no players, projectiles or allies. Enemies are parked in a far corner. */
function resetRoom(state) {
    state.enemies = state.enemiesFunc();
    state.obstacles = state.obstaclesFunc();
    state.projectiles.length = 0;
    state.allies.length = 0;
    for (const id of Object.keys(state.players)) delete state.players[id];
    state.enemies.forEach((enemy, i) => {
        if (enemy.pos) {
            enemy.pos.x = state.gridsize - 3;
            enemy.pos.y = state.gridsize - 3 - (i % 4) * 2;
        }
        enemy.hp = enemy.totalHp = 1000;
    });
}

/** Add a player facing right at (x, y). */
function addPlayer(state, { name = 'Tester', color = '#dd36ff', playerClass = 0, x = 3, y = 3, direction = RIGHT, moves = [], current, keepStats = false } = {}) {
    const id = 'player' + (++counter);
    createPlayer(state, id, color, name, playerClass);
    const player = state.players[id];
    const catalog = createAll();
    for (const move of moves) player.moves[move] = catalog[move];
    if (current) player.currentMove = current;
    if (!keepStats) { // by default: a sturdy caster who never runs out of mana; keepStats uses the class's real numbers
        player.totalHp = player.hp = 1000;
        player.totalMana = player.mana = 1e6;
    }
    player.pos = { x, y, direction };
    return { id, player };
}

/** The n-th enemy that has a position (some enemies, like the boss, are made of segments). */
function placeEnemy(state, x, y, n = 0) {
    const enemy = state.enemies.filter((e) => e.pos)[n];
    enemy.pos.x = x;
    enemy.pos.y = y;
    return enemy;
}

/** Advance the game; keep `refill`'s mana topped up so long casts never run dry. */
function tick(n = 1, refill) {
    for (let i = 0; i < n; i++) {
        gameLoop(rooms);
        if (refill) refill.mana = refill.totalMana;
    }
}

/** What clients receive, after the JSON round trip they'd go through. */
function paintedRoom(index) {
    return JSON.parse(JSON.stringify(gamePaint({ states: rooms, clientRooms: {} }))).states[index];
}

/**
 * Walk a player out of the room of their own they are in (`roomId`: 'village:id', 'tutorial:id' or 'intro:id'): skip
 * the cut scene if there is one, stand at the way out (the door that is part of the room) and travel.
 */
function walkOut(engine, id, roomId) {
    const room = engine.game.instances[roomId];
    room.killCount = 2; // (the tutorial's door wants both enemies dead)
    const press = (key) => connections.get(engine)[id].handle('keydown', key);
    const exit = room.friends.find((friend) => friend.type === 'door' && friend.exit);
    room.players[id].pos = { x: exit.pos.x, y: exit.pos.y, direction: UP };
    engine.tick();
    if (room.scene) press(27); // a cut scene began (and froze the room): skip it
    engine.tick();             // now the door notices the player is there
    press(84);
}

// every connection made for each engine, so walkOut can press keys for a player
const connections = new WeakMap();

/** Connect to a fresh engine; records every message the engine sends this client. */
function connect(engine, id) {
    const messages = [];
    const connection = engine.connect(id, (event, ...args) => messages.push({ event, args }));
    connections.set(engine, Object.assign(connections.get(engine) || {}, { [id]: connection }));
    const handle = (event, ...args) => connection.handle(event, ...args);
    return {
        id,
        connection,
        messages,
        handle,
        /** Join, then walk out of the village, the tutorial and the intro (each the player's own) into the town, where most tests want to begin. */
        joinTown: (...args) => {
            handle('joinGame', ...args);
            for (const room of ['village:', 'tutorial:', 'intro:']) walkOut(engine, id, room + id);
        },
        last: (event) => messages.filter((m) => m.event === event).pop(),
        all: (event) => messages.filter((m) => m.event === event),
    };
}

module.exports = {
    createEngine, db, rooms, createPlayer, shootProjectile, gameLoop, gamePaint, createAll,
    createSkeleton, createGhost, addObstacle, createCorpse, createDimensions,
    RIGHT, UP, DOWN, LEFT,
    SAFE_ROOM, BATTLE_ROOM, BOSS_ROOM,
    resetRoom, addPlayer, placeEnemy, tick, paintedRoom, connect, walkOut,
};
