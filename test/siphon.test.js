'use strict';
// Siphon health: hurts an enemy and heals the caster by the health the enemy really lost.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');

describe('siphon health', () => {
    let state, id, player, enemy;
    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        state = w.rooms[w.BATTLE_ROOM];
        ({ id, player } = w.addPlayer(state, { moves: ['siphon health'], current: 'siphon health', x: 3, y: 3, keepStats: true }));
        enemy = w.placeEnemy(state, 6, 3);
        enemy.hp = enemy.totalHp = 50;
    });
    const shoot = () => { w.shootProjectile(state, id); w.tick(8, player); };

    it('heals the caster by the damage it did', () => {
        player.hp = 4;
        const damage = player.moves['siphon health'].damage;
        shoot();
        assert.strictEqual(enemy.hp, 50 - damage);
        assert.strictEqual(player.hp, 4 + damage);
    });

    it('cannot heal past full health', () => {
        player.hp = player.totalHp - 1;
        shoot();
        assert.strictEqual(player.hp, player.totalHp);
    });

    it('only gives back what the enemy had left', () => {
        enemy.hp = 1;
        player.hp = 3;
        shoot();
        assert.ok(enemy.hp <= 0);
        assert.strictEqual(player.hp, 4, 'took 1, healed 1');
    });

    it('heals nothing when it misses', () => {
        enemy.pos.y = 9;
        player.hp = 3;
        shoot();
        assert.strictEqual(player.hp, 3);
    });
});
