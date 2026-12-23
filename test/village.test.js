'use strict';
// Where the game starts: a village of the player's own, with the doors off, until they go through the castle door.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const { FRAME_RATE } = require('../server/constants.js');

const sec = (seconds) => seconds * FRAME_RATE;
const STORY = [
    "This used to be a thriving town, now it's desolate.",
    "It all started when a dark wizard took over this castle, and began a reign of darkness.",
    "Few have dared to enter...",
];

describe('the starting village', () => {
    let engine, a, b;
    const village = (id) => engine.game.instances['village:' + id];

    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        engine = w.createEngine();
        a = w.connect(engine, 'a');
        b = w.connect(engine, 'b');
        a.handle('joinGame', '#ff0000', 'Alice', 0);
        b.handle('joinGame', '#0000ff', 'Bob', 0);
    });

    const castleDoor = (id) => village(id).friends.find((friend) => friend.type === 'door' && friend.exit);
    const move = (id, x, y) => { village(id).players[id].pos = { x, y, direction: w.UP }; };

    it('is where you start: a village of your own, the size of the town, at its spawn point', () => {
        assert.ok(village('a') && village('b'));
        assert.notStrictEqual(village('a'), village('b'));
        const player = village('a').players.a;
        assert.deepStrictEqual({ x: player.pos.x, y: player.pos.y }, { x: w.db.TOWN_SPAWN.x, y: w.db.TOWN_SPAWN.y });
        const painted = JSON.parse(JSON.stringify(w.gamePaint(engine.game, 'a'))).states['village:a'];
        assert.strictEqual(painted.width, 50);
        assert.strictEqual(painted.height, 40);
        assert.strictEqual(Object.keys(w.rooms[0].players).length, 0, 'nobody is in the real town');
    });

    it('has no NPCs yet, and every building door does nothing', () => {
        const friends = village('a').friends;
        assert.ok(friends.every((friend) => friend.type === 'door' || friend.type === 'villager'), 'no trainer, nurse, banker...');
        const buildingDoors = friends.filter((friend) => friend.building);
        assert.strictEqual(buildingDoors.length, 3);
        buildingDoors.forEach((door) => {
            move('a', door.landing.x, door.landing.y);
            engine.tick();
            assert.strictEqual(village('a').players.a.door, null, 'no prompt at a door that is off');
            a.handle('keydown', 84);
            assert.ok(village('a'), 'and travelling does nothing');
        });
    });

    it('tells the story when you walk up the road to where the wall and the door are in view, and holds it, one line at a time, until you continue', () => {
        const door = castleDoor('a');
        const x = door.pos.x;
        move('a', x, 20);
        engine.tick(); engine.tick();
        assert.strictEqual(village('a').scene, null, 'down the road, nothing yet');
        move('a', x, 9);
        engine.tick();
        assert.ok(village('a').scene, 'the scene has started');
        const painted = () => JSON.parse(JSON.stringify(w.gamePaint(engine.game, 'a'))).states['village:a'].scene;
        assert.strictEqual(painted().bubbles[0].text, STORY[0]);
        assert.strictEqual(painted().canContinue, false, 'the button comes after a second');
        for (let i = 0; i < sec(1); ++i) engine.tick();
        assert.strictEqual(painted().canContinue, true);
        for (let i = 0; i < sec(30); ++i) engine.tick();
        assert.strictEqual(painted().bubbles[0].text, STORY[0], 'it holds for as long as it takes to read');
        a.handle('keydown', 13);
        engine.tick();
        assert.strictEqual(painted().bubbles[0].text, STORY[1], 'the second line comes up');
        assert.strictEqual(painted().canContinue, false, 'with its own button a second later');
        for (let i = 0; i < sec(1); ++i) engine.tick();
        a.handle('keydown', 13);
        engine.tick();
        assert.strictEqual(painted().bubbles[0].text, STORY[2], 'then the third');
        for (let i = 0; i < sec(1); ++i) engine.tick();
        a.handle('keydown', 13);
        engine.tick();
        assert.strictEqual(village('a').scene, null, 'and carries on when the player does');
    });

    it('is a plain white square of a villager standing by the road', () => {
        const villager = village('a').friends.find((friend) => friend.type === 'villager');
        assert.ok(villager);
        assert.strictEqual(villager.actorId, 'villager');
        const painted = JSON.parse(JSON.stringify(w.gamePaint(engine.game, 'a'))).states['village:a'];
        assert.ok(painted.friends.some((friend) => friend.type === 'villager'));
    });

    it('plays once for you, and not for anyone else, who has their own village', () => {
        const x = castleDoor('a').pos.x;
        move('a', x, 9);
        engine.tick();
        assert.ok(village('a').scene);
        assert.strictEqual(village('b').scene, null);
        a.handle('keydown', 27);
        move('a', x, 5);
        engine.tick();
        assert.strictEqual(village('a').scene, null, 'it does not start again');
    });

    it('the castle door leads to the tutorial: the way in is on the road at the top, and the village is thrown away', () => {
        const door = castleDoor('a');
        assert.strictEqual(door.pos.y, 0);
        assert.strictEqual(door.pos.x, 24);
        move('a', door.pos.x, 1);
        engine.tick();
        a.handle('keydown', 27); // (the scene is playing: skip it)
        engine.tick();
        a.handle('keydown', 84);
        assert.ok(engine.game.instances['tutorial:a'], 'in the tutorial');
        assert.strictEqual(village('a'), undefined);
        const player = engine.game.instances['tutorial:a'].players.a;
        assert.deepStrictEqual({ x: player.pos.x, y: player.pos.y }, { x: 5, y: 10 });
    });
});

