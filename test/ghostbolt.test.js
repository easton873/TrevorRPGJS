'use strict';
// ghostbolt: a magic bolt that flies through walls.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const { createDummy } = require('../server/enemy.js');
const { createObstacles, createWall } = require('../server/obstacles.js');

describe('ghost bolt', () => {
    let room;
    beforeEach(() => {
        room = w.rooms[w.BATTLE_ROOM];
        w.resetRoom(room);
        room.obstacles = createObstacles([createWall({ x: 6, y: 0 }, w.createDimensions(1, room.gridsize))]);
    });

    // Fire `spell` right along row 5 at a dummy standing behind the wall at x=6.
    const fire = (spell) => {
        const { id } = w.addPlayer(room, { x: 3, y: 5, moves: [spell], current: spell });
        const dummy = createDummy(9, 5);
        dummy.hp = dummy.totalHp = 100;
        room.enemies = [dummy];
        w.shootProjectile(room, id);
        w.tick(20);
        return dummy;
    };

    it('is for sale at the teacher', () => {
        assert.ok(w.createAll().ghostbolt, 'in the teacher catalog');
        assert.strictEqual(w.createAll().ghostbolt.type, 'projectile');
    });

    it('hits an enemy on the other side of a wall', () => {
        assert.ok(fire('ghostbolt').hp < 100);
    });

    it('a normal magic bolt is stopped by the same wall', () => {
        assert.strictEqual(fire('magicbolt').hp, 100);
    });

    it('is still removed at the edge of the room', () => {
        const { id } = w.addPlayer(room, { x: 3, y: 5, moves: ['ghostbolt'], current: 'ghostbolt' });
        room.enemies = [];
        w.shootProjectile(room, id);
        w.tick(40);
        assert.strictEqual(room.projectiles.length, 0);
    });
});
