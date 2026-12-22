'use strict';
// The debug character's "teleport room" spell: free, opens a list of the rooms in your tier, and takes you to the one you pick.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
delete process.env.HAND_BUILT_MAP;
const w = require('./helpers/world.js');

describe('teleport room', () => {
    let engine, client;
    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        engine = w.createEngine();
        client = w.connect(engine, 'a');
        client.joinTown('#ff0000', 'test', 0);
    });
    const player = () => Object.values(engine.game.states).map((r) => r.players.a).find(Boolean);
    const cast = () => { client.handle('keydown', 49); player().counter = 99; client.handle('keydown', 32); };

    it('is in slot 1, with armageddon in slot 2, and costs nothing', () => {
        const p = player();
        assert.deepStrictEqual(p.hotbar.slice(0, 2), ['teleport room', 'armageddon']);
        assert.strictEqual(p.moves['teleport room'].cost, 0);
    });

    it('lists the rooms of the tier the game is on, and takes you to the one you pick', () => {
        cast();
        const message = client.last('roomPicker');
        assert.ok(message, 'the room picker was opened');
        const rooms = message.args[0];
        assert.ok(rooms.length >= 2);
        const target = rooms.find((room) => room.name === 'Starter room') || rooms[0];
        client.handle('teleportRoom', target.id);
        assert.ok(engine.game.states[target.id].players.a, 'now in that room');
        assert.strictEqual(engine.game.clientRooms.a, target.id);
    });

    it('does not take you to a room that was not on the list, and is only for the debug character', () => {
        cast();
        const listed = client.last('roomPicker').args[0].map((room) => room.id);
        const unlisted = engine.game.states.findIndex((room, id) => id > 0 && !listed.includes(id));
        client.handle('teleportRoom', unlisted);
        assert.ok(!engine.game.states[unlisted].players.a);
        const other = w.connect(engine, 'b');
        other.joinTown('#00ff00', 'Bob', 0);
        other.handle('teleportRoom', listed[0]);
        assert.ok(!engine.game.states[listed[0]].players.b);
    });
});

describe('set tier', () => {
    const { progress, resetProgress } = require('../server/progress.js');
    it('is on slot 3 of the debug character, and sets the tier the map is laid out for', () => {
        w.rooms.forEach(w.resetRoom);
        resetProgress();
        const engine = w.createEngine();
        const client = w.connect(engine, 'a');
        client.joinTown('#ff0000', 'test', 0);
        const p = engine.game.states[0].players.a;
        assert.strictEqual(p.hotbar[2], 'set tier');
        client.handle('keydown', 51);
        p.counter = 99;
        client.handle('keydown', 32);
        assert.deepStrictEqual(client.last('tierPicker').args[0], { tiers: [1, 2], current: 1 });
        client.handle('setTier', 2);
        assert.strictEqual(progress.firstBossBeaten, true);
        client.handle('setTier', 7);
        assert.strictEqual(progress.firstBossBeaten, true, 'a tier that is not offered does nothing');
        client.handle('setTier', 1);
        assert.strictEqual(progress.firstBossBeaten, false);
        resetProgress();
    });
});

describe('set tier in the tutorial', () => {
    it('skips the village, tutorial and intro and puts you in the town', () => {
        w.rooms.forEach(w.resetRoom);
        const engine = w.createEngine();
        const client = w.connect(engine, 'a');
        client.handle('joinGame', '#ff0000', 'test', 0);
        assert.ok(engine.game.instances['village:a'], 'starts in the village');
        const p = engine.game.instances['village:a'].players.a;
        client.handle('keydown', 51);
        p.counter = 99;
        client.handle('keydown', 32);
        client.handle('setTier', 2);
        assert.strictEqual(engine.game.clientRooms.a, 0);
        assert.ok(engine.game.states[0].players.a);
        assert.ok(!engine.game.instances['village:a'], 'the village is gone');
        require('../server/progress.js').resetProgress();
    });
});

describe('the room picker needs no list of its own', () => {
    it('gives every battle room a name and a tier, tier 2 for the generated rooms and the boss, tier 1 for the first run', () => {
        const { states, roomInfo } = w.db;
        const battle = states.filter((room) => room.type === 1);
        assert.ok(battle.length >= 16);
        battle.forEach((room) => {
            assert.ok(room.name, 'a battle room was never given a name with named(...) in db.js');
            const info = roomInfo(room, 0);
            assert.ok(info.tier === 1 || info.tier === 2);
        });
        assert.strictEqual(roomInfo(states[0], 0), null, 'the town is not a battle room');
        const byName = (name) => roomInfo(states.find((room) => room.name === name), 0).tier;
        assert.deepStrictEqual(['Starter room', 'Basic spawner', 'Summoner boss', 'Lava room', 'Tier 2 boss'].map(byName), [1, 1, 1, 2, 2]);
    });
});
