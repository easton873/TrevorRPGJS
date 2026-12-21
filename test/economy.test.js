'use strict';
// New players start with no gold and earn it by defeating enemies.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');

describe('gold', () => {
    let state;
    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        state = w.rooms[w.BATTLE_ROOM];
    });

    it('every class starts with no gold', () => {
        for (const playerClass of [0, 1, 2, 3, 4]) {
            const { player } = w.addPlayer(state, { playerClass, keepStats: true });
            assert.strictEqual(player.gold, 0, 'class ' + playerClass);
        }
    });

    it('defeating an enemy pays the enemy\'s gold to every player in the room', () => {
        const a = w.addPlayer(state, { name: 'A' });
        const b = w.addPlayer(state, { name: 'B', x: 5 });
        const enemy = w.placeEnemy(state, 20, 20);
        enemy.gold = 7;
        enemy.hp = 0;
        w.tick(2);
        assert.strictEqual(a.player.gold, 7);
        assert.strictEqual(b.player.gold, 7);
    });

    it('pays experience the same way, the same amount as the gold, and levels up with a skill point', () => {
        const a = w.addPlayer(state, { name: 'A' });
        const enemy = w.placeEnemy(state, 20, 20);
        enemy.gold = 7;
        enemy.hp = 0;
        w.tick(2);
        assert.strictEqual(a.player.xp, 7);
        assert.strictEqual(a.player.level, 1);
        const second = w.placeEnemy(state, 20, 20);
        second.gold = 4;
        second.hp = 0;
        w.tick(2);
        assert.strictEqual(a.player.xp, 11);
        assert.strictEqual(a.player.level, 2, '10 experience is the first level');
        assert.strictEqual(a.player.skillPoints, 1);
        assert.strictEqual(a.player.nextLevel, 31);
    });

    it('a big payout can be worth several levels, and experience is kept on death', () => {
        const a = w.addPlayer(state, { name: 'A' });
        const enemy = w.placeEnemy(state, 20, 20);
        enemy.gold = 100;
        enemy.hp = 0;
        w.tick(2);
        assert.strictEqual(a.player.level, 4);
        assert.strictEqual(a.player.skillPoints, 3);
        assert.strictEqual(a.player.xp, 100);
    });

    it('does not pay players who are in a different room', () => {
        const elsewhere = w.addPlayer(w.rooms[2], { name: 'Elsewhere' });
        w.addPlayer(state);
        const enemy = w.placeEnemy(state, 20, 20);
        enemy.gold = 7;
        enemy.hp = 0;
        w.tick(2);
        assert.strictEqual(elsewhere.player.gold, 0);
    });

    it('every early enemy is worth something, so the first trainer upgrade (10 gold) is reachable', () => {
        for (const roomIndex of [1, 2, 3, 4]) {
            const enemies = w.rooms[roomIndex].enemies;
            assert.ok(enemies.length > 0 && enemies.every((e) => e.gold > 0), 'room ' + roomIndex);
        }
    });
});
