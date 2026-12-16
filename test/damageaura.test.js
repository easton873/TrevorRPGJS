'use strict';
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');

const battle = () => w.rooms[w.BATTLE_ROOM];
const auras = (s) => s.projectiles.filter((p) => p.type === 'damageaura');
const projs = (s) => s.projectiles.filter((p) => p.type === 'damageauraproj');

describe('damageaura', () => {
    let state, id, player;
    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        state = battle();
        ({ id, player } = w.addPlayer(state, { moves: ['damageaura'], current: 'damageaura' }));
    });

    it('has radius 3, a 100 xp curve that grows x5, and no upgrade for projectile range', () => {
        const move = w.createAll().damageaura;
        assert.strictEqual(move.range, 3);
        assert.strictEqual(move.damage, .05);
        assert.strictEqual(move.price, 800);
        assert.strictEqual(move.cost, 10);
        assert.strictEqual(move.upgrades.find((u) => u.attribute === 'damage').amount, .05);
        assert.strictEqual(move.nextLevel, 100);
        const { xpNeeded } = require('../server/moves.js');
        assert.deepStrictEqual([1, 2, 3].map((l) => xpNeeded(move.xpCurve, l)), [100, 500, 2500]);
        assert.ok(!move.upgrades.some((u) => u.attribute === 'projRange'));
    });

    it('shoots a proj that does no damage, and blooms into an aura when it hits an enemy', () => {
        const enemy = w.placeEnemy(state, 8, 3);
        w.shootProjectile(state, id);
        assert.strictEqual(projs(state).length, 1);
        assert.strictEqual(auras(state).length, 0);
        const hp = enemy.hp;
        w.tick(1, player);
        assert.strictEqual(enemy.hp, hp, 'no damage from the proj');
        w.tick(8, player);
        assert.strictEqual(projs(state).length, 0, 'proj gone');
        assert.strictEqual(auras(state).length, 1, 'exactly one aura');
        assert.ok(enemy.hp < hp, 'aura damages the enemy: ' + hp + ' -> ' + enemy.hp);
        assert.strictEqual(auras(state)[0].radius, 3);
    });

    it('blooms after travelling 10 blocks', () => {
        w.shootProjectile(state, id);
        w.tick(9, player);
        assert.strictEqual(auras(state).length, 0);
        w.tick(3, player);
        assert.strictEqual(projs(state).length, 0);
        assert.strictEqual(auras(state).length, 1);
        assert.ok(Math.abs(auras(state)[0].pos.x - 13) <= 1, 'near 10 blocks away: ' + auras(state)[0].pos.x);
    });

    it('blooms on the obstacle it hits', () => {
        w.addObstacle(state, require('../server/obstacles.js').createWall({ x: 7, y: 3 }, w.createDimensions(1, 1)));
        w.shootProjectile(state, id);
        w.tick(8, player);
        assert.strictEqual(auras(state).length, 1);
        assert.strictEqual(auras(state)[0].pos.x, 7);
    });
});
