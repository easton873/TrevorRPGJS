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
    });

    it('starts with 10 enemies, clear of the entrance', () => {
        const fresh = room.enemiesFunc();
        assert.strictEqual(fresh.length, 10);
        assert.ok(fresh.every((e) => e.pos.y < 14), 'the entrance is on the bottom');
    });

    it('refills one enemy per tick up to 10', () => {
        w.addPlayer(room, { x: 1, y: 1 });
        room.enemies.length = 5;
        w.tick();
        assert.strictEqual(room.enemies.length, 6, 'one enemy per tick');
        w.tick(10);
        assert.strictEqual(room.enemies.length, 10, 'refilled to the cap');
    });

    it('never exceeds the cap', () => {
        w.addPlayer(room, { x: 1, y: 1 });
        room.enemies.length = 0;
        w.tick(room.spawner.max + 10);
        assert.ok(room.enemies.length <= room.spawner.max);
    });

    it('does not spawn next to a player', () => {
        w.addPlayer(room, { x: 10, y: 10 });
        room.enemies.length = 0;
        let spawned = 0;
        for (let i = 0; i < 30; i++) {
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
        w.tick(3);
        assert.strictEqual(room.enemies.length, 0);
    });
});

describe('room layout', () => {
    const states = w.rooms;
    const doorTo = (room, dest) => room.friends.find((f) => f.type === 'door' && f.destination === dest);
    const spawners = states.map((s, i) => i).filter((i) => states[i].spawner);

    it('has the endless room between the seeker room and the boss room, and a basic spawner off the starter room', () => {
        assert.strictEqual(spawners.length, 2);
        const basic = spawners.find((i) => i !== ENDLESS_ROOM);
        assert.ok(doorTo(states[1], basic), 'starter -> basic spawner');
        assert.ok(!doorTo(states[1], ENDLESS_ROOM));
        assert.ok(doorTo(states[ENDLESS_ROOM], w.BOSS_ROOM), 'endless -> boss');
        assert.ok(!doorTo(states[2], w.BOSS_ROOM), 'the fireball place no longer leads to the boss');
        const seeker = states.findIndex((s) => !s.spawner && s.enemies.some((e) => e.moves && e.moves.seeker));
        assert.ok(doorTo(states[seeker], ENDLESS_ROOM), 'seeker -> endless');
        assert.ok(!doorTo(states[seeker], w.BOSS_ROOM), 'seeker no longer leads straight to the boss');
    });

    it('the basic spawner only makes chasers, line walkers and dummies', () => {
        const basic = states[spawners.find((i) => i !== ENDLESS_ROOM)];
        const kinds = (list) => list.every((e) => e.color === '#885511' || e.color === '#FFFF00' || e.color === '#FFFFFF');
        assert.ok(kinds(basic.enemiesFunc()));
        w.resetRoom(basic);
        basic.enemies.length = 0;
        w.addPlayer(basic, { x: 1, y: 1 });
        w.tick(30);
        assert.ok(basic.enemies.length > 0 && kinds(basic.enemies));
    });
});
