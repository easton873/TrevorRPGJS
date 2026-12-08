'use strict';
// The endless room keeps spawning enemies while someone is in it, up to a cap.

const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');

const ENDLESS_ROOM = 5;

describe('endless spawn room', () => {
    let room;
    beforeEach(() => {
        room = w.rooms[ENDLESS_ROOM];
        w.resetRoom(room);
        room.spawner.ticks = 0;
    });

    it('starts with 10 enemies on distinct tiles', () => {
        const fresh = room.enemiesFunc();
        assert.strictEqual(fresh.length, 10);
        assert.strictEqual(new Set(fresh.map((e) => e.pos.x + ',' + e.pos.y)).size, 10);
    });

    it('replaces enemies that die, keeping the room at 10', () => {
        w.addPlayer(room, { x: 1, y: 1 });
        room.enemies.length = 5;
        w.tick(room.spawner.interval * 3);
        assert.ok(room.enemies.length > 5, 'enemies kept arriving');
        assert.ok(room.enemies.length <= 10);
    });

    it('never exceeds the cap', () => {
        w.addPlayer(room, { x: 1, y: 1 });
        room.enemies.length = 0;
        w.tick(room.spawner.interval * (room.spawner.max + 10));
        assert.ok(room.enemies.length <= room.spawner.max);
    });

    it('does not spawn next to a player', () => {
        w.addPlayer(room, { x: 10, y: 10 });
        room.enemies.length = 0;
        let spawned = 0;
        for (let i = 0; i < room.spawner.interval * 10; i++) {
            const before = room.enemies.length;
            w.tick();
            if (room.enemies.length > before) {
                spawned++;
                const enemy = room.enemies[room.enemies.length - 1];
                // allow one step of movement after it appeared
                assert.ok(Math.hypot(enemy.pos.x - 10, enemy.pos.y - 10) >= 5, 'spawned away from the player');
            }
        }
        assert.ok(spawned > 0);
    });

    it('does nothing while the room is empty', () => {
        room.enemies.length = 0;
        w.tick(room.spawner.interval * 3);
        assert.strictEqual(room.enemies.length, 0);
    });
});
