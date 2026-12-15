'use strict';
// The trapper walls its target in, then shoots ghost bolts through the walls.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const { createTrapper } = require('../server/enemy.js');
const { isWalledIn, createWallRing, removeObstacle, createObstacles } = require('../server/obstacles.js');

describe('isWalledIn', () => {
    let room;
    beforeEach(() => {
        room = w.rooms[w.BATTLE_ROOM];
        w.resetRoom(room);
        room.enemies = [];
        room.obstacles = createObstacles([]);
    });

    it('is false in the open, true inside a wall ring, false again once a wall is gone', () => {
        assert.strictEqual(isWalledIn(room, { x: 10, y: 10 }), false);
        createWallRing(room, { x: 10, y: 10 }, 100);
        assert.strictEqual(isWalledIn(room, { x: 10, y: 10 }), true);
        const gap = room.obstacles.content.find((o) => o.pos.x === 12 && o.pos.y === 10);
        assert.ok(gap, 'found a wall of the ring');
        removeObstacle(room, gap);
        assert.strictEqual(isWalledIn(room, { x: 10, y: 10 }), false);
    });
});

describe('trapper', () => {
    let room;
    beforeEach(() => {
        room = w.rooms[w.BATTLE_ROOM];
        w.resetRoom(room);
        room.enemies = [];
        room.obstacles = createObstacles([]);
    });

    it('walls the player in first, then hurts them with ghost bolts through the walls', () => {
        const { player } = w.addPlayer(room, { x: 12, y: 5 });
        const trapper = createTrapper(2, 5);
        room.enemies.push(trapper);
        let walledAt = null;
        let hpWhenWalled = null;
        for (let i = 0; i < 400 && walledAt === null; i++) {
            w.tick(1, player);
            if (isWalledIn(room, player.pos)) { walledAt = i; hpWhenWalled = player.hp; }
        }
        assert.notStrictEqual(walledAt, null, 'the player got walled in');
        w.tick(120, player);
        assert.strictEqual(trapper.currentMove, 'ghostbolt');
        assert.ok(player.hp < hpWhenWalled, 'ghost bolts reached the player through the walls');
    });
});
