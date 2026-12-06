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
