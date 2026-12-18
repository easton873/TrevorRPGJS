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

describe('ice room', () => {
    const ice = states[7];
    it('is 20x20 with 2 freezers near the top corners and line walkers', () => {
        assert.strictEqual(ice.gridsize, 20);
        const freezers = ice.enemies.filter((e) => e.color === '#94F3FF');
        assert.strictEqual(freezers.length, 2);
        assert.ok(freezers.every((f) => f.pos.y <= 3 && (f.pos.x <= 3 || f.pos.x >= 16)));
        assert.ok(ice.enemies.filter((e) => e.color === '#FFFF00').length >= 6);
    });
    it('is reached by the trapper room top door and leads back', () => {
        assert.ok(states[6].friends.find((f) => f.type === 'door' && f.destination === 7));
        assert.ok(ice.friends.find((f) => f.type === 'door' && f.destination === 6));
    });
});
