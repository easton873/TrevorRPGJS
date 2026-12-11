'use strict';
// Shockwave, skeleton wave and explosions start on their center square; the other rings start beside it.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');

const battle = () => w.rooms[w.BATTLE_ROOM];

describe('wave starting points', () => {
    let state, id, player;
    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        state = battle();
        ({ id, player } = w.addPlayer(state, { moves: ['shockwave', 'healwave'], x: 3, y: 3 }));
    });
    // Which distances (in squares, straight along x) from the caster the ring ever reaches.
    function reach(spell) {
        const hit = [];
        for (let d = 0; d <= 6; d++) {
            w.rooms.forEach(w.resetRoom);
            ({ id, player } = w.addPlayer(battle(), { moves: [spell], current: spell, x: 3, y: 3 }));
            const enemy = w.placeEnemy(battle(), 3 + d, 3);
            const hp = enemy.hp;
            w.shootProjectile(battle(), id);
            w.tick(12, player);
            if (enemy.hp < hp) hit.push(d);
        }
        return hit;
    }

    it('shockwave (range 4) hits the square under the caster and reaches 3 squares out', () => {
        assert.deepStrictEqual(reach('shockwave'), [0, 1, 2, 3]);
    });
});
