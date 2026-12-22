'use strict';
// Data that never changes during play is served once on request, not inside every frame.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');

describe('static data routes', () => {
    let engine;
    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        engine = w.createEngine();
    });

    it('serves the teacher\'s catalog on request', () => {
        const c = w.connect(engine, 'a');
        c.handle('static', 'teacherMoves');
        const [name, data] = c.last('staticData').args;
        assert.strictEqual(name, 'teacherMoves');
        assert.ok(Object.keys(data).length >= 20, 'a full catalog');
        for (const move of Object.values(data)) {
            assert.strictEqual(typeof move.name, 'string');
            assert.strictEqual(typeof move.price, 'number');
        }
    });

    it('answers null for unknown or hostile route names', () => {
        const c = w.connect(engine, 'a');
        for (const bad of ['nope', '__proto__', 'constructor', 'toString', '']) {
            c.handle('static', bad);
            assert.strictEqual(c.last('staticData').args[1], null, bad);
        }
        const before = c.all('staticData').length;
        c.handle('static', {});
        c.handle('static', 42);
        assert.strictEqual(c.all('staticData').length, before, 'non-string names get no answer');
    });
});

describe('game frames stay small', () => {
    let engine;
    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        engine = w.createEngine();
    });

    function joinThree() {
        const clients = [0, 1, 3].map((cls, i) => {
            const c = w.connect(engine, 'c' + i);
            c.joinTown('#ff0000', 'P' + i, cls);
            return c;
        });
        for (let i = 0; i < 10; i++) engine.tick();
        return clients;
    }

    it('does not repeat the teacher\'s catalog in the frame', () => {
        const [c] = joinThree();
        const town = JSON.parse(c.last('gameState').args[0]).states[0];
        assert.strictEqual('moves' in town.friends.find((f) => f.type === 'teacher'), false);
    });

    it('sends only what the HUD shows for each player\'s moves', () => {
        const [c] = joinThree();
        const town = JSON.parse(c.last('gameState').args[0]).states[0];
        const move = Object.values(town.players.c0.moves)[0];
        assert.deepStrictEqual(Object.keys(move).sort(), ['last', 'level', 'name', 'nextLevel', 'skillPoints', 'xp']);
    });

    it('keeps a 3-player town frame small (was ~19 KB)', () => {
        const [c] = joinThree();
        assert.ok(c.last('gameState').args[0].length < 5000, 'frame was ' + c.last('gameState').args[0].length + ' bytes');
    });

    it('gives NPC screens the full moves, but an NPC without its catalog', () => {
        const [c] = joinThree();
        const player = w.rooms[0].players.c0;
        player.pos = { x: 37, y: 16, direction: 2 }; // next to the teacher
        engine.tick();
        c.handle('keydown', 72); // 'h'
        const sent = c.last('npcTransaction').args[0];
        assert.strictEqual(sent.npc.type, 'teacher');
        assert.strictEqual('moves' in sent.npc, false, 'no catalog inside the npc');
        assert.ok(sent.moves.magicbolt.upgrades, 'the player\'s own moves keep their upgrade data');
    });
});

describe('spell prerequisites', () => {
    it('only name spells that are in the catalog (and never themselves)', () => {
        const catalog = require('./helpers/world.js').createAll();
        for (const move of Object.values(catalog)) {
            if (!move.prerequisite) continue;
            assert.ok(move.prerequisite in catalog, move.name + ' needs ' + move.prerequisite);
            assert.notStrictEqual(move.prerequisite, move.name);
        }
    });
});

describe('spell class tags', () => {
    it('tags every catalog spell, with misc (no tags) only where intended', () => {
        const engine = w.createEngine();
        const c = w.connect(engine, 'a');
        c.handle('static', 'teacherMoves');
        const catalog = c.last('staticData').args[1];
        for (const move of Object.values(catalog)) {
            assert.ok(Array.isArray(move.classes), move.name);
        }
        assert.deepStrictEqual(Object.values(catalog).filter((m) => m.classes.length === 0).map((m) => m.name),
            ['chaosbolt', 'energystream', 'teleport forward', 'teleport right', 'teleport left', 'teleport back', 'siphon health', 'armageddon']);
        assert.strictEqual(catalog.fireball.price, 130);
        assert.strictEqual(catalog.chaosbolt.price, 15, 'misc spells keep their original price');
        assert.deepStrictEqual(catalog['summon skeleton'].classes, [4]);
    });
});

describe('the teacher\'s catalog before the teacher moves in', () => {
    it('is the full catalog even when no teacher is in the safe place', () => {
        const { teacherCatalog } = require('../server/static-data.js');
        const game = { states: w.rooms.map((room) => Object.assign({}, room, { friends: [] })) };
        assert.ok(Object.keys(teacherCatalog(game)).length >= 20);
    });
});
