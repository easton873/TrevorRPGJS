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
        const room = tutorial(client.id);
        room.killCount = 2;
        const exit = room.friends.find((friend) => friend.type === 'door');
        room.players[client.id].pos = { x: exit.pos.x, y: exit.pos.y, direction: w.UP };
        engine.tick();
        client.handle('keydown', 84);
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

    it('plays out: walks 4 blocks down, says hello for 4 seconds, you answer for 3, it goes back and disappears', () => {
        enterIntro(a);
        const door = intro('a').friends.find((friend) => friend.type === 'door');
        const guy = () => evil('a');
        const speakers = () => bubbles('a');
        engine.tick();
        // 3 seconds to walk down 4 blocks
        for (let i = 1; i < sec(3) - 1; ++i) engine.tick();
        assert.ok(guy().pos.y > door.pos.y && guy().pos.y < door.pos.y + 4, 'still on its way');
        assert.deepStrictEqual(speakers(), []);
        engine.tick();
        assert.strictEqual(guy().pos.y, door.pos.y + 4);

        // the evil one speaks, for 4 seconds
        let shown = 0;
        for (let i = 0; i < sec(4); ++i) {
            engine.tick();
            const now = speakers();
            if (now.length) {
                ++shown;
                assert.strictEqual(now[0].text, "Hello I'm evil. Well well well.");
                assert.strictEqual(now[0].y, guy().pos.y);
            }
        }
        assert.strictEqual(shown, sec(4));

        // then the player's character, for 3
        shown = 0;
        for (let i = 0; i < sec(3); ++i) {
            engine.tick();
            const now = speakers();
            if (now.length) {
                ++shown;
                assert.strictEqual(now[0].text, "We'll have to add real dialogue here soon");
                assert.strictEqual(now[0].y, intro('a').players.a.pos.y);
            }
        }
        assert.strictEqual(shown, sec(3));

        // and it walks back to the door and is gone
        for (let i = 0; i < sec(3) - 1; ++i) engine.tick();
        assert.ok(guy(), 'still walking');
        engine.tick();
        assert.ok(intro('a').scene, 'the last frame of the scene');
        engine.tick();
        assert.strictEqual(guy(), undefined, 'gone');
        assert.strictEqual(intro('a').enemies.length, 0);
        assert.strictEqual(intro('a').scene, null, 'the scene is over');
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
