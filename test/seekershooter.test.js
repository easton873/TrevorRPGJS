'use strict';
// The seeker shooter sits still and fires seekers (range 25, damage 2) at players.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const { createSeekerShooter } = require('../server/enemy.js');
const { createObstacles } = require('../server/obstacles.js');

describe('seeker shooter', () => {
    let room;
    beforeEach(() => {
        room = w.rooms[w.BATTLE_ROOM];
        w.resetRoom(room);
        room.enemies = [];
        room.obstacles = createObstacles([]);
    });

    it('has the stats it was given', () => {
        const s = createSeekerShooter(5, 5);
        assert.strictEqual(s.speed, 20);
        assert.strictEqual(s.gold, 12);
        assert.strictEqual(s.moves.seeker.range, 25);
        assert.strictEqual(s.moves.seeker.damage, 2);
    });

    it('stays put and hurts a player by 2 per seeker', () => {
        const { player } = w.addPlayer(room, { x: 12, y: 12 });
        const s = createSeekerShooter(3, 3);
        room.enemies.push(s);
        const hp = player.hp;
        w.tick(120, player);
        assert.deepStrictEqual([s.pos.x, s.pos.y], [3, 3]);
        assert.ok(player.hp < hp, 'hit by a seeker');
        assert.strictEqual((hp - player.hp) % 2, 0);
    });
});

describe('seeker room', () => {
    const states = require('../server/db.js').states;
    const doorTo = (room, dest) => room.friends.find((f) => f.type === 'door' && f.destination === dest);

    // found now, before other tests put a seeker shooter into the starter room
    const seeker = states.findIndex((s) => !s.spawner && s.enemies.some((e) => e.moves && e.moves.seeker));

    it('sits after the fireball place, and leads on to the endless room', () => {
        assert.ok(seeker > 0);
        assert.ok(doorTo(states[2], seeker), 'fireball place leads to it');
        const endless = states.findIndex((s) => s.spawner && s.spawner.makers.length > 5);
        assert.ok(doorTo(states[seeker], endless), 'it leads to the endless room');
        assert.ok(doorTo(states[seeker], 2), 'and back');
        assert.ok(doorTo(states[endless], w.BOSS_ROOM), 'which leads to the boss');
        assert.ok(!doorTo(states[2], w.BOSS_ROOM), 'no shortcut');
    });
});
