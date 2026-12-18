'use strict';
const { describe, it } = require('node:test');
const assert = require('node:assert');
const { states } = require('../server/db.js');

describe('trapper room', () => {
    const trapperRoom = states[6];
    const doorTo = (room, dest) => room.friends.find((f) => f.type === 'door' && f.destination === dest);

    it('has 2 trappers and 6 shooters inside a 3 thick moat', () => {
        const colors = trapperRoom.enemies.map((e) => e.color);
        assert.strictEqual(colors.filter((c) => c === '#8844CC').length, 2);
        assert.strictEqual(colors.filter((c) => c === '#25EE55').length, 6);
        const water = trapperRoom.obstacles.content.filter((o) => o.image === 'water');
        assert.strictEqual(water.length, 4);
    });

    it('connects starter room <-> trapper room <-> crowded room', () => {
        const starter = states[1];
        const crowded = states[3];
        assert.ok(doorTo(starter, 6));
        assert.ok(doorTo(trapperRoom, 1));
        assert.ok(doorTo(trapperRoom, 3));
        assert.ok(doorTo(crowded, 6));
        assert.ok(!doorTo(starter, 3));
        assert.strictEqual(doorTo(trapperRoom, 1).pos.x, trapperRoom.gridsize - 1);
    });
});
