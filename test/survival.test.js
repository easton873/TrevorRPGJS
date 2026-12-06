'use strict';
// Players can be hurt and killed, and casting really costs mana.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const { doPlayerDamage } = require('../server/entity.js');

const MAGIC_BOLT_COST = 1;

describe('taking damage', () => {
    let state;
    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        state = w.rooms[w.BATTLE_ROOM];
    });

    // A fresh player (the class's real health) with an enemy standing right next to them.
    function scene(playerClass = 0) {
        const { player } = w.addPlayer(state, { playerClass, x: 10, y: 10, keepStats: true });
        const enemy = w.placeEnemy(state, 11, 10);
        const pin = () => { enemy.pos.x = 11; enemy.pos.y = 10; }; // don't let it wander off
        return { player, enemy, pin };
    }

    it('an enemy next to a player hurts them', () => {
        const { player, pin } = scene();
        const start = player.hp;
        for (let i = 0; i < 30; i++) { w.tick(1); pin(); }
        assert.ok(player.hp < start, 'health went down: ' + start + ' -> ' + player.hp);
    });

    it('an enemy that stays next to a player eventually kills them', () => {
        const { player, pin } = scene();
        let ticks = 0;
        while (player.hp > 0 && ticks < 400) { w.tick(1); pin(); ticks++; }
        assert.ok(player.hp <= 0, 'the player died after ' + ticks + ' ticks');
        assert.ok(ticks < 200, 'and not absurdly slowly');
    });

    it('a transparent (invincible) player takes no damage', () => {
        const { player, pin } = scene();
        player.transparent = true;
        const start = player.hp;
        for (let i = 0; i < 60; i++) { w.tick(1); pin(); }
        assert.strictEqual(player.hp, start);
    });

    it('a player far from any enemy keeps their health', () => {
        const { player } = w.addPlayer(state, { x: 10, y: 10, keepStats: true }); // enemies stay parked in the far corner
        const start = player.hp;
        w.tick(60);
        assert.strictEqual(player.hp, start);
    });

    describe('takeDamage for players', () => {
        const hurt = (hp, totalHp, damage) => {
            const player = { hp, totalHp };
            doPlayerDamage(player, damage);
            return player.hp;
        };
        it('subtracts damage', () => assert.strictEqual(hurt(10, 10, 3), 7));
        it('adds healing, up to the maximum', () => {
            assert.strictEqual(hurt(5, 10, -3), 8);
            assert.strictEqual(hurt(9, 10, -3), 10);
        });
        it('can reach zero and below (that is how the client knows to respawn)', () => {
            assert.strictEqual(hurt(2, 10, 2), 0);
            assert.ok(hurt(1, 10, 5) < 0);
        });
        it('keeps one decimal', () => assert.strictEqual(hurt(10, 10, 0.1 + 0.2), 9.7));
    });
});

describe('mana', () => {
    let state;
    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        state = w.rooms[w.BATTLE_ROOM];
    });
    const fresh = (playerClass = 0) => w.addPlayer(state, { playerClass, keepStats: true });

    it('casting spends mana immediately', () => {
        const { id, player } = fresh();
        const before = player.mana;
        w.shootProjectile(state, id);
        assert.strictEqual(player.mana, before - MAGIC_BOLT_COST);
    });

    it('does not refill instantly (it used to refill within a single tick)', () => {
        const { id, player } = fresh();
        w.shootProjectile(state, id);
        const after = player.mana;
        w.tick(1);
        assert.ok(player.mana > after, 'some came back');
        assert.ok(player.mana < after + 0.5, 'but only a trickle: ' + after + ' -> ' + player.mana);
        assert.ok(player.mana < player.totalMana, 'still not full');
    });

    it('regenerates at the class rate: classic 1 per second, healer 2 per second', () => {
        for (const [playerClass, perSecond] of [[0, 1], [1, 2]]) {
            const { player } = fresh(playerClass);
            player.mana = 0;
            w.tick(10); // one second at 10 frames per second
            assert.ok(Math.abs(player.mana - perSecond) < 0.01, 'class ' + playerClass + ' regained ' + player.mana + ', expected ' + perSecond);
        }
    });

    it('never goes above the maximum', () => {
        const { player } = fresh();
        player.mana = player.totalMana - 0.35;
        for (let i = 0; i < 40; i++) {
            w.tick(1);
            assert.ok(player.mana <= player.totalMana);
        }
        assert.strictEqual(player.mana, player.totalMana);
    });

    it('stays free of floating-point drift (0.1 + 0.2 is 0.30000000000000004)', () => {
        const { player } = fresh();
        player.mana = 0;
        for (let i = 0; i < 12; i++) {
            w.tick(1);
            assert.strictEqual(Math.round(player.mana * 1000) / 1000, player.mana, 'clean number after ' + (i + 1) + ' ticks: ' + player.mana);
        }
    });

    it('a player without enough mana cannot cast', () => {
        const { id, player } = fresh();
        player.mana = 0;
        w.shootProjectile(state, id);
        assert.strictEqual(state.projectiles.length, 0);
        assert.strictEqual(player.mana, 0);
    });

    it('spamming a spell runs the player dry: roughly the mana pool plus what regenerates', () => {
        const { id, player } = fresh();
        let casts = 0;
        for (let i = 0; i < 30; i++) {
            const before = player.mana;
            w.shootProjectile(state, id);
            if (player.mana < before) casts++;
            state.projectiles.length = 0;
            w.tick(1);
        }
        // 10 mana in the pool + 3 seconds x 1 mana/s regenerated, at 1 mana per cast
        assert.ok(casts >= 10, 'at least the whole pool was usable: ' + casts);
        assert.ok(casts <= 14, 'but not more than pool + regeneration: ' + casts);
    });

    it('the trainer\'s regeneration upgrade (+0.1 per tick) makes it faster', () => {
        const { player } = fresh();
        player.manaRecharge = Math.round((player.manaRecharge + 0.1) * 10) / 10; // what the trainer screen does
        player.mana = 0;
        w.tick(10);
        assert.ok(Math.abs(player.mana - 2) < 0.01, 'two mana per second after one upgrade: ' + player.mana);
    });
});
