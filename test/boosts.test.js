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
        ({ id, player } = w.addPlayer(state, { keepStats: true, moves: ['boost health', 'boost mana', 'boost mana regen'] }));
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
        for (const [name, amount, step] of [['boost health', 5, 5], ['boost mana', 5, 5], ['boost mana regen', .5, .5]]) {
            const m = all[name];
            assert.deepStrictEqual([m.magnitude, m.cost, m.duration, m.range], [amount, 10, 100, 3], name);
            assert.strictEqual(m.upgrades.find((u) => u.attribute === 'magnitude').amount, step, name);
            assert.strictEqual(m.nextLevel, all.magicbolt.nextLevel, name);
            assert.ok(!m.xpCurve);
        }
        assert.strictEqual(xpNeeded(undefined, 2), 21);
    });

    it('boost health raises max health and health together, for caster and teammate, and unwinds', () => {
        player.hp = 5; player.totalHp = 10;
        friend.hp = 4; friend.totalHp = 10;
        cast('boost health');
        assert.deepStrictEqual([player.hp, player.totalHp], [10, 15], 'caster');
        assert.deepStrictEqual([friend.hp, friend.totalHp], [9, 15], 'teammate, even though the ring passes it twice');
        w.tick(120, player);
        assert.deepStrictEqual([player.hp, player.totalHp], [10, 10], 'only the total drops; health is capped');
        player.hp = 5; player.totalHp = 10;
    });

    it('when the boost ends health under the new max is left alone', () => {
        player.hp = 5; player.totalHp = 10;
        cast('boost health');
        player.hp = 7; // took damage while boosted: 7/15
        w.tick(120, player);
        assert.deepStrictEqual([player.hp, player.totalHp], [7, 10]);
    });

    it('boost mana works the same way, and does not stack with itself', () => {
        player.mana = 10; player.totalMana = 10;
        cast('boost mana');
        assert.strictEqual(player.totalMana, 15);
        cast('boost mana');
        assert.strictEqual(player.totalMana, 15, 'second hit only refreshes');
        w.tick(130, player);
        assert.strictEqual(player.totalMana, 10);
    });

    it('boost mana regen adds to the recharge and takes it back', () => {
        const base = player.manaRecharge;
        cast('boost mana regen');
        assert.strictEqual(player.manaRecharge, Math.round((base + .5) * 1000) / 1000);
        w.tick(130, player);
        assert.strictEqual(player.manaRecharge, base);
    });
});
