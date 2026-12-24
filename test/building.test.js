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

    it('is a 6x6 block in the town that you cannot walk through, with a doorway in its bottom row', () => {
        const door = doorToBank();
        assert.ok(door, 'the town has a door to the bank (the hand-built map has everything unlocked)');
        const solid = (x, y) => { const o = w.rooms[0].obstacles.lookup[x] && w.rooms[0].obstacles.lookup[x][y]; return !!(o && o.unpassable); };
        const x0 = door.pos.x - 2, y0 = door.pos.y - 5;
        for (let y = y0; y < y0 + 5; y++) for (let x = x0; x < x0 + 6; x++) assert.ok(solid(x, y), `(${x},${y}) is wall`);
        for (const x of [x0, x0 + 1, x0 + 4, x0 + 5]) assert.ok(solid(x, y0 + 5), `(${x},${y0 + 5}) in the bottom row is wall`);
        assert.ok(!solid(door.pos.x, door.pos.y) && !solid(door.pos.x + 1, door.pos.y), 'the doorway is open');
    });

    it('is drawn as the bank picture, one slice of it per square (the doorway is left out)', () => {
        const door = doorToBank();
        const pieces = town.obstacles.content.filter((o) => o.picture && o.picture.name === 'bank');
        const squares = new Set();
        pieces.forEach((o) => {
            assert.deepStrictEqual({ x: o.picture.x, y: o.picture.y, size: o.picture.size }, { x: door.pos.x - 2, y: door.pos.y - 5, size: 6 }, 'slices count from the corner');
            for (let x = o.pos.x; x < o.pos.x + o.dimensions.x; x++) for (let y = o.pos.y; y < o.pos.y + o.dimensions.y; y++) squares.add(x + ',' + y);
        });
        assert.strictEqual(squares.size, 34, 'all but the two doorway squares');
        assert.ok(!squares.has(door.pos.x + ',' + door.pos.y) && !squares.has((door.pos.x + 1) + ',' + door.pos.y));
        assert.ok(pieces.length <= 8, 'merged into a few pieces, not one per square');
    });

    it('is 10 wide and 12 deep, with the banker at the far end', () => {
        assert.strictEqual(bank.width, 10);
        assert.strictEqual(bank.height, 12);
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
        assert.strictEqual(room.height, 12);
    });
});

describe('the hospital', () => {
    const town = w.rooms[0];
    const hospital = w.rooms[18];
    const door = () => town.friends.find((f) => f.type === 'door' && f.destination === 18);
    let engine, client;

    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        engine = w.createEngine();
        client = w.connect(engine, 'hero');
        client.joinTown('#ff0000', 'Hero', 0);
    });

    it('is an 8x8 building drawn from the hospital picture, near the way to the rooms, with its door on the left', () => {
        const d = door();
        assert.strictEqual(d.pos.direction, 4, 'the door faces left');
        assert.deepStrictEqual({ x: d.pos.x, y: d.pos.y }, { x: 29, y: 6 }, 'the door has not moved');
        const pieces = town.obstacles.content.filter((o) => o.picture && o.picture.name === 'hospital');
        const squares = new Set();
        pieces.forEach((o) => {
            assert.deepStrictEqual({ x: o.picture.x, y: o.picture.y, size: o.picture.size }, { x: 29, y: 5, size: 8 }, 'the picture starts at the corner');
            assert.ok(o.unpassable);
            for (let x = o.pos.x; x < o.pos.x + o.dimensions.x; x++) for (let y = o.pos.y; y < o.pos.y + o.dimensions.y; y++) squares.add(x + ',' + y);
        });
        assert.strictEqual(squares.size, 64 - 2, 'every square of it but the two in the doorway');
        assert.ok(!squares.has('29,6') && !squares.has('29,7'));
        const topDoor = town.friends.find((f) => f.type === 'door' && f.pos.y === 0);
        assert.ok(Math.abs(d.pos.x - topDoor.pos.x) <= 6, 'close to the door to the rooms');
    });

    it('is 10x10, you come in on the left and the nurse is on the right', () => {
        assert.strictEqual(hospital.width, 10);
        assert.strictEqual(hospital.height, 10);
        assert.strictEqual(hospital.backgroundImage, 'hospital_floor');
        const nurse = hospital.friends.find((f) => f.type === 'nurse');
        assert.ok(nurse.pos.x >= 7);
        town.players.hero.pos = { x: door().pos.x - 1, y: door().pos.y, direction: 2 };
        engine.tick();
        client.handle('keydown', KEY_TRAVEL);
        const me = hospital.players.hero;
        assert.ok(me, 'inside');
        assert.ok(me.pos.x <= 1, 'on the left side');
        assert.ok(me.pos.y <= 2, 'in the north end');
    });

    it('lands you in front of its door when you leave', () => {
        const d = door();
        town.players.hero.pos = { x: d.pos.x - 1, y: d.pos.y, direction: 2 };
        engine.tick();
        client.handle('keydown', KEY_TRAVEL);
        const exit = hospital.friends.find((f) => f.type === 'door');
        hospital.players.hero.pos = { x: exit.pos.x, y: exit.pos.y, direction: 4 };
        engine.tick();
        client.handle('keydown', KEY_TRAVEL);
        assert.deepStrictEqual({ x: town.players.hero.pos.x, y: town.players.hero.pos.y }, { x: d.pos.x - 1, y: d.pos.y });
    });
});

