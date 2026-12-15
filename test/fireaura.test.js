'use strict';
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const { createFreezeEffect, giveEffect, hasEffect } = require('../server/effects.js');

const battle = () => w.rooms[w.BATTLE_ROOM];

describe('fireaura', () => {
    let state, id, player, friend;
    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        state = battle();
        ({ id, player } = w.addPlayer(state, { moves: ['fireaura'], current: 'fireaura' }));
        friend = w.addPlayer(state, { x: 4, y: 3 }).player;
    });

    it('has the requested numbers', () => {
        const m = w.createAll().fireaura;
        assert.deepStrictEqual([m.range, m.cost, m.duration, m.price, m.damage], [3, 5, 150, 300, .01]);
        assert.strictEqual(m.nextLevel, 100);
        assert.deepStrictEqual([1, 2, 3].map((l) => require('../server/moves.js').xpNeeded(m.xpCurve, l)), [100, 500, 2500]);
        assert.strictEqual(m.upgrades.find((u) => u.attribute === 'damage').amount, .01);
        assert.strictEqual(m.type, 'projectile');
    });

    it('spawns on the caster with no projectile, and hurts enemies a little', () => {
        const enemy = w.placeEnemy(state, 5, 3);
        const hp = enemy.hp;
        w.shootProjectile(state, id);
        assert.strictEqual(state.projectiles.length, 1);
        assert.strictEqual(state.projectiles[0].type, 'fireaura');
        w.tick(5, player);
        assert.ok(enemy.hp < hp && hp - enemy.hp < 1, 'little damage: ' + (hp - enemy.hp));
    });

    it('stops teammates being frozen, thaws them, and lapses after they leave', () => {
        giveEffect(friend, createFreezeEffect(friend, 50));
        assert.ok(hasEffect(friend, 'freeze'));
        w.shootProjectile(state, id);
        w.tick(2, player);
        assert.ok(hasEffect(friend, 'fireward') && hasEffect(player, 'fireward'));
        assert.ok(!hasEffect(friend, 'freeze'), 'thawed');
        giveEffect(friend, createFreezeEffect(friend, 50));
        assert.ok(!hasEffect(friend, 'freeze'), 'cannot be frozen inside');
        assert.strictEqual(Object.values(friend.effects).filter((e) => e.name === 'fireward').length, 1, 'ward does not stack');
        state.projectiles.length = 0;
        w.tick(3, player);
        assert.ok(!hasEffect(friend, 'fireward'));
        giveEffect(friend, createFreezeEffect(friend, 50));
        assert.ok(hasEffect(friend, 'freeze'), 'freezable again outside');
    });
});

describe('aura boundaries', () => {
    it('cover the whole drawn square, right and bottom edges included', () => {
        w.rooms.forEach(w.resetRoom);
        const state = w.rooms[w.BATTLE_ROOM];
        const { id, player } = w.addPlayer(state, { moves: ['fireaura'], current: 'fireaura', x: 8, y: 8 });
        const radius = w.createAll().fireaura.range; // 3
        const bottomRight = w.placeEnemy(state, 8 + radius, 8 + radius, 0);
        const topLeft = w.placeEnemy(state, 8 - radius, 8 - radius, 1);
        const outside = w.placeEnemy(state, 8 + radius + 1, 8, 2);
        [bottomRight, topLeft, outside].forEach((e) => { e.speed = 1e9; });
        w.tick(1, player);
        w.shootProjectile(state, id);
        w.tick(3, player);
        assert.ok(bottomRight.hp < 1000, 'bottom right corner is hurt');
        assert.ok(topLeft.hp < 1000, 'top left corner is hurt');
        assert.strictEqual(outside.hp, 1000, 'one square past the edge is not');
    });
});
