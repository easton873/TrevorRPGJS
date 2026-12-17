'use strict';
// The rest wave: a ring from the caster that takes them and the other players it reaches (never
// allies) to a quiet 10x10 room, and a door there that brings everyone back.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');

const KEY_TRAVEL = 84; // 't'
const KEY_SPACE = 32;

describe('rest wave', () => {
    let engine, hero, friend, battle;
    const heroPlayer = () => battle.players.hero;

    function walkThroughTheDoor(client, id) {
        w.rooms[w.SAFE_ROOM].players[id].pos = { x: 14, y: 1, direction: 1 };
        engine.tick();
        client.handle('keydown', KEY_TRAVEL);
    }

    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        engine = w.createEngine();
        hero = w.connect(engine, 'hero');
        friend = w.connect(engine, 'friend');
        hero.handle('joinGame', 'red', 'Hero', 0);
        friend.handle('joinGame', 'blue', 'Buddy', 0);
        walkThroughTheDoor(hero, 'hero');
        walkThroughTheDoor(friend, 'friend');
        battle = w.rooms[w.BATTLE_ROOM];
        battle.enemies.length = 0; // a quiet room: this is about people, not enemies
        const h = heroPlayer();
        h.moves['rest wave'] = w.createAll()['rest wave'];
        h.currentMove = 'rest wave';
        h.pos = { x: 3, y: 3, direction: 2 };
        h.mana = h.totalMana = 100;
        battle.players.friend.pos = { x: 5, y: 3, direction: 2 };
    });

    const cast = () => hero.handle('keydown', KEY_SPACE);
    const run = (n) => { for (let i = 0; i < n; i++) engine.tick(); };
    const restRoomOf = (id) => Object.values(engine.temporaryRooms()).find((room) => room.players[id]);

    it('takes the caster and a player the wave reaches to a 10x10 safe room', () => {
        cast();
        run(10);
        const rest = restRoomOf('hero');
        assert.ok(rest, 'the caster is in a rest room');
        assert.ok(rest.players.friend, 'so is the player the wave touched');
        assert.strictEqual(rest.gridsize, 10);
        assert.strictEqual(rest.enemies.length, 0);
        assert.strictEqual(battle.players.hero, undefined);
        assert.strictEqual(battle.players.friend, undefined);
        assert.ok(hero.last('changeRoom') && friend.last('changeRoom'), 'both clients were told');
    });

    it('leaves a player the wave never reached where they were', () => {
        battle.players.friend.pos = { x: 16, y: 3, direction: 2 };
        cast();
        run(10);
        assert.ok(restRoomOf('hero'));
        assert.strictEqual(restRoomOf('friend'), undefined);
        assert.ok(battle.players.friend, 'still in the battle room');
    });

    it('does not take allies', () => {
        const skeleton = w.createSkeleton(battle.players.hero, w.createAll()['summon skeleton'], { x: 4, y: 3, direction: 2 });
        battle.allies.push(skeleton);
        cast();
        run(10);
        const rest = restRoomOf('hero');
        assert.ok(rest);
        assert.strictEqual(rest.allies.length, 0);
        assert.ok(battle.allies.includes(skeleton), 'the ally stays behind');
    });

    it('works for a lone caster, and the origin room is not reset behind them', () => {
        friend.connection.disconnect(); // alone
        battle.enemies.push(...battle.enemiesFunc().slice(0, 1));
        const enemy = battle.enemies[0];
        enemy.pos.x = 15;
        enemy.pos.y = 15;
        enemy.hp = enemy.totalHp = 1000;
        cast();
        run(10);
        assert.ok(restRoomOf('hero'));
        assert.ok(battle.enemies.includes(enemy), 'the room kept the same enemy while empty');
        assert.strictEqual(battle.enemies.length, 1);
    });

    it('the door brings everyone back, and the rest room disappears once empty', () => {
        cast();
        run(10);
        const rest = restRoomOf('hero');
        const door = rest.friends.find((f) => f.type === 'door');
        const standAtDoor = (client, id) => {
            rest.players[id].pos = { x: door.pos.x, y: door.pos.y - 1, direction: 3 };
        };
        standAtDoor(hero, 'hero');
        standAtDoor(friend, 'friend');
        engine.tick();
        hero.handle('keydown', KEY_TRAVEL);
        assert.ok(battle.players.hero, 'the caster is back in the battle room');
        assert.ok(restRoomOf('friend'), 'the other one is still resting');
        friend.handle('keydown', KEY_TRAVEL);
        assert.ok(battle.players.friend);
        assert.deepStrictEqual(Object.keys(engine.temporaryRooms()), [], 'the empty rest room is gone');
    });

    it('the wave does nothing in a rest room (no resting from a rest)', () => {
        cast();
        run(10);
        const rest = restRoomOf('hero');
        rest.players.hero.currentMove = 'rest wave';
        hero.handle('keydown', KEY_SPACE);
        run(10);
        assert.strictEqual(Object.keys(engine.temporaryRooms()).length, 1, 'no second rest room');
    });

    it('a player can disconnect inside a rest room without breaking anything', () => {
        cast();
        run(10);
        hero.connection.disconnect();
        friend.connection.disconnect();
        assert.deepStrictEqual(Object.keys(engine.temporaryRooms()), []);
        engine.tick();
    });

    it('a client cannot ask to respawn in a rest room', () => {
        cast();
        run(10);
        const rest = restRoomOf('hero');
        rest.players.hero.hp = 0;
        hero.handle('death', rest.id);
        assert.ok(rest.players.hero, 'ignored: still there');
    });
});

describe('rest room frames', () => {
    it('a client in a rest room is sent that room, under its id', () => {
        const w2 = require('./helpers/world.js');
        w2.rooms.forEach(w2.resetRoom);
        const engine = w2.createEngine();
        const c = w2.connect(engine, 'solo');
        c.handle('joinGame', 'red', 'Solo', 0);
        w2.rooms[w2.SAFE_ROOM].players.solo.pos = { x: 14, y: 1, direction: 1 };
        engine.tick();
        c.handle('keydown', KEY_TRAVEL);
        const battle = w2.rooms[w2.BATTLE_ROOM];
        battle.enemies.length = 0;
        const p = battle.players.solo;
        p.moves['rest wave'] = w2.createAll()['rest wave'];
        p.currentMove = 'rest wave';
        p.pos = { x: 3, y: 3, direction: 2 };
        c.handle('keydown', KEY_SPACE);
        for (let i = 0; i < 10; i++) engine.tick();
        const frame = JSON.parse(c.last('gameState').args[0]);
        const key = frame.clientRooms.solo;
        assert.ok(key >= w2.rooms.length, 'a temporary room has an id past the world\'s rooms');
        assert.strictEqual(frame.states[key].gridsize, 10);
        assert.ok(frame.states[key].players.solo);
    });
});
