'use strict';
// The lava room: north of the shockwaver room, 30x30, random lava pools, a mix of enemies.
const { describe, it } = require('node:test');
const assert = require('node:assert');
const states = require('../server/db.js').states;

const lavaIndex = states.findIndex((s) => !s.spawner && s.gridsize === 30 && s.enemies.some((e) => e.moves && e.moves.fireball) &&
    s.enemies.some((e) => e.moves && e.moves['walled in']) && s.obstacles.content.some((o) => o.image === 'fire'));
const lavaRoom = states[lavaIndex];
const doorTo = (room, dest) => room.friends.find((f) => f.type === 'door' && f.destination === dest);

describe('lava room', () => {
    it('is 30x30 with 3 fireball throwers, 3 dummies, 2 trappers and 2 chasers', () => {
        assert.strictEqual(lavaRoom.gridsize, 30);
        const count = (pred) => lavaRoom.enemies.filter(pred).length;
        assert.strictEqual(count((e) => e.moves && e.moves.fireball), 3);
        assert.strictEqual(count((e) => e.moves && e.moves['walled in']), 2);
        assert.strictEqual(count((e) => e.moveFunc && Object.keys(e.moves).length === 0 && e.range === 20), 2);
        assert.strictEqual(count((e) => !e.moveFunc), 3);
    });

    it('has lava pools, in different places each reset, never on an enemy or near the entrance', () => {
        const seen = new Set();
        for (let i = 0; i < 20; i++) {
            const obstacles = lavaRoom.obstaclesFunc().content;
            assert.ok(obstacles.length >= 3 && obstacles.every((o) => o.image === 'fire'));
            seen.add(JSON.stringify(obstacles.map((o) => o.pos)));
            for (const o of obstacles) {
                assert.ok(o.pos.y + o.dimensions.y <= 24, 'bottom rows stay clear');
                for (const e of lavaRoom.enemiesFunc()) {
                    const inside = e.pos.x >= o.pos.x && e.pos.x < o.pos.x + o.dimensions.x &&
                        e.pos.y >= o.pos.y && e.pos.y < o.pos.y + o.dimensions.y;
                    assert.ok(!inside, 'no enemy stands in lava');
                }
            }
        }
        assert.ok(seen.size > 1, 'the pools move around');
    });

    it('hangs off the north door of the shockwaver room', () => {
        const shock = states.findIndex((s) => s.enemies.length === 3 && s.enemies.every((e) => e.moves && e.moves.shockwave));
        assert.ok(shock > 0);
        assert.ok(doorTo(states[shock], lavaIndex));
        assert.ok(doorTo(lavaRoom, shock));
    });
});

describe('starter room', () => {
    it('has no lava', () => {
        assert.ok(!states[1].obstaclesFunc().content.some((o) => o.image === 'fire'));
    });
});
