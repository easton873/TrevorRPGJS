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

    it('starts empty and spawns enemies over time once a player is inside', () => {
        w.addPlayer(room, { x: 1, y: 1 });
        assert.strictEqual(room.enemies.length, 0);
        w.tick(room.spawner.interval * 3);
        assert.ok(room.enemies.length >= 2, 'enemies kept arriving');
    });

    it('never exceeds the cap', () => {
        w.addPlayer(room, { x: 1, y: 1 });
        w.tick(room.spawner.interval * (room.spawner.max + 10));
        assert.ok(room.enemies.length <= room.spawner.max);
    });

    it('does not spawn next to a player', () => {
        w.addPlayer(room, { x: 10, y: 10 });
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
        w.tick(room.spawner.interval * 3);
        assert.strictEqual(room.enemies.length, 0);
    });
});
