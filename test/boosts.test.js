'use strict';
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const { xpNeeded } = require('../server/moves.js');

const battle = () => w.rooms[w.BATTLE_ROOM];

describe('boost spells', () => {
    let state, id, player, friend;
    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        state = battle();
        state.enemies.length = 0; // nothing random should hurt the people being boosted
        ({ id, player } = w.addPlayer(state, { keepStats: true, moves: ['boost health wave', 'boost mana wave', 'boost mana regen wave'] }));
        friend = w.addPlayer(state, { keepStats: true, x: 5, y: 3 }).player;
        player.mana = player.totalMana = 100;
    });
    const cast = (name, ticks = 6) => {
        player.currentMove = name;
        player.counter = 99;
        w.shootProjectile(state, id);
        w.tick(ticks, player);
    };

    it('has the requested numbers and the magic bolt xp curve', () => {
        const all = w.createAll();
        for (const [name, amount, step] of [['boost health wave', 5, 5], ['boost mana wave', 5, 5], ['boost mana regen wave', .5, .5]]) {
            const m = all[name];
            assert.deepStrictEqual([m.magnitude, m.cost, m.duration, m.range], [amount, 10, 100, 3], name);
            assert.strictEqual(m.upgrades.find((u) => u.attribute === 'magnitude').amount, step, name);
            assert.strictEqual(m.nextLevel, all.magicbolt.nextLevel, name);
            assert.ok(!m.xpCurve);
        }
        assert.strictEqual(xpNeeded(undefined, 2), 21);
    });

    it('boost health raises a teammate max health and health together (not the caster), and unwinds', () => {
        player.hp = 5; player.totalHp = 10;
        friend.hp = 4; friend.totalHp = 10;
        cast('boost health wave');
        assert.deepStrictEqual([player.hp, player.totalHp], [5, 10], 'the caster is not boosted');
        assert.deepStrictEqual([friend.hp, friend.totalHp], [9, 15], 'teammate, even though the ring passes it twice');
        w.tick(120, player);
        assert.deepStrictEqual([friend.hp, friend.totalHp], [9, 10], 'only the total drops; health is capped');
    });

    it('when the boost ends health under the new max is left alone', () => {
        friend.hp = 5; friend.totalHp = 10;
        cast('boost health wave');
        friend.hp = 7; // took damage while boosted: 7/15
        w.tick(120, player);
        assert.deepStrictEqual([friend.hp, friend.totalHp], [7, 10]);
    });

    it('boost mana works the same way, and does not stack with itself', () => {
        friend.mana = 10; friend.totalMana = 10;
        cast('boost mana wave');
        assert.strictEqual(friend.totalMana, 15);
        assert.strictEqual(player.totalMana, 100, 'not the caster');
        cast('boost mana wave');
        assert.strictEqual(friend.totalMana, 15, 'second hit only refreshes');
        w.tick(130, player);
        assert.strictEqual(friend.totalMana, 10);
    });

    it('boost mana regen adds to the recharge and takes it back', () => {
        const base = friend.manaRecharge;
        cast('boost mana regen wave');
        assert.strictEqual(friend.manaRecharge, Math.round((base + .5) * 1000) / 1000);
        w.tick(130, player);
        assert.strictEqual(friend.manaRecharge, base);
    });
});

describe('boost bolts (healthboost, manaboost)', () => {
    let state, id, player, friend;
    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        state = battle();
        state.enemies.length = 0;
        ({ id, player } = w.addPlayer(state, { keepStats: true, moves: ['healthboost', 'manaboost'] }));
        friend = w.addPlayer(state, { keepStats: true, x: 6, y: 3 }).player;
        player.mana = player.totalMana = 100;
        friend.hp = 4; friend.totalHp = 10; friend.mana = 4; friend.totalMana = 10;
        friend.manaRecharge = 0; // so only the boost changes mana
    });
    const shoot = (name) => { player.currentMove = name; player.counter = 99; w.shootProjectile(state, id); w.tick(8, player); };

    it('cost 2 mana, boost 5 for 100 ticks and are in the effect class', () => {
        for (const name of ['healthboost', 'manaboost']) {
            const m = w.createAll()[name];
            assert.deepStrictEqual([m.cost, m.magnitude, m.duration, m.type], [2, 5, 100, 'projectile'], name);
            assert.deepStrictEqual(m.classes, [2], name);
            assert.strictEqual(m.upgrades.find((u) => u.attribute === 'magnitude').amount, 5, name);
        }
    });

    it('healthboost hits the ally it is shot at, not the caster, and unwinds', () => {
        const maxHp = player.totalHp;
        shoot('healthboost');
        assert.deepStrictEqual([friend.hp, friend.totalHp], [9, 15]);
        assert.strictEqual(player.totalHp, maxHp);
        w.tick(120, player);
        assert.strictEqual(friend.totalHp, 10);
    });

    it('manaboost raises max mana and mana, and one shot is one boost', () => {
        shoot('manaboost');
        assert.deepStrictEqual([friend.mana, friend.totalMana], [9, 15]);
        assert.strictEqual(state.projectiles.length, 0, 'the bolt is used up');
    });

    it('the effect class starts with both', () => {
        const probe = w.rooms[w.SAFE_ROOM];
        w.createPlayer(probe, 'effectTester', '#ff0000', 'Eff', 2);
        const made = probe.players.effectTester;
        assert.ok(made.moves.healthboost && made.moves.manaboost);
        assert.ok(made.hotbar.includes('healthboost') && made.hotbar.includes('manaboost'));
        assert.ok(made.moves.magicbolt && made.moves.slow, 'and keeps what it had');
    });
});

describe('effects on the HUD', () => {
    it('lists each kind of effect once, however many hits of it there are', () => {
        const { giveEffect, createSlowEffect, createFreezeEffect } = require('../server/effects.js');
        w.rooms.forEach(w.resetRoom);
        const state = battle();
        const { id, player } = w.addPlayer(state);
        giveEffect(player, createSlowEffect(player, 50, 2));
        giveEffect(player, createSlowEffect(player, 50, 2));
        giveEffect(player, createFreezeEffect(player, 50));
        const painted = w.paintedRoom(w.BATTLE_ROOM).players[id];
        assert.deepStrictEqual(painted.effects, ['slow', 'freeze']);
    });

    it('formats labels, once each', async () => {
        const { effectLabels } = await import('../frontend/js/ui/effects.js');
        assert.deepStrictEqual(effectLabels(['slow', 'speedboost', 'slow', 'boost mana regen']), ['Slow', 'Speed boost', 'Boost mana regen']);
        assert.deepStrictEqual(effectLabels(undefined), []);
    });
});
