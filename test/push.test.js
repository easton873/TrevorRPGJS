'use strict';
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const { createWall, lookUpObstacle } = require('../server/obstacles.js');

let state;
beforeEach(() => {
    w.rooms.forEach(w.resetRoom);
    state = w.rooms[w.BATTLE_ROOM];
});

function caster(spell, extra = {}) {
    return w.addPlayer(state, Object.assign({ moves: [spell], current: spell, x: 2, y: 4, direction: w.RIGHT }, extra));
}
// enemies stand still (they would otherwise walk back toward the player and muddy the positions)
const place = (x, y, n = 0) => { const e = w.placeEnemy(state, x, y, n); e.speed = 1e9; return e; };
const wall = (x, y) => { const o = createWall({ x, y }, { x: 1, y: 1 }); w.addObstacle(state, o); return o; };

describe('push', () => {
    it('is a defense spell: 50 gold, 1 mana, starts at 3 squares and the distance is upgradable', () => {
        const m = w.createAll().push;
        assert.strictEqual(m.price, 50);
        assert.strictEqual(m.cost, 1);
        assert.strictEqual(m.distance, 3);
        assert.deepStrictEqual(m.classes, [5]);
        assert.deepStrictEqual(m.upgrades.map((u) => u.attribute), ['distance', 'cost']);
    });

    it('shoves an enemy the way the shot was flying', () => {
        const { id, player } = caster('push');
        const enemy = place( 6, 4);
        w.tick(1, player);
        w.shootProjectile(state, id);
        w.tick(8, player);
        assert.deepStrictEqual([enemy.pos.x, enemy.pos.y], [9, 4]);
    });

    it('shoves up when it flies up', () => {
        const { id, player } = caster('push', { x: 6, y: 8, direction: w.UP });
        const enemy = place( 6, 4);
        w.tick(1, player);
        w.shootProjectile(state, id);
        w.tick(8, player);
        assert.deepStrictEqual([enemy.pos.x, enemy.pos.y], [6, 1]);
    });

    it('shoves an obstacle (a wall) and the square it left is walkable', () => {
        const { id, player } = caster('push');
        const o = wall(6, 4);
        w.tick(1, player);
        w.shootProjectile(state, id);
        w.tick(8, player);
        assert.deepStrictEqual([o.pos.x, o.pos.y], [9, 4]);
        assert.ok(!lookUpObstacle({ x: 6, y: 4 }, state.obstacles));
        assert.ok(lookUpObstacle({ x: 9, y: 4 }, state.obstacles));
    });

    it('stops short when something is in the way, and moves further once upgraded', () => {
        const { id, player } = caster('push');
        const enemy = place( 6, 4);
        wall(8, 4);
        w.tick(1, player);
        w.shootProjectile(state, id);
        w.tick(8, player);
        assert.strictEqual(enemy.pos.x, 7, 'stopped against the wall');

        w.rooms.forEach(w.resetRoom);
        const second = caster('push');
        second.player.moves.push.distance = 5;
        const far = place( 6, 4);
        w.tick(1, second.player);
        w.shootProjectile(state, second.id);
        w.tick(8, second.player);
        assert.strictEqual(far.pos.x, 11);
    });

    it('is used up by its first hit', () => {
        const { id, player } = caster('push');
        const a = place( 6, 4);
        const o = wall(12, 4);
        w.tick(1, player);
        w.shootProjectile(state, id);
        w.tick(12, player);
        assert.strictEqual(a.pos.x, 9);
        assert.strictEqual(o.pos.x, 12, 'the wall behind is untouched');
    });
});

describe('push wave', () => {
    it('is a defense spell: 600 gold, 7 mana, range upgradable', () => {
        const all = w.createAll();
        const m = all['push wave'];
        assert.strictEqual(m.price, 600);
        assert.strictEqual(m.cost, 7);
        assert.strictEqual(m.range, all['skeleton wave'].range);
        assert.deepStrictEqual(m.classes, [5]);
        assert.deepStrictEqual(m.upgrades.map((u) => u.attribute), ['range', 'cost']);
    });

    it('pushes enemies and obstacles away from the center, each one square at a time', () => {
        const { id, player } = caster('push wave', { x: 8, y: 8 });
        const right = place(10, 8);
        const up = wall(8, 6);
        const left = place(7, 8, 1);
        w.tick(1, player);
        w.shootProjectile(state, id);
        w.tick(2, player); // the ring starts on the caster's square, then spreads out a square a tick
        assert.strictEqual(left.pos.x, 6, 'the one beside the caster is shoved a square left');
        w.tick(1, player);
        assert.strictEqual(up.pos.y, 5, 'the wall goes up');
        assert.strictEqual(right.pos.x, 11, 'the enemy goes right');
        w.tick(10, player);
        assert.strictEqual(up.pos.x, 8, 'straight up, no sideways drift');
        assert.strictEqual(right.pos.y, 8);
    });
});
