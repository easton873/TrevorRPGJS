'use strict';
// The castle door of the starting village leads to a tutorial of the player's own; walking out of that leads on to the intro (intro.test.js).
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
        w.walkOut(engine, 'a', 'village:a');
        w.walkOut(engine, 'b', 'village:b');
    });

    it('gives every player a room of their own, with their own enemies', () => {
        assert.notStrictEqual(instance('a'), instance('b'));
        assert.deepStrictEqual(Object.keys(instance('a').players), ['a']);
        assert.deepStrictEqual(Object.keys(instance('b').players), ['b']);
        instance('a').enemies.forEach((enemy) => { enemy.hp = 0; });
        assert.ok(instance('b').enemies.every((enemy) => enemy.hp > 0), "Bob's enemies are untouched");
    });

    it('starts the player at the bottom of the room, dead center, and nobody is in the town yet', () => {
        assert.deepStrictEqual({ x: instance('a').players.a.pos.x, y: instance('a').players.a.pos.y }, { x: 5, y: 10 });
        assert.strictEqual(Object.keys(w.rooms[0].players).length, 0);
    });

    // the scene begins as soon as you are in; skip it, so the room runs
    const skipScene = () => { engine.tick(); a.handle('keydown', 27); };

    it('keeps the way out shut until all nine enemies are dead', () => {
        const room = instance('a');
        skipScene();
        const changes = a.all('changeRoom').length;
        const exit = room.friends.find((f) => f.type === 'door');
        room.players.a.pos = { x: exit.pos.x, y: exit.pos.y, direction: 1 };
        room.killCount = 8;
        engine.tick();
        a.handle('keydown', KEY_TRAVEL);
        assert.ok(instance('a'), 'still in the tutorial with eight dead');
        assert.strictEqual(a.all('changeRoom').length, changes);
        room.killCount = 9;
        engine.tick();
        a.handle('keydown', KEY_TRAVEL);
        assert.strictEqual(instance('a'), undefined, 'out with all nine');
        assert.ok(engine.game.instances['intro:a']);
    });

    it('opens with one line from the dummy nearest you: "Get the intruder! For the Dark Wizard!"', () => {
        const room = instance('a');
        const player = room.players.a;
        engine.tick();
        assert.ok(room.scene, 'the scene begins as you come in');
        const frame = JSON.parse(JSON.stringify(w.gamePaint(engine.game, 'a'))).states['tutorial:a'].scene;
        assert.strictEqual(frame.bubbles.length, 1);
        assert.strictEqual(frame.bubbles[0].text, 'Get the intruder! For the Dark Wizard!');
        // it is over one of the dummies, and no other dummy is nearer to you
        const dummies = room.enemies.filter((e) => e.color === '#FFFFFF');
        const distance = (e) => Math.hypot(e.pos.x - player.pos.x, e.pos.y - player.pos.y);
        const speaker = dummies.find((e) => e.pos.x === frame.bubbles[0].x && e.pos.y === frame.bubbles[0].y);
        assert.ok(speaker, 'a dummy is speaking');
        assert.ok(dummies.every((e) => distance(speaker) <= distance(e)), 'the nearest one');
        // and that is all: one line, then Continue and the room is yours
        for (let i = 0; i < 10; ++i) engine.tick();
        a.handle('keydown', 13);
        engine.tick();
        assert.strictEqual(room.scene, null);
    });

    it('does nothing to the enemies until the scene is over', () => {
        const room = instance('a');
        const walker = room.enemies.find((e) => e.color === '#FFFF00');
        const before = { x: walker.pos.x, y: walker.pos.y };
        for (let i = 0; i < 30; ++i) engine.tick();
        assert.deepStrictEqual({ x: walker.pos.x, y: walker.pos.y }, before, 'frozen while the dummy talks');
    });

    it('walks out into the intro, and the tutorial is thrown away; the intro leads to the town at its spawn point', () => {
        w.walkOut(engine, 'a', 'tutorial:a');
        assert.ok(engine.game.instances['intro:a'], 'Alice is in the intro');
        assert.strictEqual(instance('a'), undefined);
        w.walkOut(engine, 'a', 'intro:a');
        assert.ok(w.rooms[0].players.a, 'Alice is in the town');
        assert.deepStrictEqual({ x: w.rooms[0].players.a.pos.x, y: w.rooms[0].players.a.pos.y },
            { x: w.db.TOWN_SPAWN.x, y: w.db.TOWN_SPAWN.y });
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
        assert.deepStrictEqual({ x: player.pos.x, y: player.pos.y }, { x: 5, y: 10 });
    });

    it('is thrown away when the player leaves the game', () => {
        a.connection.disconnect();
        assert.strictEqual(instance('a'), undefined);
        assert.ok(instance('b'));
    });
});
