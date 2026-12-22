'use strict';
// The difficulty 2 boss works whichever way its room is turned: it slides across the way it faces, shoots at a
// lined-up player from any side, and hurts anyone standing in it.
const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const { createBoss } = require('../server/enemy.js');
const { createObstacles } = require('../server/obstacles.js');
const { createPos } = require('../server/algorithm/move.js');
const { rotateRoom } = require('../server/rotate.js');

describe('boss', () => {
    let room;
    let gridsize;
    afterEach(() => { room.gridsize = gridsize; });
    beforeEach(() => {
        room = w.rooms[w.BATTLE_ROOM];
        w.resetRoom(room);
        room.enemies = [];
        room.obstacles = createObstacles([]);
        gridsize = room.gridsize;
        room.gridsize = 30; // the boss room's size
    });

    function setup(turns, x, y){
        const probe = { gridsize: 30, enemiesFunc: () => [createBoss(createPos(2, 10), 100, '#FFFFFF', 0, 100)],
            alliesFunc: () => [], obstaclesFunc: () => createObstacles([]), friends: [], projectiles: [], scenes: [] };
        const boss = probe.enemiesFunc()[0];
        if (turns){
            // turn the boss the way a rotated room would
            const turned = { gridsize: 30, enemiesFunc: probe.enemiesFunc, alliesFunc: () => [], obstaclesFunc: probe.obstaclesFunc,
                friends: [], projectiles: [], scenes: [] };
            rotateRoom(turned, turns);
            return turned.enemies[0];
        }
        return boss;
    }

    it('slides toward the player across the way it faces', () => {
        const boss = setup(0);
        room.enemies.push(boss);
        const { player } = w.addPlayer(room, { x: 12, y: 20 });
        const before = boss.pos.x;
        w.tick(3, player);
        assert.ok(boss.pos.x > before && boss.pos.y === 10);
    });

    it('slides along y when its room is turned a quarter', () => {
        const boss = setup(1);
        room.enemies.push(boss);
        const { player } = w.addPlayer(room, { x: 12, y: 20 });
        const beforeX = boss.pos.x;
        const beforeY = boss.pos.y;
        w.tick(3, player);
        assert.strictEqual(boss.pos.x, beforeX);
        assert.ok(boss.pos.y > beforeY);
    });

    for (const turns of [0, 1, 2, 3]){
        it('shoots a lined-up player from every side (room turned ' + turns + ')', () => {
            const boss = setup(turns);
            room.enemies.push(boss);
            // find a segment and put the player in line with it, far on each side in turn
            const rect = (s) => ({ x: s.pos.x + s.offset.x, y: s.pos.y + s.offset.y });
            const seg = boss.segments[0];
            const r = rect(seg);
            const far = room.gridsize - 1;
            const spots = [{ x: r.x, y: far }, { x: r.x, y: 0 }, { x: far, y: r.y }, { x: 0, y: r.y }];
            const dirs = new Set();
            spots.forEach((spot) => {
                room.projectiles.length = 0;
                const { player } = w.addPlayer(room, { x: spot.x, y: spot.y });
                w.tick(1, player);
                room.projectiles.forEach((p) => dirs.add(p.pos.direction));
                w.removePlayer && w.removePlayer(room, player);
                room.players = {};
            });
            assert.strictEqual(dirs.size, 4);
        });
    }

    it('hurts a player standing in it', () => {
        const boss = setup(0);
        room.enemies.push(boss);
        const { player } = w.addPlayer(room, { x: 3, y: 11 });
        const hp = player.hp;
        w.tick(2, player);
        assert.ok(player.hp < hp);
    });
});

describe('the boss intro scene', () => {
    const { rotateRoom } = require('../server/rotate.js');
    const { resetScenes, continueScene, describeScene } = require('../server/scenes.js');
    const { gameLoop } = require('../server/game.js');
    const states = w.rooms;
    const BOSS = 4;

    for (const turns of [0, 1, 2, 3]){
        it('slides the boss level with the player, shoots beside them and talks, room turned ' + turns, () => {
            const room = states[BOSS];
            rotateRoom(room, turns);
            try {
                resetScenes(room);
                Object.keys(room.players).forEach((id) => delete room.players[id]);
                room.projectiles.length = 0;
                const boss = room.enemies.find((e) => e.boss);
                const facing = boss.facing;
                const lateral = facing === 1 || facing === 3 ? 'x' : 'y';
                const other = lateral === 'x' ? 'y' : 'x';
                // the player stands in line with the boss on the way across, away from where it starts
                const spot = { x: 15, y: 15 };
                spot[other] = boss.pos[other] + (boss.pos[other] < 15 ? 13 : -13);
                const { player } = w.addPlayer(room, { x: spot.x, y: spot.y });
                const start = { x: boss.pos.x, y: boss.pos.y };
                const said = [];
                let shot = false;
                for (let i = 0; i < 2000 && (i === 0 || room.scene); i++){
                    gameLoop(states);
                    if (room.projectiles.some((p) => p.type === 'magicbolt')) shot = true;
                    const d = room.scene && describeScene(room);
                    if (d && d.canContinue){
                        said.push(d.bubbles.map((b) => b.text).join());
                        continueScene(room);
                    }
                }
                assert.ok(!room.scene, 'the scene ended');
                assert.ok(shot, 'a magic bolt was fired');
                assert.deepStrictEqual(said, ['You cannot stop me', 'Haha, right']);
                assert.strictEqual(boss.pos[lateral], player.pos[lateral], 'level with the player');
                assert.strictEqual(boss.pos[other], start[other], 'did not move the other way');
            } finally {
                rotateRoom(room, 4 - turns);
                resetScenes(room);
                Object.keys(room.players).forEach((id) => delete room.players[id]);
            }
        });
    }
});

describe('the boss after its intro scene', () => {
    const { resetScenes, continueScene, describeScene } = require('../server/scenes.js');
    const { gameLoop } = require('../server/game.js');
    it('still slides across the way it faces (the scene turning it to walk must not change that)', () => {
        const room = w.rooms[4];
        resetScenes(room);
        Object.keys(room.players).forEach((id) => delete room.players[id]);
        const boss = room.enemies.find((e) => e.boss);
        const { player } = w.addPlayer(room, { x: 15, y: 25 });
        for (let i = 0; i < 2000 && (i === 0 || room.scene); i++){
            gameLoop(w.rooms);
            const d = room.scene && describeScene(room);
            if (d && d.canContinue) continueScene(room);
        }
        assert.notStrictEqual(boss.pos.direction, boss.facing, 'the scene did turn it to face the way it walked');
        player.pos = { x: 5, y: 28, direction: 1 }; // not in line with the boss any more
        const y = boss.pos.y;
        const x = boss.pos.x;
        for (let i = 0; i < 10; i++) gameLoop(w.rooms);
        assert.strictEqual(boss.pos.y, y);
        assert.notStrictEqual(boss.pos.x, x);
        resetScenes(room);
        Object.keys(room.players).forEach((id) => delete room.players[id]);
    });
});
