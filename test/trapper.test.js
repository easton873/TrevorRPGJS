'use strict';
// The trapper walls its target in, then shoots ghost bolts through the walls.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const { createTrapper } = require('../server/enemy.js');
const { isWalledIn, hasWallBetween, createWall, addObstacle, createWallRing, removeObstacle, createObstacles } = require('../server/obstacles.js');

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

describe('hasWallBetween', () => {
    let room;
    beforeEach(() => {
        room = w.rooms[w.BATTLE_ROOM];
        w.resetRoom(room);
        room.enemies = [];
        room.obstacles = createObstacles([]);
    });

    it('is false in the open, true with a wall on a square between, false for a wall beside or beyond', () => {
        assert.strictEqual(hasWallBetween(room, { x: 2, y: 5 }, { x: 12, y: 5 }), false);
        addObstacle(room, createWall({ x: 7, y: 5 }, { x: 1, y: 1 }));
        assert.strictEqual(hasWallBetween(room, { x: 2, y: 5 }, { x: 12, y: 5 }), true);
        assert.strictEqual(hasWallBetween(room, { x: 12, y: 5 }, { x: 2, y: 5 }), true, 'either direction');
        assert.strictEqual(hasWallBetween(room, { x: 2, y: 6 }, { x: 12, y: 6 }), false, 'wall is in another row');
        assert.strictEqual(hasWallBetween(room, { x: 2, y: 5 }, { x: 6, y: 5 }), false, 'wall is beyond the target');
        assert.strictEqual(hasWallBetween(room, { x: 7, y: 5 }, { x: 12, y: 5 }), false, 'standing on it is not between');
    });

    it('works on diagonals and when the player has an exit', () => {
        addObstacle(room, createWall({ x: 5, y: 5 }, { x: 1, y: 1 }));
        assert.strictEqual(hasWallBetween(room, { x: 3, y: 3 }, { x: 8, y: 8 }), true);
        assert.strictEqual(isWalledIn(room, { x: 8, y: 8 }), false, 'one wall is not an enclosure');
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
            if (hasWallBetween(room, trapper.pos, player.pos)) { walledAt = i; hpWhenWalled = player.hp; }
        }
        assert.notStrictEqual(walledAt, null, 'a wall ended up between the trapper and the player');
        w.tick(120, player);
        assert.strictEqual(trapper.currentMove, 'ghostbolt');
        assert.ok(player.hp < hpWhenWalled, 'ghost bolts reached the player through the walls');
    });
});
