'use strict';
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');

const walls = (state) => state.obstacles.content.filter((o) => o.ticksLeft !== undefined);

describe('wall up', () => {
    let state;
    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        state = w.rooms[w.BATTLE_ROOM];
    });

    it('is a misc spell: 150 gold, 3 mana, 100 ticks, upgradable duration and cost', () => {
        const m = w.createAll()['wall up'];
        assert.strictEqual(m.price, 150);
        assert.strictEqual(m.cost, 3);
        assert.strictEqual(m.duration, 100);
        assert.deepStrictEqual(m.classes, []);
        assert.deepStrictEqual(m.upgrades.map((u) => u.attribute).sort(), ['cost', 'duration']);
    });

    it('rings the caster with walls around a clear 3x3, then they crumble', () => {
        const { id, player } = w.addPlayer(state, { moves: ['wall up'], current: 'wall up', x: 4, y: 4 });
        w.tick(1, player);
        w.shootProjectile(state, id);
        const placed = walls(state);
        assert.strictEqual(placed.length, 16);
        for (const o of placed) {
            assert.strictEqual(Math.max(Math.abs(o.pos.x - 4), Math.abs(o.pos.y - 4)), 2);
        }
        assert.strictEqual(player.moves['wall up'].xp, 1, 'casting levels it');
        w.tick(99, player);
        assert.strictEqual(walls(state).length, 16, 'still standing just before the end');
        w.tick(1, player);
        assert.strictEqual(walls(state).length, 0, 'gone after its duration');
    });
});