describe('the town road', () => {
    const town = w.rooms[0];
    const roadAt = (x, y) => { const o = town.obstacles.lookup[x] && town.obstacles.lookup[x][y]; return o; };
    const road = (x, y) => town.obstacles.content.some((o) => o.image === 'cobblestone' &&
        x >= o.pos.x && x < o.pos.x + o.dimensions.x && y >= o.pos.y && y < o.pos.y + o.dimensions.y);

    it('is walkable cobblestone from the way to the rooms down to where you spawn', () => {
        const top = town.friends.find((f) => f.type === 'door' && f.pos.y === 0);
        assert.ok(road(top.pos.x, 1) && road(top.pos.x + 1, 1), 'starts right below the door to the rooms');
        assert.ok(road(w.db.TOWN_SPAWN.x, w.db.TOWN_SPAWN.y) || road(w.db.TOWN_SPAWN.x - 1, w.db.TOWN_SPAWN.y), 'reaches the spawn point');
        assert.ok(!(roadAt(top.pos.x, 5) || {}).unpassable, 'you can walk on it');
    });

    it('has a branch to each NPC who is out in the open (the teacher and the hirer)', () => {
        ['teacher', 'hirer'].forEach((type) => {
            const npc = town.friends.find((f) => f.type === type);
            const next = npc.pos.x < w.db.TOWN_SPAWN.x ? npc.pos.x + 1 : npc.pos.x - 1; // the square beside them, toward the main road
            assert.ok(road(next, npc.pos.y) && road(next, npc.pos.y + 1), `right up to the ${type}`);
            assert.ok(road(24, npc.pos.y) && road(25, npc.pos.y), `the ${type}'s road joins the main road`);
            assert.ok(!(roadAt(npc.pos.x, npc.pos.y) || {}).unpassable);
        });
    });

    it('has a branch to the front of every building door, and never runs under a building', () => {
        town.friends.filter((f) => f.building).forEach((door) => {
            assert.ok(road(door.landing.x, door.landing.y), `the road reaches the front of the door at ${door.pos.x},${door.pos.y}`);
        });
        town.obstacles.content.filter((o) => o.unpassable && o.pos.y > 0).forEach((wall) => {
            for (let x = wall.pos.x; x < wall.pos.x + wall.dimensions.x; x++)
                for (let y = wall.pos.y; y < wall.pos.y + wall.dimensions.y; y++) assert.ok(!road(x, y), `(${x},${y}) is a wall, not road`);
        });
    });
});

describe('the house', () => {
    const town = w.rooms[0];
    const house = w.rooms[19];
    const door = () => town.friends.find((f) => f.type === 'door' && f.destination === 19);
    let engine, client;

    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        engine = w.createEngine();
        client = w.connect(engine, 'hero');
        client.joinTown('#ff0000', 'Hero', 0);
    });

    it('is a 6x6 picture building with its door at the bottom, like the bank, near where the trainer used to stand, with a road to it', () => {
        const d = door();
        assert.strictEqual(d.pos.direction, 3, 'the door faces down');
        const pieces = town.obstacles.content.filter((o) => o.picture && o.picture.name === 'house');
        assert.ok(pieces.length > 0 && pieces.every((o) => o.picture.size === 6 && o.picture.x === d.pos.x - 2 && o.picture.y === d.pos.y - 5));
        assert.ok(Math.abs(d.pos.x - 10) <= 8 && Math.abs(d.pos.y - 20) <= 3, 'close to (10, 20)');
        const road = (x, y) => town.obstacles.content.some((o) => o.image === 'cobblestone' && x >= o.pos.x && x < o.pos.x + o.dimensions.x && y >= o.pos.y && y < o.pos.y + o.dimensions.y);
        assert.ok(road(d.landing.x, d.landing.y));
    });

    it('is 8x8 on a wooden floor with the upgrader at the north end and the trainer at the west end', () => {
        assert.strictEqual(house.width, 8);
        assert.strictEqual(house.height, 8);
        assert.strictEqual(house.backgroundImage, 'wood_floor');
        const upgrader = house.friends.find((f) => f.type === 'upgrader');
        const trainer = house.friends.find((f) => f.type === 'trainer');
        assert.ok(upgrader.pos.y <= 1, 'north');
        assert.ok(trainer.pos.x <= 1, 'west');
        assert.ok(!town.friends.some((f) => f.type === 'trainer' || f.type === 'upgrader'), 'neither is out in the town');
    });

    it('takes you in by the door at the bottom and back out in front of its door', () => {
        const d = door();
        town.players.hero.pos = { x: d.landing.x, y: d.landing.y, direction: 1 };
        engine.tick();
        client.handle('keydown', KEY_TRAVEL);
        const exit = house.friends.find((f) => f.type === 'door');
        assert.strictEqual(exit.pos.y, 7, 'the way out is in the bottom wall');
        assert.deepStrictEqual({ x: house.players.hero.pos.x, y: house.players.hero.pos.y }, { x: exit.pos.x, y: exit.pos.y - 1 });
        house.players.hero.pos = { x: exit.pos.x, y: exit.pos.y, direction: 3 };
        engine.tick();
        client.handle('keydown', KEY_TRAVEL);
        assert.deepStrictEqual({ x: town.players.hero.pos.x, y: town.players.hero.pos.y }, d.landing);
    });
});
