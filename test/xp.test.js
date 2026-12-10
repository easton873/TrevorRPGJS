'use strict';
// How much experience a move needs to level up: the default curve, or one chosen when it is made.
const { describe, it } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const { xpBusiness, createOffensiveMove } = require('../server/moves.js');

// Feed experience one point at a time and record the total experience at each level-up.
function thresholds(move, levels) {
    const at = [];
    while (move.level < levels + 1) {
        xpBusiness(move);
        if (move.last === move.xp && at[at.length - 1] !== move.xp) at.push(move.xp);
    }
    return at;
}

const make = (xp) => createOffensiveMove('test', 1, 1, 1, 1, [], xp ? { xp } : undefined);

describe('experience needed to level up', () => {
    it('is the default curve (10, then 21 more, then 34 more) unless a move asks otherwise', () => {
        assert.deepStrictEqual(thresholds(make(), 3), [10, 31, 65]);
        assert.strictEqual(w.createAll().magicbolt.nextLevel, 10);
    });

    it('can be linear: a start, and a flat amount more each level', () => {
        assert.deepStrictEqual(thresholds(make({ type: 'linear', start: 5, increase: 5 }), 3), [5, 15, 30]);
        assert.deepStrictEqual(thresholds(make({ type: 'linear', start: 20, increase: 0 }), 3), [20, 40, 60]);
    });

    it('can be exponential: a start, and each level costs `increase` times the last', () => {
        assert.deepStrictEqual(thresholds(make({ type: 'exponential', start: 5, increase: 2 }), 3), [5, 15, 35]);
    });

    it('can be scaled by a multiplier on top of any curve', () => {
        assert.deepStrictEqual(thresholds(make({ multiplier: 3 }), 2), [30, 93]);
        assert.deepStrictEqual(thresholds(make({ type: 'linear', start: 5, increase: 5, multiplier: 2 }), 2), [10, 30]);
    });

    it('always needs at least one point and whole numbers', () => {
        const tiny = make({ type: 'linear', start: 0.2, increase: 0 });
        assert.strictEqual(tiny.nextLevel, 1);
        const odd = make({ type: 'exponential', start: 3, increase: 1.5 });
        assert.ok(Number.isInteger(odd.nextLevel));
    });

    it('is carried by the spell when a player buys it, so owned copies level the same way', () => {
        const aura = w.createAll().healaura;
        assert.strictEqual(aura.nextLevel, 1000, 'heal aura: 100 times the default first level');
        const owned = JSON.parse(JSON.stringify(aura));
        owned.xp = owned.nextLevel - 1;
        xpBusiness(owned);
        assert.strictEqual(owned.level, 2);
        assert.strictEqual(owned.nextLevel, 1000 + 2100);
    });
});
