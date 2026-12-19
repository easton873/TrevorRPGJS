'use strict';
// A stationary shooter fires whatever spell it is given, down its row or column.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const { createStationaryShooter, createMagicBoltShooter, createStagnentShooter } = require('../server/enemy.js');
const { createFireball } = require('../server/moves.js');
const { createObstacles } = require('../server/obstacles.js');

describe('stationary shooters', () => {
    let room;
    beforeEach(() => {
        room = w.rooms[w.BATTLE_ROOM];
        w.resetRoom(room);
        room.enemies = [];
        room.obstacles = createObstacles([]);
    });

    it('createStationaryShooter fires whatever spell it is given', () => {
        const { player } = w.addPlayer(room, { x: 10, y: 10 });
        room.enemies.push(createStationaryShooter(10, 3, createFireball(1, 15), '#FFFFFF'));
        w.tick(10, player);
        assert.ok(room.projectiles.some((p) => p.type === 'fireball'));
    });

    it('the magic bolt shooter hurts you with magic bolts, the old one slows you', () => {
        const { player } = w.addPlayer(room, { x: 10, y: 10 });
        const bolt = createMagicBoltShooter(10, 3);
        assert.strictEqual(bolt.currentMove, 'magicbolt');
        assert.strictEqual(createStagnentShooter(1, 1).currentMove, 'slow');
        room.enemies.push(bolt);
        const hp = player.hp;
        w.tick(30, player);
        assert.ok(player.hp < hp, 'hit by a magic bolt');
        assert.deepStrictEqual([bolt.pos.x, bolt.pos.y], [10, 3], 'it never moves');
    });
});
