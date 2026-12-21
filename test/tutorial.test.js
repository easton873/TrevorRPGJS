'use strict';
// Everyone starts in a tutorial of their own, and walks out of it into the shared town.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');

const KEY_TRAVEL = 84;

describe('the private tutorial', () => {
    let engine, a, b;
    const instance = (id) => engine.game.instances['tutorial:' + id];

    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        engine = w.createEngine();
        a = w.connect(engine, 'a');
        b = w.connect(engine, 'b');
        a.handle('joinGame', '#ff0000', 'Alice', 0);
        b.handle('joinGame', '#0000ff', 'Bob', 0);
    });

    it('gives every player a room of their own, with their own enemies', () => {
        assert.notStrictEqual(instance('a'), instance('b'));
        assert.deepStrictEqual(Object.keys(instance('a').players), ['a']);
        assert.deepStrictEqual(Object.keys(instance('b').players), ['b']);
        instance('a').enemies.forEach((enemy) => { enemy.hp = 0; });
        assert.ok(instance('b').enemies.every((enemy) => enemy.hp > 0), "Bob's enemies are untouched");
    });

    it('starts the player at the bottom of the room, and nobody is in the town yet', () => {
        assert.deepStrictEqual({ x: instance('a').players.a.pos.x, y: instance('a').players.a.pos.y }, { x: 10, y: 17 });
        assert.strictEqual(Object.keys(w.rooms[0].players).length, 0);
    });

    it('keeps the way out shut until both enemies are dead', () => {
        const room = instance('a');
        const exit = room.friends.find((f) => f.type === 'door');
        room.players.a.pos = { x: exit.pos.x, y: exit.pos.y, direction: 1 };
        engine.tick();
        a.handle('keydown', KEY_TRAVEL);
        assert.ok(instance('a'), 'still in the tutorial');
        assert.ok(!a.last('changeRoom'));
    });

    it('walks out into the town at its spawn point, and the tutorial is thrown away', () => {
        a.joinTown('#ff0000', 'Alice', 0); // (a second join is ignored; this just walks them out)
        assert.ok(w.rooms[0].players.a, 'Alice is in the town');
        assert.deepStrictEqual({ x: w.rooms[0].players.a.pos.x, y: w.rooms[0].players.a.pos.y },
            { x: w.db.TOWN_SPAWN.x, y: w.db.TOWN_SPAWN.y });
        assert.strictEqual(instance('a'), undefined);
        assert.ok(instance('b'), "Bob's tutorial is still there");
        assert.deepStrictEqual(a.last('changeRoom').args[0].clientRooms, { a: 0 });
    });

    it('is only sent to the player who is in it', () => {
        engine.tick();
        const frameA = JSON.parse(a.last('gameState').args[0]);
        assert.deepStrictEqual(Object.keys(frameA.states), ['tutorial:a']);
    });

    it('puts a player who dies back at the start of their tutorial', () => {
        const player = instance('a').players.a;
        player.pos.x = 2; player.pos.y = 2;
        player.hp = 0;
        a.handle('death', 0);
        assert.ok(instance('a').players.a, 'still in the tutorial');
        assert.ok(player.hp > 0);
        assert.deepStrictEqual({ x: player.pos.x, y: player.pos.y }, { x: 10, y: 17 });
    });

    it('is thrown away when the player leaves the game', () => {
        a.connection.disconnect();
        assert.strictEqual(instance('a'), undefined);
        assert.ok(instance('b'));
    });
});
