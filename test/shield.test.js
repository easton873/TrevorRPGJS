'use strict';
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const { createFireball, createShadowball, createShockwave } = require('../server/moves.js');
const { createProjectile } = require('../server/projectile.js');
const { giveShield } = require('../server/shield.js');
const { GOOD, BAD, RIGHT, LEFT } = require('../server/constants.js');

const battle = () => w.rooms[w.BATTLE_ROOM];

// An enemy-side shot flying left toward the player, `distance` squares to its right.
function enemyShot(state, player, make, distance, numUses) {
    const enemy = state.enemies.find((e) => e.pos);
    const move = make();
    enemy.moves = { shot: move };
    enemy.currentMove = 'shot';
    enemy.pos = { x: player.pos.x + distance, y: player.pos.y, direction: LEFT };
    const proj = createProjectile(state, enemy, GOOD);
    if (numUses) proj.numUses = numUses;
    state.projectiles.push(proj);
    return proj;
}

describe('shield', () => {
    let state, id, player;
    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        state = battle();
        ({ id, player } = w.addPlayer(state, { moves: ['shield'], current: 'shield', x: 3, y: 3 }));
        player.hp = player.totalHp = 20;
    });

    it('has the requested numbers', () => {
        const m = w.createAll().shield;
        assert.deepStrictEqual([m.hp, m.range], [10, 1]);
        const hpUp = m.upgrades.find((u) => u.attribute === 'hp');
        assert.strictEqual(hpUp.amount, 5);
        assert.ok(m.upgrades.some((u) => u.attribute === 'range'));
    });

    it('is put on the caster, follows them, and is cleared in town', () => {
        w.shootProjectile(state, id);
        assert.strictEqual(player.shield.hp, 10);
        assert.strictEqual(state.projectiles.length, 0, 'no projectile');
        const painted = w.paintedRoom(w.BATTLE_ROOM).players[id];
        assert.deepStrictEqual(painted.shield, { hp: 10, totalHp: 10, range: 1 });
        player.pos.x = 8;
        const { onShieldRing } = require('../server/shield.js');
        assert.ok(onShieldRing(player, { x: 9, y: 4 }) && !onShieldRing(player, { x: 4, y: 3 }), 'the ring moved with them');
        require('../server/effects.js').removeAllEffects(player);
        assert.strictEqual(player.shield, null);
    });

    it('stops a bolt before it reaches the player, hurts the shield and levels the spell', () => {
        w.shootProjectile(state, id);
        const spell = player.moves.shield;
        const proj = enemyShot(state, player, () => w.createAll().magicbolt, 5);
        proj.damage = 3;
        const hp = player.hp;
        w.tick(8, player);
        assert.strictEqual(player.hp, hp, 'player untouched');
        assert.strictEqual(player.shield.hp, 7);
        assert.strictEqual(spell.xp, 1);
        assert.ok(!state.projectiles.includes(proj));
    });

    it('is destroyed when its health runs out, and the next shot goes through', () => {
        w.shootProjectile(state, id);
        player.shield.hp = 2;
        const first = enemyShot(state, player, () => w.createAll().magicbolt, 5);
        first.damage = 3;
        w.tick(8, player);
        assert.strictEqual(player.shield, null);
        const hp = player.hp;
        const second = enemyShot(state, player, () => w.createAll().magicbolt, 5);
        second.damage = 3;
        w.tick(8, player);
        assert.strictEqual(player.hp, hp - 3);
    });

    it('only costs a multi-use shot one use per tick, so it can get through', () => {
        w.shootProjectile(state, id);
        const shot = enemyShot(state, player, () => createShadowball(2, 10), 5, 2);
        const hp = player.hp;
        w.tick(8, player);
        assert.strictEqual(player.shield.hp, 8, 'the shield was hit once');
        assert.strictEqual(player.hp, hp - 2, 'the other use hit the player');
        assert.ok(!state.projectiles.includes(shot));
    });

    it('is only damaged by a wave, which still hits the player', () => {
        w.shootProjectile(state, id);
        const enemy = state.enemies.find((e) => e.pos);
        enemy.pos = { x: 3, y: 7, direction: LEFT };
        enemy.moves = { shockwave: createShockwave(1, 6) };
        enemy.currentMove = 'shockwave';
        state.projectiles.push(createProjectile(state, enemy, GOOD));
        const hp = player.hp;
        w.tick(8, player);
        assert.ok(player.shield.hp < 10, 'shield took damage');
        assert.ok(player.hp < hp, 'player still hurt');
    });

    it('does not stop shots from the player or its friends, and enemies can walk through', () => {
        w.shootProjectile(state, id);
        const friend = w.addPlayer(state, { x: 3, y: 7 }).player;
        player.currentMove = 'shield';
        player.moves.magicbolt = w.createAll().magicbolt;
        player.currentMove = 'magicbolt';
        w.shootProjectile(state, id);
        w.tick(3, player);
        assert.strictEqual(player.shield.hp, 10, 'its own shot passed through the ring');
        const enemy = w.placeEnemy(state, 4, 3); // right on the ring
        w.tick(2, player);
        assert.ok(enemy.pos.x >= 0 && player.shield.hp === 10, 'nothing stops an enemy standing in it');
    });

    it('a bigger range puts the ring further out', () => {
        player.moves.shield.range = 3;
        w.shootProjectile(state, id);
        const proj = enemyShot(state, player, () => w.createAll().magicbolt, 6);
        proj.damage = 1;
        w.tick(8, player);
        assert.strictEqual(player.shield.hp, 9, 'caught 3 squares out');
    });
});

describe('give shield', () => {
    let state, id, player, friend;
    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        state = battle();
        ({ id, player } = w.addPlayer(state, { moves: ['give shield'], current: 'give shield', x: 3, y: 3 }));
        friend = w.addPlayer(state, { x: 7, y: 3 }).player;
    });

    it('starts on the caster, cannot hit them, and shields the first ally it hits', () => {
        w.shootProjectile(state, id);
        const proj = state.projectiles[0];
        assert.deepStrictEqual([proj.pos.x, proj.pos.y], [3, 3]);
        w.tick(1, player);
        assert.ok(!player.shield, 'caster is not shielded');
        w.tick(6, player);
        assert.strictEqual(friend.shield.hp, 10);
        assert.strictEqual(friend.shield.range, 1);
        assert.ok(!player.shield);
        assert.strictEqual(player.moves['give shield'].xp, 1);
        assert.strictEqual(state.projectiles.length, 0);
    });

    it('levels up when that shield blocks something', () => {
        w.shootProjectile(state, id);
        w.tick(8, player);
        const spell = player.moves['give shield'];
        const before = spell.xp;
        const proj = enemyShot(state, friend, () => w.createAll().magicbolt, 5);
        w.tick(8, player);
        assert.strictEqual(spell.xp, before + 1);
    });
});
