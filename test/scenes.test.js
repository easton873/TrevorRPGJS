'use strict';
const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const { addScene, actor, resetScenes, continueScene } = require('../server/scenes.js');
const { rotateRoom } = require('../server/rotate.js');
const { resetRoomsOnSafeArrival } = require('../server/game.js');
const { FRAME_RATE } = require('../server/constants.js');

const room = () => w.rooms[w.BATTLE_ROOM];
const sec = (seconds) => seconds * FRAME_RATE;

// Plays the room on, pressing Continue as soon as the button is there, until the scene is over (or `limit` frames).
function playOut(limit = 2000) {
    w.tick(1); // (the scene begins on the first frame)
    for (let i = 0; i < limit && room().scene; ++i) {
        if (w.paintedRoom(w.BATTLE_ROOM).scene.canContinue) continueScene(room());
        w.tick(1);
    }
}

describe('cut scenes', () => {
    let foe;

    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        room().scenes = [];
        resetScenes(room());
        foe = actor('foe', room().enemies.find((enemy) => enemy.pos));
        foe.pos.x = 15;
        foe.pos.y = 10;
    });
    afterEach(() => {
        room().scenes = [];
        resetScenes(room());
    });

    const speech = {
        id: 'hello',
        trigger: { x: 8, y: 8, w: 4, h: 4 },
        steps: [
            { say: 'foe', text: 'Hello there' },
            { move: 'foe', to: { x: 15, y: 14 }, duration: 3 },
            { wait: 1 },
        ],
    };

    it('waits until a player walks into its area', () => {
        addScene(room(), speech);
        w.addPlayer(room(), { x: 3, y: 3 });
        w.tick(3);
        assert.strictEqual(room().scene, null);
        assert.strictEqual(w.paintedRoom(w.BATTLE_ROOM).scene, undefined);
    });

    it("freezes the whole room (players, enemies, projectiles) while it plays", () => {
        addScene(room(), speech);
        const { id, player } = w.addPlayer(room(), { x: 9, y: 9, moves: ['fireball'], current: 'fireball' });
        w.shootProjectile(room(), id);
        const projectile = room().projectiles[0];
        const where = { x: projectile.pos.x, y: projectile.pos.y };
        const hp = foe.hp;
        w.tick(1);
        assert.ok(room().scene, 'the scene has begun');
        w.tick(sec(1));
        assert.deepStrictEqual({ x: projectile.pos.x, y: projectile.pos.y }, where);
        assert.strictEqual(foe.hp, hp);
        assert.strictEqual(foe.pos.x, 15);
        assert.strictEqual(player.pos.x, 9);
    });

    const painted = () => w.paintedRoom(w.BATTLE_ROOM).scene;

    it('keeps a speech bubble up until a player presses Continue, which only shows after a second', () => {
        addScene(room(), speech);
        w.addPlayer(room(), { x: 9, y: 9 });
        w.tick(1);
        assert.strictEqual(painted().bubbles[0].text, 'Hello there');
        assert.strictEqual(painted().canContinue, false, 'no button yet');
        w.tick(sec(1) - 2);
        assert.strictEqual(painted().canContinue, false, 'still no button just before the second is up');
        w.tick(1);
        assert.strictEqual(painted().canContinue, true, 'the button is there after a second');
        // nobody presses it: the bubble stays as long as you like, and nothing else happens
        w.tick(sec(60));
        assert.strictEqual(painted().bubbles.length, 1);
        assert.strictEqual(foe.pos.y, 10);
        continueScene(room());
        w.tick(1);
        assert.deepStrictEqual(painted().bubbles, []);
        assert.strictEqual(painted().canContinue, false);
    });

    it('ignores a Continue pressed before its button shows, so two players pressing together skip only one line', () => {
        addScene(room(), { id: 'two', trigger: 'enter', steps: [
            { say: 'foe', text: 'One' }, { say: 'foe', text: 'Two' }] });
        w.addPlayer(room(), { x: 9, y: 9 });
        w.tick(sec(1));
        continueScene(room()); // the first player
        continueScene(room()); // the second, at the same moment
        w.tick(1);
        assert.strictEqual(painted().bubbles[0].text, 'Two', 'the second line is up');
        assert.strictEqual(painted().canContinue, false, 'with no button yet');
        continueScene(room()); // a press too soon
        w.tick(sec(0.5));
        assert.strictEqual(painted().bubbles[0].text, 'Two', 'still there');
        w.tick(sec(1));
        assert.strictEqual(painted().canContinue, true);
        continueScene(room());
        w.tick(1);
        assert.strictEqual(room().scene, null, 'and then the scene is over');
    });

    it('is carried on by the Enter key from any player in the room', () => {
        addScene(room(), speech);
        const engine = w.createEngine();
        const watcher = w.connect(engine, 'watcher');
        watcher.joinTown('#ff0000', 'Watcher', 0);
        foe = actor('foe', room().enemies.find((enemy) => enemy.pos));
        const joined = engine.game.states[w.SAFE_ROOM].players.watcher;
        delete engine.game.states[w.SAFE_ROOM].players.watcher;
        room().players.watcher = joined;
        engine.game.clientRooms.watcher = w.BATTLE_ROOM;
        joined.pos = { x: 2, y: 2, direction: w.RIGHT };
        w.addPlayer(room(), { x: 9, y: 9 });
        w.tick(sec(1) - 1);
        watcher.handle('keydown', 13);
        w.tick(1);
        assert.strictEqual(painted().canContinue, true, 'a press before the button does nothing');
        watcher.handle('keydown', 13);
        w.tick(1);
        assert.deepStrictEqual(painted().bubbles, [], 'a press from the player who did not start the scene carries on');
    });

    it('glides characters to where they are sent, and the camera along with them', () => {
        addScene(room(), {
            id: 'walk',
            trigger: 'enter',
            steps: [{ parallel: [
                { move: 'foe', to: { x: 15, y: 14 }, duration: 2 },
                { camera: 'foe', duration: 2 },
            ] }],
        });
        w.addPlayer(room(), { x: 9, y: 9 });
        w.tick(sec(1));
        assert.ok(foe.pos.y > 10 && foe.pos.y < 14, 'half way: ' + foe.pos.y);
        const camera = w.paintedRoom(w.BATTLE_ROOM).scene.camera;
        assert.ok(camera.x > 9 && camera.x < 15, 'the camera left the player and is on its way: ' + camera.x);
        assert.ok(Number.isInteger(camera.x) && Number.isInteger(camera.y), 'on a square, like a character');
        w.tick(sec(1));
        assert.strictEqual(room().scene, null);
        assert.deepStrictEqual({ x: foe.pos.x, y: foe.pos.y }, { x: 15, y: 14 });
    });

    it('walks one whole square at a time, across first and then up or down, never diagonally', () => {
        addScene(room(), { id: 'steps', trigger: 'enter', steps: [{ move: 'foe', to: { x: 12, y: 13 }, duration: 3 }] });
        w.addPlayer(room(), { x: 9, y: 9 });
        const seen = [{ x: foe.pos.x, y: foe.pos.y }]; // (15, 10) to (12, 13): 3 across, 3 down
        for (let i = 0; i < sec(3); ++i) {
            w.tick(1);
            const last = seen[seen.length - 1];
            assert.ok(Number.isInteger(foe.pos.x) && Number.isInteger(foe.pos.y), 'on a square: ' + foe.pos.x + ',' + foe.pos.y);
            if (foe.pos.x != last.x || foe.pos.y != last.y) {
                assert.strictEqual(Math.abs(foe.pos.x - last.x) + Math.abs(foe.pos.y - last.y), 1, 'one square');
                seen.push({ x: foe.pos.x, y: foe.pos.y });
            }
        }
        assert.deepStrictEqual(seen.map((p) => [p.x, p.y]),
            [[15, 10], [14, 10], [13, 10], [12, 10], [12, 11], [12, 12], [12, 13]]);
        assert.strictEqual(foe.pos.direction, w.DOWN, 'facing the way it last went');
    });

    it('takes exactly one square a frame when there are as many frames as squares, never a late one then two together', () => {
        // 1.8 seconds is 18 frames, and 7 / 18 * 18 comes out a hair under 7 in floating point
        addScene(room(), { id: 'frames', trigger: 'enter', steps: [{ move: 'foe', to: { x: 15, y: 28 }, duration: 1.8 }] });
        w.addPlayer(room(), { x: 9, y: 9 });
        foe.pos.y = 10;
        let last = foe.pos.y;
        for (let i = 1; i <= 18; ++i) {
            w.tick(1);
            assert.strictEqual(foe.pos.y - last, 1, 'frame ' + i);
            last = foe.pos.y;
        }
        assert.strictEqual(foe.pos.y, 28);
    });

    it('can keep the camera on someone as they walk', () => {
        addScene(room(), { id: 'follow', trigger: 'enter', steps: [{ parallel: [
            { move: 'foe', to: { x: 15, y: 14 }, duration: 2 }, { follow: 'foe', duration: 2 }] }] });
        w.addPlayer(room(), { x: 9, y: 9 });
        for (let i = 0; i < sec(2) - 1; ++i) {
            w.tick(1);
            const camera = painted().camera;
            assert.deepStrictEqual([camera.x, camera.y], [foe.pos.x, foe.pos.y]);
        }
    });

    it('fires a bolt that flies to its target a square at a time and is gone when it gets there', () => {
        addScene(room(), { id: 'shot', trigger: 'enter', steps: [
            { shoot: 'foe', at: 'trigger', duration: 2, type: 'evilbolt' }, { wait: 1 }] });
        w.addPlayer(room(), { x: 15, y: 16 }); // straight below the foe, at (15, 10)
        w.tick(1);
        const bolts = () => w.paintedRoom(w.BATTLE_ROOM).projectiles.filter((p) => p.type === 'evilbolt');
        assert.strictEqual(bolts().length, 1);
        let last = bolts()[0].pos.y;
        for (let i = 0; i < sec(2) - 2; ++i) {
            w.tick(1);
            const y = bolts()[0].pos.y;
            assert.ok(y >= last && y - last <= 1 && Number.isInteger(y), 'a square at a time');
            last = y;
        }
        w.tick(2);
        assert.strictEqual(bolts().length, 0, 'it has hit');
        assert.strictEqual(last, 15, 'having flown down to the square next to the player');
    });

    it('leaves no bolt in the air if the scene is skipped while one is flying', () => {
        addScene(room(), { id: 'shot2', trigger: 'enter', steps: [{ shoot: 'foe', at: 'trigger', duration: 5 }] });
        w.addPlayer(room(), { x: 15, y: 16 });
        w.tick(sec(1));
        assert.strictEqual(room().projectiles.length, 1);
        require('../server/scenes.js').skipScene(room());
        assert.strictEqual(room().projectiles.length, 0);
        assert.strictEqual(room().scene, null);
    });

    it('ends when its steps are done, and the room runs again', () => {
        addScene(room(), speech);
        w.addPlayer(room(), { x: 9, y: 9 });
        w.tick(sec(1)); // the line is up and waiting for Continue
        continueScene(room());
        w.tick(sec(3 + 1) - 1);
        assert.ok(room().scene);
        w.tick(2);
        assert.strictEqual(room().scene, null);
    });

    it('does not restart for a player who walks in half way: they join in watching', () => {
        addScene(room(), speech);
        w.addPlayer(room(), { x: 9, y: 9 });
        w.tick(sec(0.5));
        const before = room().scene.time;
        const late = w.addPlayer(room(), { x: 2, y: 2 });
        w.tick(1);
        assert.strictEqual(room().scene.time, before + 1, 'the scene carried on from where it was');
        assert.strictEqual(late.player.pos.x, 2, 'and they are frozen too');
        const painted = w.paintedRoom(w.BATTLE_ROOM);
        assert.ok(painted.scene && painted.players[late.id], 'and their frames show the scene');
    });

    it('can be skipped by any player, which finishes what is left of it', () => {
        addScene(room(), speech);
        const engine = w.createEngine();
        const watcher = w.connect(engine, 'watcher');
        watcher.joinTown('#ff0000', 'Watcher', 0); // (arriving in the town resets the battle rooms, so the foe is a new one)
        foe = actor('foe', room().enemies.find((enemy) => enemy.pos));
        foe.pos.x = 15;
        foe.pos.y = 10;
        // put the watcher in the room, the way a door would
        const joined = engine.game.states[w.SAFE_ROOM].players.watcher;
        delete engine.game.states[w.SAFE_ROOM].players.watcher;
        room().players.watcher = joined;
        engine.game.clientRooms.watcher = w.BATTLE_ROOM;
        joined.pos = { x: 2, y: 2, direction: w.RIGHT };
        w.addPlayer(room(), { x: 9, y: 9 });

        w.tick(sec(1));
        assert.ok(room().scene);
        watcher.handle('keydown', 65); // an ordinary key does nothing
        assert.ok(room().scene);
        assert.strictEqual(joined.pos.x, 2);
        watcher.handle('keydown', 27); // escape
        assert.strictEqual(room().scene, null);
        assert.deepStrictEqual({ x: foe.pos.x, y: foe.pos.y }, { x: 15, y: 14 }, 'the walk was finished');
    });

    it('plays once, until the room is reset (everybody back in the safe place)', () => {
        addScene(room(), speech);
        const { id } = w.addPlayer(room(), { x: 9, y: 9 });
        playOut();
        assert.strictEqual(room().scene, null);
        // walk out and back in: it does not play again
        delete room().players[id];
        w.addPlayer(room(), { x: 9, y: 9 });
        w.tick(3);
        assert.strictEqual(room().scene, null);
        // the map is rebuilt: it can be seen again
        Object.keys(room().players).forEach((key) => delete room().players[key]);
        resetRoomsOnSafeArrival(w.rooms, w.rooms[w.SAFE_ROOM]);
        w.addPlayer(room(), { x: 9, y: 9 });
        w.tick(1);
        assert.ok(room().scene, 'it plays again');
    });

    it('turns with the room', () => {
        addScene(room(), { id: 'turn', trigger: { x: 1, y: 2, w: 3, h: 4 },
            steps: [{ parallel: [{ move: 'foe', to: { x: 5, y: 6 }, duration: 1 }, { camera: { x: 7, y: 8 }, duration: 1 }] }] });
        const size = room().gridsize;
        rotateRoom(room(), 1);
        const scene = room().scenes[0];
        assert.deepStrictEqual(scene.trigger, { x: size - 2 - 4, y: 1, w: 4, h: 3 });
        assert.deepStrictEqual(scene.steps[0].parallel[0].to, { x: size - 6 - 1, y: 5 });
        assert.deepStrictEqual(scene.steps[0].parallel[1].camera, { x: size - 8 - 1, y: 7 });
        rotateRoom(room(), 3); // and back again
        assert.deepStrictEqual(room().scenes[0].trigger, { x: 1, y: 2, w: 3, h: 4 });
    });

    it('carries on if someone it names is gone', () => {
        addScene(room(), { id: 'ghost', trigger: 'enter', steps: [
            { say: 'nobody', text: 'hi' }, { move: 'nobody', to: { x: 1, y: 1 }, duration: 1 }, { camera: 'nobody', duration: 1 }] });
        w.addPlayer(room(), { x: 9, y: 9 });
        playOut();
        assert.strictEqual(room().scene, null);
    });

    it('refuses scenes that are not finished being written', () => {
        const bad = (scene, message) => assert.throws(() => addScene(room(), scene), message);
        bad({ id: 'a', trigger: 'enter', steps: [{ say: 'foe', text: 'hi', duration: 2 }] }, /no duration/);
        bad({ id: 'a', trigger: 'enter', steps: [{ move: 'foe', to: { x: 1, y: 1 } }] }, /duration/);
        bad({ id: 'a', trigger: 'enter', steps: [{ move: 'foe', duration: 1 }] }, /go/);
        bad({ id: 'a', trigger: 'enter', steps: [{ dance: 1 }] }, /unknown/);
        bad({ id: 'a', trigger: 'enter', steps: [{ flash: 'white' }] }, /duration/);
        bad({ id: 'a', trigger: 'enter', steps: [{ flash: 'purple', duration: 1 }] }, /white/);
        bad({ id: 'a', trigger: 'enter', steps: [{ flash: 'white', hold: -1, duration: 1 }] }, /hold/);
        bad({ id: 'a', trigger: 'enter', steps: [{ flash: 'white', hold: 0 }] }, /duration/);
        bad({ id: 'a', trigger: 'enter', steps: [{ title: 'Hi', on: 'red' }] }, /white/);
        addScene(room(), { id: 'unfading', trigger: 'enter', steps: [{ flash: 'white', hold: 0.5 }, { title: 'Hi', on: 'white' }] });
        bad({ id: 'a', trigger: 'sometimes', steps: [{ wait: 1 }] }, /trigger/);
        bad({ id: 'a', trigger: 'enter', steps: [] }, /steps/);
        addScene(room(), { id: 'a', trigger: 'enter', steps: [{ wait: 1 }] });
        bad({ id: 'a', trigger: 'enter', steps: [{ wait: 1 }] }, /already/);
    });
});
