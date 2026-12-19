'use strict';
// The kamikaze room: 20x20, right of the basic spawn room.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');

const states = w.rooms;
const doorTo = (room, dest) => room.friends.find((f) => f.type === 'door' && f.destination === dest);
// found before other tests change the rooms
const roomIndex = states.findIndex((s) => !s.spawner && s.gridsize === 20 && s.enemies.some((e) => e.moveFunc && e.moveFunc.name === 'kamakazeMove'));
const basicIndex = states.findIndex((s) => s.spawner && s.spawner.makers.length === 3);

describe('kamikaze room', () => {
    let room;
    beforeEach(() => {
        room = states[roomIndex];
        w.resetRoom(room);
    });

    it('hangs off the basic spawn room', () => {
        assert.ok(roomIndex > 0 && basicIndex > 0);
        assert.ok(doorTo(states[basicIndex], roomIndex));
        assert.ok(doorTo(room, basicIndex));
    });

    it('is 20x20 with a far kamikaze, 5 shooters about the room and a shooter against the wall level with the entrance', () => {
        assert.strictEqual(room.gridsize, 20);
        const fresh = room.enemiesFunc();
        const entrance = room.friends.find((f) => f.entrance);
        const kamikaze = fresh.filter((e) => e.moveFunc.name === 'kamakazeMove');
        const shooters = fresh.filter((e) => e.moveFunc.name === 'directionlessShot');
        assert.strictEqual(kamikaze.length, 1);
        assert.strictEqual(shooters.length, 6);
        assert.strictEqual(shooters.filter((e) => e.moves.magicbolt).length, 3, 'half of them shoot magic bolts');
        assert.strictEqual(shooters.filter((e) => e.moves.slow).length, 3);
        assert.ok(Math.hypot(kamikaze[0].pos.x - entrance.pos.x, kamikaze[0].pos.y - entrance.pos.y) >= 10, 'kamikaze is far from the door');
    });

    it('the door shooter hits you as soon as you arrive', () => {
        const entrance = room.friends.find((f) => f.entrance);
        const { player } = w.addPlayer(room, { x: entrance.pos.x, y: entrance.pos.y });
        room.enemies.length = 0;
        const guard = room.enemiesFunc().find((e) => Math.hypot(e.pos.x - entrance.pos.x, e.pos.y - entrance.pos.y) >= 8 &&
            (e.pos.x === entrance.pos.x || e.pos.y === entrance.pos.y));
        assert.ok(guard, 'a shooter stands lined up with the entrance, far across the room at the wall');
        assert.ok(guard.moves.magicbolt, 'the door shooter fires magic bolts');
        room.enemies.push(guard);
        w.tick(5, player); // one enemy turn, whatever its speed
        assert.ok(room.projectiles.length > 0, 'it fired right away');
    });
});
