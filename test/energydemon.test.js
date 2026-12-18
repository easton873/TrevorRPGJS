'use strict';
// The energy demon shoots an energy wave (range 10) at its target, then teleports left or right.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const { createEnergyDemon } = require('../server/enemy.js');
const { createObstacles } = require('../server/obstacles.js');

describe('energy demon', () => {
    let room;
    beforeEach(() => {
        room = w.rooms[w.BATTLE_ROOM];
        w.resetRoom(room);
        room.enemies = [];
        room.obstacles = createObstacles([]);
    });

    it('has an energy wave with range 10', () => {
        const demon = createEnergyDemon(5, 5);
        assert.strictEqual(demon.moves.energystream.range, 10);
    });

    it('is a slow black triangle (speed 3)', () => {
        const demon = createEnergyDemon(5, 5);
        assert.strictEqual(demon.speed, 3);
        assert.strictEqual(demon.color, '#000000');
    });

    it('shoots an energy wave at a target in line, then teleports sideways', () => {
        const { player } = w.addPlayer(room, { x: 10, y: 15 });
        const demon = createEnergyDemon(10, 8);
        room.enemies.push(demon);
        let fired = false;
        for (let i = 0; i < 60 && !fired; i++) {
            w.tick(1, player);
            fired = room.projectiles.some((p) => p.type === 'energystream');
        }
        assert.ok(fired, 'an energy wave was fired');
        assert.notStrictEqual(demon.pos.x, 10, 'the demon teleported off its column');
        assert.strictEqual(demon.pos.y, 8, 'and stayed in its row');
        assert.strictEqual(Math.abs(demon.pos.x - 10), 5, 'it jumped 5 squares, like the teleport spell');
    });
});
