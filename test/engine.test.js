'use strict';
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');

describe('engine', () => {
    let engine;
    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        engine = w.createEngine();
    });

    it('sends nothing until someone has joined', () => {
        const a = w.connect(engine, 'a');
        engine.tick();
        assert.strictEqual(a.messages.length, 0);
    });

    it('answers a join with init: the joiner\'s own id and their own village', () => {
        const a = w.connect(engine, 'a');
        a.handle('joinGame', '#ff0000', 'Alice', 0);
        const init = a.last('init');
        assert.ok(init, 'init was sent');
        assert.strictEqual(init.args[1], 'a');
        assert.deepStrictEqual(init.args[0].clientRooms, { a: 'village:a' });
        assert.deepStrictEqual(Object.keys(init.args[0].states['village:a'].players), ['a']);
        assert.strictEqual(init.args[0].states[0], undefined, 'the town is not where they start');
    });

    it('sends every joined client a game frame', () => {
        const a = w.connect(engine, 'a');
        const b = w.connect(engine, 'b');
        const lurker = w.connect(engine, 'lurker'); // connected but never joined
        a.joinTown('#ff0000', 'Alice', 0);
        b.joinTown('#0000ff', 'Bob', 1);
        const beforeA = a.all('gameState').length;
        const beforeB = b.all('gameState').length;
        for (let i = 0; i < 5; i++) engine.tick();

        assert.strictEqual(a.all('gameState').length - beforeA, 5);
        assert.strictEqual(b.all('gameState').length - beforeB, 5);
        assert.strictEqual(lurker.all('gameState').length, 0);
        const frameA = a.last('gameState').args[0];
        assert.strictEqual(typeof frameA, 'string', 'frames are JSON text');
        assert.deepStrictEqual(Object.keys(JSON.parse(frameA).states[0].players).sort(), ['a', 'b']);
    });

    it('only tells a client about the room they are in', () => {
        const a = w.connect(engine, 'a');
        const b = w.connect(engine, 'b');
        a.joinTown('#ff0000', 'Alice', 0);
        b.joinTown('#0000ff', 'Bob', 1);
        w.rooms[0].players.b.hp = 0;
        b.handle('death', 1);             // b respawns in the battle room
        engine.tick();

        const frameA = JSON.parse(a.last('gameState').args[0]);
        const frameB = JSON.parse(b.last('gameState').args[0]);
        assert.deepStrictEqual(Object.keys(frameA.clientRooms), ['a']);
        assert.deepStrictEqual(Object.keys(frameB.clientRooms), ['b']);
        assert.deepStrictEqual(Object.keys(frameA.states[0].players), ['a']);
        assert.ok(!frameA.states[1], 'a is not sent the battle room');
        assert.deepStrictEqual(Object.keys(frameB.states[1].players), ['b']);
        assert.ok(!frameB.states[0], 'b is not sent the town');
        assert.deepStrictEqual(Object.keys(b.last('changeRoom').args[0].clientRooms), ['b']);
    });

    it('moves a player on keydown and switches moves on a number key', () => {
        const a = w.connect(engine, 'a');
        a.joinTown('#ff0000', 'Alice', 0);
        const x0 = w.rooms[0].players.a.pos.x;
        a.handle('keydown', 39, true); // shift: facing down, this only turns
        assert.strictEqual(w.rooms[0].players.a.pos.x, x0);
        assert.strictEqual(w.rooms[0].players.a.pos.direction, w.RIGHT);
        a.handle('keydown', 39);
        a.handle('keydown', 39);
        assert.strictEqual(w.rooms[0].players.a.pos.x, x0 + 2);
        a.handle('keydown', 37); // without shift, turning back moves straight away
        assert.strictEqual(w.rooms[0].players.a.pos.x, x0 + 1);
        assert.strictEqual(w.rooms[0].players.a.pos.direction, w.LEFT);
        a.handle('keydown', 49);
        assert.ok(a.last('changeMove'));
    });

    it('survives garbage events', () => {
        const a = w.connect(engine, 'a');
        a.joinTown('#ff0000', 'Alice', 0);
        assert.doesNotThrow(() => {
            a.handle('nope', 1);
            a.handle('__proto__', 1);
            a.handle('constructor');
            a.handle('upgrade', undefined);
            a.handle('keydown', {});
        });
    });

    it('removes a player who disconnects and stops sending to them', () => {
        const a = w.connect(engine, 'a');
        const b = w.connect(engine, 'b');
        a.joinTown('#ff0000', 'Alice', 0);
        b.joinTown('#0000ff', 'Bob', 0);
        engine.tick();
        b.connection.disconnect();
        const before = b.messages.length;
        engine.tick();
        assert.strictEqual(b.messages.length, before);
        assert.deepStrictEqual(Object.keys(JSON.parse(a.last('gameState').args[0]).states[0].players), ['a']);
    });
});
