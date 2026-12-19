'use strict';
// The 10-slot spell hotbar: auto-equip while there is room, manual rearranging after that.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');

describe('spell hotbar (server)', () => {
    let engine, client;
    const real = () => w.rooms[0].players.p;
    const catalogNames = () => Object.keys(w.createAll());
    const buy = (...names) => {
        real().npc = { type: 'teacher' };
        real().gold = 1e9;
        names.forEach((n) => client.handle('npc', 'buySpell', n));
    };

    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        engine = w.createEngine();
        client = w.connect(engine, 'p');
        client.handle('joinGame', '#ff0000', 'Pat', 0);
    });

    it('starts with the class spells on the first keys', () => {
        assert.deepStrictEqual(real().hotbar, ['magicbolt', 'fireball', null, null, null, null, null, null, null, null]);
    });

    it('equips bought spells to the next free key until all 10 are used', () => {
        const spare = catalogNames().filter((n) => !(n in real().moves));
        assert.ok(spare.length >= 9, 'enough spells to fill the bar and overflow');
        buy(...spare.slice(0, 8));
        assert.strictEqual(real().hotbar.filter(Boolean).length, 10);
        assert.strictEqual(real().hotbar[2], spare[0]);
        buy(spare[8]);
        assert.ok(real().moves[spare[8]], 'the spell is owned');
        assert.ok(!real().hotbar.includes(spare[8]), 'but not equipped: the bar was full');
    });

    it('fills the first gap, not the end, after a spell was unequipped', () => {
        const spare = catalogNames().filter((n) => !(n in real().moves));
        client.handle('hotbar', ['magicbolt', null, null, null, null, null, null, null, null, null]);
        buy(spare[0]);
        assert.strictEqual(real().hotbar[1], spare[0]);
    });

    it('number keys select the spell on that slot; empty and unowned slots do nothing', () => {
        client.handle('hotbar', ['fireball', null, 'magicbolt', null, null, null, null, null, null, null]);
        client.handle('keydown', 51); // 3
        assert.strictEqual(real().currentMove, 'magicbolt');
        client.handle('keydown', 50); // 2 is empty
        assert.strictEqual(real().currentMove, 'magicbolt');
        client.handle('keydown', 49); // 1
        assert.strictEqual(real().currentMove, 'fireball');
    });

    it('key 0 is the tenth slot', () => {
        const hotbar = Array(10).fill(null);
        hotbar[9] = 'fireball';
        hotbar[0] = 'magicbolt';
        client.handle('hotbar', hotbar);
        client.handle('keydown', 48);
        assert.strictEqual(real().currentMove, 'fireball');
    });

    it('q cycles through equipped spells only', () => {
        const spare = catalogNames().filter((n) => !(n in real().moves));
        buy(spare[0]);
        client.handle('hotbar', ['magicbolt', null, spare[0], null, null, null, null, null, null, null]);
        real().currentMove = 'magicbolt';
        client.handle('keydown', 81);
        assert.strictEqual(real().currentMove, spare[0]);
        client.handle('keydown', 81);
        assert.strictEqual(real().currentMove, 'magicbolt');
    });

    it('unequipping the spell in hand switches to an equipped one', () => {
        real().currentMove = 'fireball';
        client.handle('hotbar', ['magicbolt', null, null, null, null, null, null, null, null, null]);
        assert.strictEqual(real().currentMove, 'magicbolt');
    });

    describe('rejects bad hotbars', () => {
        const rejects = (hotbar) => {
            const before = real().hotbar.slice();
            client.handle('hotbar', hotbar);
            assert.deepStrictEqual(real().hotbar, before);
        };
        const blank = () => Array(10).fill(null);
        it('wrong length or type', () => {
            rejects(null);
            rejects('magicbolt');
            rejects(['magicbolt']);
            rejects([...blank(), 'magicbolt']);
        });
        it('spells the player does not own', () => {
            const spare = catalogNames().find((n) => !(n in real().moves));
            rejects(['magicbolt', spare, ...Array(8).fill(null)]);
            rejects(['__proto__', ...Array(9).fill(null)]);
        });
        it('duplicates, non-strings, or an empty bar', () => {
            rejects(['magicbolt', 'magicbolt', ...Array(8).fill(null)]);
            rejects([5, ...Array(9).fill(null)]);
            rejects(blank());
        });
    });
});
