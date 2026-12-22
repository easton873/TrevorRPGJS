'use strict';
// The room between the tutorial and the town: a cut scene of a black hexagon, in a room of the player's own.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const { FRAME_RATE } = require('../server/constants.js');

const sec = (seconds) => seconds * FRAME_RATE;

describe('the intro room', () => {
    let engine, a, b;
    const tutorial = (id) => engine.game.instances['tutorial:' + id];
    const intro = (id) => engine.game.instances['intro:' + id];

    // walks the player out of their tutorial, which lands them in the intro
    function enterIntro(client) {
        w.walkOut(engine, client.id, 'village:' + client.id);
        w.walkOut(engine, client.id, 'tutorial:' + client.id);
    }

    const bubbles = (id) => (JSON.parse(JSON.stringify(w.gamePaint(engine.game, id).states['intro:' + id].scene || { bubbles: [] }))).bubbles;
    const evil = (id) => intro(id).enemies.find((enemy) => enemy.actorId === 'evil');

    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        engine = w.createEngine();
        a = w.connect(engine, 'a');
        b = w.connect(engine, 'b');
        a.handle('joinGame', '#ff0000', 'Alice', 0);
        b.handle('joinGame', '#0000ff', 'Bob', 0);
    });

    it('is where the tutorial door leads: 12 wide, 10 tall, with the dark floor, and the tutorial is thrown away', () => {
        enterIntro(a);
        const room = intro('a');
        assert.ok(room, 'Alice is in an intro room');
        assert.strictEqual(tutorial('a'), undefined);
        assert.strictEqual(engine.game.clientRooms.a, 'intro:a');
        const painted = JSON.parse(JSON.stringify(w.gamePaint(engine.game, 'a'))).states['intro:a'];
        assert.strictEqual(painted.width, 12);
        assert.strictEqual(painted.height, 10);
        assert.strictEqual(painted.backgroundImage, 'stone_floor2');
    });

    it('is one for each player', () => {
        enterIntro(a);
        enterIntro(b);
        assert.notStrictEqual(intro('a'), intro('b'));
        assert.deepStrictEqual(Object.keys(intro('a').players), ['a']);
        assert.deepStrictEqual(Object.keys(intro('b').players), ['b']);
    });

    it('starts its scene as soon as you are in, with the hexagon in the door straight across from you', () => {
        enterIntro(a);
        const door = intro('a').friends.find((friend) => friend.type === 'door');
        const player = intro('a').players.a;
        assert.strictEqual(player.pos.x, door.pos.x, 'straight across');
        assert.ok(player.pos.y > door.pos.y + 4);
        assert.strictEqual(intro('a').scene, null, 'not started until the room runs');
        engine.tick();
        assert.ok(intro('a').scene, 'it has started');
        assert.strictEqual(evil('a').shape, 'hexagon');
        assert.strictEqual(evil('a').color, '#000000');
        assert.ok(Math.abs(evil('a').pos.x - door.pos.x) < 1e-9);
        assert.ok(evil('a').pos.y < 1, 'in the doorway');
    });

    it('plays out: walks 4 blocks down, says hello until you continue, you answer until you continue, it goes back and disappears', () => {
        enterIntro(a);
        const door = intro('a').friends.find((friend) => friend.type === 'door');
        const guy = () => evil('a');
        const frame = () => JSON.parse(JSON.stringify(w.gamePaint(engine.game, 'a').states['intro:a'].scene || { bubbles: [] }));
        const tickUntil = (done, limit = 400) => {
            let n = 0;
            while (!done() && n < limit) { engine.tick(); ++n; }
            assert.ok(done(), 'it happened');
            return n;
        };

        // 4 blocks down, a square at a time, over 3 seconds
        engine.tick();
        const walked = tickUntil(() => guy().pos.y == door.pos.y + 4);
        assert.ok(walked >= sec(3) - 3 && walked <= sec(3), 'took about 3 seconds: ' + walked);
        assert.deepStrictEqual(frame().bubbles, [], 'no speech yet');

        // the evil one speaks, and stays up until someone continues
        engine.tick();
        assert.strictEqual(frame().bubbles[0].text, "Hello I'm evil. Well well well.");
        assert.strictEqual(frame().bubbles[0].y, guy().pos.y);
        a.handle('keydown', 13);
        engine.tick();
        assert.strictEqual(frame().bubbles.length, 1, 'a press before the button is there does nothing');
        assert.strictEqual(frame().canContinue, false);
        tickUntil(() => frame().canContinue);
        for (let i = 0; i < sec(10); ++i) engine.tick();
        assert.strictEqual(frame().bubbles[0].text, "Hello I'm evil. Well well well.", 'still up after ten seconds');
        a.handle('keydown', 13);
        engine.tick();

        // then the player's character
        assert.strictEqual(frame().bubbles[0].text, "We'll have to add real dialogue here soon");
        assert.strictEqual(frame().bubbles[0].y, intro('a').players.a.pos.y);
        a.handle('keydown', 13);
        for (let i = 0; i < sec(0.5); ++i) engine.tick();
        assert.strictEqual(frame().bubbles.length, 1, 'a second press, too soon after the line came up, does nothing');
        tickUntil(() => frame().canContinue);
        a.handle('keydown', 13);

        // and it walks back to the door and is gone
        engine.tick();
        assert.ok(guy(), 'walking back');
        tickUntil(() => intro('a').scene === null);
        assert.strictEqual(guy(), undefined, 'gone');
        assert.strictEqual(intro('a').enemies.length, 0);
    });

    it('can be skipped, and then the door leads to the shared town', () => {
        enterIntro(a);
        engine.tick();
        a.handle('keydown', 27);
        assert.strictEqual(intro('a').scene, null);
        assert.strictEqual(intro('a').enemies.length, 0);
        const door = intro('a').friends.find((friend) => friend.type === 'door');
        intro('a').players.a.pos = { x: door.pos.x, y: door.pos.y + 1, direction: w.UP };
        engine.tick();
        a.handle('keydown', 84);
        assert.ok(w.rooms[0].players.a, 'Alice is in the town');
        assert.deepStrictEqual({ x: w.rooms[0].players.a.pos.x, y: w.rooms[0].players.a.pos.y },
            { x: w.db.TOWN_SPAWN.x, y: w.db.TOWN_SPAWN.y });
        assert.strictEqual(intro('a'), undefined, 'the intro is thrown away');
        assert.strictEqual(engine.game.clientRooms.a, 0);
    });

    it('does not let you walk out while the scene is playing', () => {
        enterIntro(a);
        engine.tick();
        const door = intro('a').friends.find((friend) => friend.type === 'door');
        intro('a').players.a.pos = { x: door.pos.x, y: door.pos.y + 1, direction: w.UP };
        engine.tick();
        a.handle('keydown', 84);
        assert.ok(intro('a'), 'still there');
    });
});
