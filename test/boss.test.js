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