describe('the cracks in the starter village', () => {
    it('are pictures over squares of building wall (never a doorway), painted with the room', () => {
        const engine = w.createEngine();
        const a = w.connect(engine, 'a');
        a.handle('joinGame', '#ff0000', 'Alice', 0);
        const village = engine.game.instances['village:a'];
        assert.strictEqual(village.decorations.length, 20);
        assert.strictEqual(new Set(village.decorations.map((crack) => crack.x + ',' + crack.y)).size, 20, 'no two on one square');
        assert.strictEqual(village.backgroundImage, 'dead_grass');
        const wallAt = (x, y) => village.obstacles.content.some((o) => o.picture &&
            x >= o.pos.x && x < o.pos.x + o.dimensions.x && y >= o.pos.y && y < o.pos.y + o.dimensions.y);
        village.decorations.forEach((crack) => {
            assert.match(crack.image, /^crack_[123]$/);
            assert.ok(wallAt(crack.x, crack.y), 'a crack at ' + crack.x + ',' + crack.y + ' is on a wall');
        });
        const painted = JSON.parse(JSON.stringify(w.gamePaint(engine.game, 'a'))).states['village:a'];
        assert.strictEqual(painted.decorations.length, village.decorations.length);
        assert.strictEqual(w.rooms[0].decorations, undefined, 'the real town has none');
    });
});

describe('the fountain', () => {
    const { createObstacles } = require('../server/obstacles.js');
    const cells = (obstacle) => {
        const out = [];
        for (let x = 0; x < obstacle.dimensions.x; ++x) for (let y = 0; y < obstacle.dimensions.y; ++y) out.push((obstacle.pos.x + x) + ',' + (obstacle.pos.y + y));
        return out;
    };
    const of = (room, image) => room.obstacles.content.filter((o) => o.image === image);

    it('is a 4x4 pool in a ring of stone tile, just south of the teacher and the path to him, and dried out in the village', () => {
        const town = w.rooms[0];
        const water = of(town, 'water_flowing');
        assert.strictEqual(water.length, 1);
        assert.deepStrictEqual([water[0].dimensions.x, water[0].dimensions.y], [4, 4]);
        const ring = of(town, 'stone_tile');
        assert.strictEqual(ring.flatMap(cells).length, 20, 'the 6x6 ring is 20 squares');
        // its top row touches the path to the teacher: the path is two deep and the ring starts right below it, under the teacher
        const teacher = w.db.TOWN_NPCS.find((npc) => npc.type === 'teacher');
        const path = town.obstacles.content.find((o) => o.image === 'cobblestone' && o.pos.y === teacher.pos.y && o.dimensions.y === 2);
        const top = Math.min(...ring.map((o) => o.pos.y));
        assert.strictEqual(top, path.pos.y + path.dimensions.y, 'right below the path');
        assert.ok(ring.some((o) => o.pos.y === top && o.pos.x <= teacher.pos.x && teacher.pos.x < o.pos.x + o.dimensions.x), 'under the teacher');
        assert.ok(ring.filter((o) => o.pos.y === top).every((o) => o.pos.x >= path.pos.x && o.pos.x + o.dimensions.x <= path.pos.x + path.dimensions.x), 'and under the path');
        // nothing else is on top of it: no road, wall or person
        const fountain = new Set(ring.concat(water).flatMap(cells));
        town.obstacles.content.filter((o) => !ring.includes(o) && !water.includes(o)).flatMap(cells)
            .forEach((cell) => assert.ok(!fountain.has(cell), 'something else is on ' + cell));
        [...town.friends, ...w.db.TOWN_NPCS].forEach((who) => who.pos && assert.ok(!fountain.has(who.pos.x + ',' + who.pos.y), who.type + ' stands in the fountain'));
        // the starter village's has no water: the stone floor shows instead
        const village = w.db.createStartingVillage();
        assert.strictEqual(of(village, 'water_flowing').length, 0);
        assert.strictEqual(of(village, 'stone_floor').length, 1);
        assert.strictEqual(of(village, 'stone_tile').flatMap(cells).length, 20);
    });
});

describe('the castle going on past the map', () => {
    it('is told to the client for the town and the village, and for no other room', () => {
        const engine = w.createEngine();
        const a = w.connect(engine, 'a');
        a.handle('joinGame', '#ff0000', 'Alice', 0);
        const painted = (id) => JSON.parse(JSON.stringify(w.gamePaint(engine.game, 'a'))).states[id];
        assert.strictEqual(painted('village:a').beyondNorth, 'stone');
        assert.strictEqual(w.rooms[0].beyondNorth, 'stone', 'the real town too');
        assert.ok(w.rooms.slice(1).every((room) => room.beyondNorth === undefined));
    });
});
