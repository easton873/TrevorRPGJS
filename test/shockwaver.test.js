'use strict';
// The shockwaver chases like a chaser and sets off a shockwave once its target is in reach.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const { createShockwaver } = require('../server/enemy.js');
const { createObstacles } = require('../server/obstacles.js');

describe('shockwaver', () => {
    let room;
    beforeEach(() => {
        room = w.rooms[w.BATTLE_ROOM];
        w.resetRoom(room);
        room.enemies = [];
        room.obstacles = createObstacles([]);
    });

    it('chases without a shockwave while the target is far, then fires one up close', () => {
        const { player } = w.addPlayer(room, { x: 15, y: 15 });
        const guy = createShockwaver(5, 15);
        room.enemies.push(guy);
        w.tick(1, player);
        assert.ok(!room.projectiles.some((p) => p.type === 'shockwave'), 'no wave from far away');
        let fired = false;
        for (let i = 0; i < 200 && !fired; i++) {
            w.tick(1, player);
            fired = room.projectiles.some((p) => p.type === 'shockwave');
        }
        assert.ok(fired, 'a shockwave was set off');
        assert.ok(Math.hypot(guy.pos.x - player.pos.x, guy.pos.y - player.pos.y) <= 3, 'from within reach');
    });

    it('the spell players buy costs 600, levels at half the usual speed and does 1 damage; the shockwaver\'s own wave is a separate move', () => {
        const spell = require('../server/moves.js').createAll().shockwave;
        assert.strictEqual(spell.price, 600);
        const { xpNeeded } = require('../server/moves.js');
        assert.strictEqual(spell.nextLevel, 20, 'twice the 10 the default curve asks for the first level');
        assert.strictEqual(xpNeeded(spell.xpCurve, 2), 2 * xpNeeded(null, 2));
        assert.strictEqual(spell.damage, 1);
        assert.strictEqual(createShockwaver(5, 15).moves.shockwave.damage, 2, 'the enemy keeps its own damage');
    });
});

describe('skeleton wave', () => {
    it('levels up at half the usual speed', () => {
        const { createAll, xpNeeded } = require('../server/moves.js');
        const spell = createAll()['skeleton wave'];
        assert.strictEqual(spell.nextLevel, 20);
        assert.strictEqual(xpNeeded(spell.xpCurve, 2), 2 * xpNeeded(null, 2));
    });
});
