'use strict';
// A new kind of room is one registered spawner, and the room it makes looks after itself with the same
// hooks every room has (onTick, afterTick, onEmpty). The engine needs no change (see server/room-spawners.js).
const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const path = require('path');
const server = (file) => path.join(__dirname, '..', 'server', file);
const { registerRoomSpawner } = require(server('room-spawners.js'));
const { createTopDoor } = require(server('friends.js'));
const { createPlace, emptyList, emptyObstacles } = require(server('room-factories.js'));

const KEY_TRAVEL = 84; // 't'

describe('a new kind of spawned room', () => {
    let engine, client, battle, calls;

    beforeEach(() => {
        calls = { tick: 0, afterTick: 0, empty: 0 };
        registerRoomSpawner('vault', function (world, room, request) {
            const vault = createPlace(10, emptyList, emptyList, [], emptyObstacles, 'grass', 0, 'passiveSong.mp3');
            vault.afterTick = () => { calls.afterTick++; };
            const throwAway = vault.onEmpty;
            vault.onEmpty = (self, theWorld) => { calls.empty++; throwAway(self, theWorld); };
            const baseTick = vault.onTick;
            vault.onTick = (self) => { calls.tick++; if (baseTick) baseTick(self); };
            return { room: vault, travelers: [{ player: request.player, x: 1, y: 2 }] };
        });
        w.rooms.forEach(w.resetRoom);
        engine = w.createEngine();
        client = w.connect(engine, 'hero');
        client.handle('joinGame', 'red', 'Hero', 0);
        w.rooms[w.SAFE_ROOM].players.hero.pos = { x: 14, y: 1, direction: 1 };
        engine.tick();
        client.handle('keydown', KEY_TRAVEL);
        battle = w.rooms[w.BATTLE_ROOM];
    });

    const ask = () => battle.transfers.push({ kind: 'vault', player: battle.players.hero });

    it('is made, ticks itself and is told when it is empty, with no engine changes', () => {
        ask();
        engine.tick();
        const [key] = Object.keys(engine.temporaryRooms());
        const vault = engine.temporaryRooms()[key];
        assert.strictEqual(vault.id, Number(key), 'it is in the registry under its id');
        assert.strictEqual(vault.lifetime, 'temporary');
        assert.deepStrictEqual([vault.players.hero.pos.x, vault.players.hero.pos.y], [1, 2]);
        assert.strictEqual(vault.allowsSpawnedRooms, false, 'no rooms spawned from inside a spawned room');
        engine.tick();
        assert.ok(calls.tick >= 1, 'its own onTick ran');
        assert.ok(calls.afterTick >= 1, 'its own afterTick ran');
        assert.strictEqual(calls.empty, 0);
        client.connection.disconnect();
        assert.strictEqual(calls.empty, 1);
        assert.deepStrictEqual(Object.keys(engine.temporaryRooms()), [], 'and the default threw it away');
    });

    it('a door can lead to it, because a door names its destination by id', () => {
        ask();
        engine.tick();
        const vault = Object.values(engine.temporaryRooms())[0];
        const friend = w.connect(engine, 'friend');
        friend.handle('joinGame', 'blue', 'Buddy', 0);
        w.rooms[w.SAFE_ROOM].players.friend.pos = { x: 14, y: 1, direction: 1 };
        engine.tick();
        friend.handle('keydown', KEY_TRAVEL);
        const door = createTopDoor(battle.gridsize, vault, 0);
        battle.friends.push(door);
        try {
            assert.strictEqual(door.destination, vault.id);
            battle.players.friend.pos = { x: door.pos.x, y: door.pos.y + 1, direction: 1 };
            engine.tick();
            friend.handle('keydown', KEY_TRAVEL);
            assert.ok(vault.players.friend, 'the friend walked through the door into the temporary room');
        } finally {
            battle.friends.splice(battle.friends.indexOf(door), 1);
        }
    });

    it('a spawner that declines (returns null) changes nothing', () => {
        registerRoomSpawner('vault', () => null);
        ask();
        engine.tick();
        assert.deepStrictEqual(Object.keys(engine.temporaryRooms()), []);
        assert.ok(battle.players.hero, 'still where they were');
    });

    it('an unknown kind is ignored, and the world keeps running', () => {
        battle.transfers.push({ kind: 'nonsense', player: battle.players.hero });
        engine.tick();
        assert.deepStrictEqual(Object.keys(engine.temporaryRooms()), []);
        assert.ok(battle.players.hero);
    });

    it('normal rooms allow spawned rooms, the town does not', () => {
        assert.strictEqual(battle.allowsSpawnedRooms, true);
        assert.strictEqual(w.rooms[w.SAFE_ROOM].allowsSpawnedRooms, false);
    });
});

describe('the hooks belong to every room, not just spawned ones', () => {
    let engine, client, battle;
    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        engine = w.createEngine();
        client = w.connect(engine, 'hero');
        client.handle('joinGame', 'red', 'Hero', 0);
        w.rooms[w.SAFE_ROOM].players.hero.pos = { x: 14, y: 1, direction: 1 };
        engine.tick();
        client.handle('keydown', KEY_TRAVEL);
        battle = w.rooms[w.BATTLE_ROOM];
    });

    it('a permanent room can have its own afterTick', () => {
        let calls = 0;
        battle.afterTick = () => { calls++; };
        try {
            engine.tick();
            engine.tick();
            assert.strictEqual(calls, 2);
        } finally {
            battle.afterTick = null;
        }
    });

    it('a permanent room resets by default when it empties, and can do something first', () => {
        let said = 0;
        const reset = battle.onEmpty;
        battle.onEmpty = (room, world) => { said++; reset(room, world); };
        try {
            const first = battle.enemies[0];
            client.connection.disconnect();
            assert.strictEqual(said, 1);
            assert.notStrictEqual(battle.enemies[0], first, 'then the default reset gave it fresh enemies');
        } finally {
            battle.onEmpty = reset;
        }
    });
});
