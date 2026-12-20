'use strict';
// The lava room: north of the shockwaver room, 30x30, lava pools around the middle, a mix of enemies.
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

    it('has four lava pools, never on an enemy or in front of any side\'s door', () => {
        const obstacles = lavaRoom.obstaclesFunc().content;
        assert.strictEqual(obstacles.length, 4);
        assert.ok(obstacles.every((o) => o.image === 'fire'));
        assert.deepStrictEqual(JSON.stringify(obstacles.map((o) => o.pos)), JSON.stringify(lavaRoom.obstaclesFunc().content.map((o) => o.pos)), 'same every reset');
        for (const o of obstacles) {
            for (const e of lavaRoom.enemiesFunc()) {
                const inside = e.pos.x >= o.pos.x && e.pos.x < o.pos.x + o.dimensions.x &&
                    e.pos.y >= o.pos.y && e.pos.y < o.pos.y + o.dimensions.y;
                assert.ok(!inside, 'no enemy stands in lava');
            }
            // the door lanes: columns and rows 12 to 17, all the way across
            assert.ok(o.pos.x + o.dimensions.x <= 12 || o.pos.x >= 18, 'clear of the vertical lane');
            assert.ok(o.pos.y + o.dimensions.y <= 12 || o.pos.y >= 18, 'clear of the horizontal lane');
        }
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
