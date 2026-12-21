'use strict';
// A building in the town: a solid block with a doorway, and a room of its own inside.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');

const KEY_TRAVEL = 84, KEY_LEFT = 37, KEY_RIGHT = 39;
const BANK = 17;

describe('the bank', () => {
    const town = w.rooms[0];
    const bank = w.rooms[BANK];
    const doorToBank = () => town.friends.find((f) => f.type === 'door' && f.destination === BANK);
    let engine, client, hero;

    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        engine = w.createEngine();
        client = w.connect(engine, 'hero');
        client.joinTown('#ff0000', 'Hero', 0);
        hero = () => town.players.hero || bank.players.hero;
    });

    it('is a 4x4 block in the town that you cannot walk through, with a doorway in its bottom row', () => {
        const door = doorToBank();
        assert.ok(door, 'the town has a door to the bank (the hand-built map has everything unlocked)');
        const solid = (x, y) => { const o = w.rooms[0].obstacles.lookup[x] && w.rooms[0].obstacles.lookup[x][y]; return !!(o && o.unpassable); };
        const x0 = door.pos.x - 1, y0 = door.pos.y - 3;
        for (let y = y0; y < y0 + 3; y++) for (let x = x0; x < x0 + 4; x++) assert.ok(solid(x, y), `(${x},${y}) is wall`);
        assert.ok(solid(x0, y0 + 3) && solid(x0 + 3, y0 + 3), 'the corners of the bottom row are wall');
        assert.ok(!solid(door.pos.x, door.pos.y) && !solid(door.pos.x + 1, door.pos.y), 'the doorway is open');
    });

    it('is 10 wide and 20 deep, with the banker at the far end', () => {
        assert.strictEqual(bank.width, 10);
        assert.strictEqual(bank.height, 20);
        assert.strictEqual(bank.type, 0, 'a safe place');
        const banker = bank.friends.find((f) => f.type === 'banker');
        assert.ok(banker && banker.pos.y <= 3);
        assert.ok(!town.friends.some((f) => f.type === 'banker'), 'the banker is not out in the town');
    });

    it('takes you in at the bank door and back out in front of the town door', () => {
        const door = doorToBank();
        town.players.hero.pos = { x: door.pos.x, y: door.pos.y + 1, direction: 1 };
        engine.tick();
        client.handle('keydown', KEY_TRAVEL);
        assert.ok(bank.players.hero, 'inside the bank');
        assert.strictEqual(town.players.hero, undefined);
        const exit = bank.friends.find((f) => f.type === 'door');
        assert.deepStrictEqual({ x: hero().pos.x, y: hero().pos.y }, { x: exit.pos.x, y: exit.pos.y - 1 }, 'at the bottom, by the way out');

        hero().pos.y = exit.pos.y; // step onto the door
        engine.tick();
        client.handle('keydown', KEY_TRAVEL);
        assert.ok(town.players.hero, 'back in town');
        assert.deepStrictEqual({ x: hero().pos.x, y: hero().pos.y }, { x: door.pos.x, y: door.pos.y + 1 }, 'just outside the door');
    });

    it('is bounded by its own walls, not the town\'s size', () => {
        const door = doorToBank();
        town.players.hero.pos = { x: door.pos.x, y: door.pos.y + 1, direction: 1 };
        engine.tick();
        client.handle('keydown', KEY_TRAVEL);
        for (let i = 0; i < 30; i++) client.handle('keydown', KEY_RIGHT);
        assert.strictEqual(hero().pos.x, 9, 'stops at the right wall');
        for (let i = 0; i < 30; i++) client.handle('keydown', KEY_LEFT);
        assert.strictEqual(hero().pos.x, 0);
    });

    it('is sent to clients with its width and height', () => {
        const door = doorToBank();
        town.players.hero.pos = { x: door.pos.x, y: door.pos.y + 1, direction: 1 };
        engine.tick();
        client.handle('keydown', KEY_TRAVEL);
        engine.tick();
        const room = JSON.parse(client.last('gameState').args[0]).states[BANK];
        assert.strictEqual(room.width, 10);
        assert.strictEqual(room.height, 20);
    });
});
