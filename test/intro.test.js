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

    it('is where the tutorial door leads: 9 wide, 20 long, with the dark floor, and the tutorial is thrown away', () => {
        enterIntro(a);
        const room = intro('a');
        assert.ok(room, 'Alice is in an intro room');
        assert.strictEqual(tutorial('a'), undefined);
        assert.strictEqual(engine.game.clientRooms.a, 'intro:a');
        const painted = JSON.parse(JSON.stringify(w.gamePaint(engine.game, 'a'))).states['intro:a'];
        assert.strictEqual(painted.width, 9);
        assert.strictEqual(painted.height, 20);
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
        assert.strictEqual(evil('a').picture, 'dark_wizard');
        assert.strictEqual(evil('a').color, '#000000');
        assert.ok(Math.abs(evil('a').pos.x - door.pos.x) < 1e-9);
        assert.ok(evil('a').pos.y < 1, 'in the doorway');
    });

    it('plays out: the camera pans to the door, the hexagon walks down with the camera on it, and the talking, the shot and the vanishing', () => {
        enterIntro(a);
        const door = intro('a').friends.find((friend) => friend.type === 'door');
        const player = intro('a').players.a;
        const guy = () => evil('a');
        const room = () => w.gamePaint(engine.game, 'a').states['intro:a'];
        const frame = () => JSON.parse(JSON.stringify(room().scene || { bubbles: [] }));
        const tickUntil = (done, limit = 400) => {
            let n = 0;
            while (!done() && n < limit) { engine.tick(); ++n; }
            assert.ok(done(), 'it happened');
            return n;
        };
        const continueWhenShown = () => { tickUntil(() => frame().canContinue); a.handle('keydown', 13); engine.tick(); };
        assert.strictEqual(player.pos.x, door.pos.x, 'you and the door are dead center');

        // it begins with the camera on you, and pans up the room to the door in whole squares
        engine.tick();
        assert.strictEqual(frame().camera.x, player.pos.x);
        assert.strictEqual(frame().camera.y, player.pos.y - 1, 'it has left you, a square up');
        let last = frame().camera.y;
        const panning = tickUntil(() => {
            const y = frame().camera.y;
            if (y !== last) { // (tickUntil also looks before it ticks and after it is done; a stall would show in the frame count)
                assert.strictEqual(last - y, 1, 'exactly one square up the room every frame');
                last = y;
            }
            return y == door.pos.y;
        });
        assert.strictEqual(panning, 17, 'the 18 squares take 18 frames (this is the 17 after the first)');
        assert.ok(guy().pos.y < 1, 'the hexagon is at the door');

        // it walks down the middle and the camera stays on it, until the two of you are in one shot
        let frames = 0;
        tickUntil(() => {
            ++frames;
            assert.deepStrictEqual([frame().camera.x, frame().camera.y], [guy().pos.x, guy().pos.y], 'the camera is on it');
            return guy().pos.y == 12;
        });
        assert.ok(frames >= sec(2.25) - 3 && frames <= sec(2.25) + 3, 'it took about 2.25 seconds: ' + frames);
        const view = frame().camera.y + 0.5 - 10; // top edge of what the camera shows
        assert.ok(view <= guy().pos.y && player.pos.y + 1 <= view + 20, 'both of you are in view');
        assert.ok(view + 20 - (player.pos.y + 1) >= 3, 'with room below you, and the camera well above you for your bubble: ' + view);
        assert.deepStrictEqual(frame().bubbles, []);

        // the talk: it, you, then it again, each until a player continues
        engine.tick();
        assert.deepStrictEqual(frame().bubbles.map((b) => b.text), ["Ahh a hero to liberate the castle."]);
        assert.strictEqual(frame().bubbles[0].y, guy().pos.y);
        continueWhenShown();
        assert.deepStrictEqual(frame().bubbles.map((b) => b.text), ["I've been waiting for you for a long time"]);
        // then the camera pans over to you for half a second, and you answer
        const cameraAt = (who) => frame().camera.x === who.pos.x && frame().camera.y === who.pos.y;
        continueWhenShown();
        assert.deepStrictEqual(frame().bubbles, [], 'nobody speaks while the camera is panning');
        const toYou = tickUntil(() => frame().bubbles.length > 0);
        assert.ok(toYou >= sec(0.5) - 3 && toYou <= sec(0.5) + 3, 'the pan took half a second: ' + toYou);
        assert.ok(cameraAt(player), 'the camera is on you');
        assert.deepStrictEqual(frame().bubbles.map((b) => b.text), ["The castle must be freed from your reign"]);
        assert.strictEqual(frame().bubbles[0].y, player.pos.y);

        // and back to the hexagon, in another half second, for its last line
        continueWhenShown();
        assert.deepStrictEqual(frame().bubbles, [], 'nobody speaks while the camera is panning back');
        const back = tickUntil(() => frame().bubbles.length > 0);
        assert.ok(back >= sec(0.5) - 3 && back <= sec(0.5) + 3, 'the pan back took half a second: ' + back);
        assert.ok(cameraAt(guy()), 'the camera is on the hexagon');
        assert.deepStrictEqual(frame().bubbles.map((b) => b.text), ["I know you will free me, it is your destiny"]);
        assert.strictEqual(frame().bubbles[0].y, guy().pos.y);
        tickUntil(() => frame().canContinue);
        a.handle('keydown', 13);
        const hexagonCamera = { x: frame().camera.x, y: frame().camera.y };

        // it fires a bolt at you, which flies down to you a square at a time
        engine.tick();
        assert.ok(guy(), 'still there while it shoots');
        let bolt = room().projectiles.find((p) => p.type === 'evilbolt');
        assert.ok(bolt, 'a bolt is in the air');
        assert.strictEqual(bolt.pos.x, player.pos.x);
        let seen = bolt.pos.y;
        let flew = 1;
        while (room().projectiles.some((p) => p.type === 'evilbolt')) {
            bolt = room().projectiles.find((p) => p.type === 'evilbolt');
            assert.ok(Number.isInteger(bolt.pos.y) && bolt.pos.y - seen <= 1 && bolt.pos.y >= seen, 'a square at a time');
            seen = bolt.pos.y;
            assert.deepStrictEqual(frame().camera, hexagonCamera, 'the camera stays put for the bolt');
            assert.strictEqual(frame().flash, undefined, 'no flash until it hits');
            engine.tick();
            ++flew;
            assert.ok(flew < 100);
        }
        assert.ok(seen >= player.pos.y - 1, 'it got to you: ' + seen);

        // when it hits, the screen goes solid white for half a second, then fades out over half a second, and the hexagon is gone under it
        tickUntil(() => frame().flash !== undefined);
        assert.strictEqual(guy(), undefined, 'the hexagon went under the flash');
        const levels = [frame().flash];
        while (frame().title === undefined) {
            engine.tick();
            if (frame().flash !== undefined) levels.push(frame().flash);
            assert.ok(levels.length < 100);
        }
        while (levels.length > 1 && levels[levels.length - 1] === 0 && levels[levels.length - 2] === 0) levels.pop(); // (the frame the flash is over is now painted, with the title)
        const solid = levels.filter((level) => level === 1).length;
        assert.strictEqual(solid, sec(0.5), 'solid white for half a second');
        assert.ok(levels.slice(0, solid).every((level) => level === 1), 'and that comes first');
        const fade = levels.slice(solid);
        assert.strictEqual(fade.length, sec(0.5), 'then it fades over half a second');
        fade.forEach((level, i) => i > 0 && assert.ok(level < fade[i - 1], 'dimming all the way'));
        assert.strictEqual(fade[fade.length - 1], 0, 'to nothing');
        assert.strictEqual(guy(), undefined, 'gone');
        assert.strictEqual(intro('a').enemies.length, 0);
        assert.strictEqual(intro('a').projectiles.length, 0, 'and so is the bolt');

        // then the title card, until a player continues, and that is the end of the scene
        assert.strictEqual(frame().title, 'Multiplayer Trevor');
        assert.ok(intro('a').scene, 'the scene is still on');
        tickUntil(() => frame().canContinue);
        assert.strictEqual(frame().title, 'Multiplayer Trevor', 'it holds');
        a.handle('keydown', 13);
        engine.tick();
        assert.strictEqual(intro('a').scene, null, 'continuing ends the scene');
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
