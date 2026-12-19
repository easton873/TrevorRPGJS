'use strict';
// The full death loop through the real engine: enter a battle room, get killed, respawn in town.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');

const KEY_TRAVEL = 84; // 't'

describe('dying and respawning', () => {
    let engine, client, me;

    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        engine = w.createEngine();
        client = w.connect(engine, 'hero');
        client.handle('joinGame', '#ff0000', 'Hero', 0);
        me = () => Object.values(w.rooms).map((room) => room.players.hero).find(Boolean);
    });

    function walkThroughTheDoor() {
        w.rooms[w.SAFE_ROOM].players.hero.pos = { x: 14, y: 1, direction: 1 }; // under the door at the top of the town
        engine.tick();                  // the town notices the player is at the door
        client.handle('keydown', KEY_TRAVEL);
    }

    it('travelling through the door puts the player in a battle room', () => {
        walkThroughTheDoor();
        assert.ok(client.last('changeRoom'), 'the engine announced the room change');
        assert.ok(w.rooms[w.BATTLE_ROOM].players.hero, 'the player is in the battle room');
        assert.strictEqual(w.rooms[w.SAFE_ROOM].players.hero, undefined);
    });

    it('an enemy can kill the player there, and respawning brings them back to town at full health and mana', () => {
        walkThroughTheDoor();
        const room = w.rooms[w.BATTLE_ROOM];
        const hero = room.players.hero;
        const enemy = w.placeEnemy(room, hero.pos.x + 1, hero.pos.y);
        hero.mana = 0;
        hero.gold = 500;

        let ticks = 0;
        while (hero.hp > 0 && ticks < 400) { engine.tick(); enemy.pos.x = hero.pos.x + 1; enemy.pos.y = hero.pos.y; ticks++; }
        assert.ok(hero.hp <= 0, 'the enemy killed the player (after ' + ticks + ' ticks)');

        client.handle('death', 0); // what the client sends when it sees health at 0
        const respawned = w.rooms[w.SAFE_ROOM].players.hero;
        assert.ok(respawned, 'back in town');
        assert.strictEqual(room.players.hero, undefined, 'gone from the battle room');
        assert.strictEqual(respawned.hp, respawned.totalHp, 'full health');
        assert.strictEqual(respawned.mana, respawned.totalMana, 'full mana');
        assert.strictEqual(respawned.gold, 0, 'death costs the player their gold');
    });

    it('the game keeps running for everyone else after a death', () => {
        const friend = w.connect(engine, 'friend');
        friend.handle('joinGame', '#0000ff', 'Buddy', 0);
        walkThroughTheDoor();
        const hero = w.rooms[w.BATTLE_ROOM].players.hero;
        hero.hp = 0;
        client.handle('death', 0);
        const before = friend.all('gameState').length;
        assert.doesNotThrow(() => { for (let i = 0; i < 20; i++) engine.tick(); });
        assert.strictEqual(friend.all('gameState').length, before + 20);
    });

    it('a second respawn request is ignored (the client may send several before it sees the new state)', () => {
        walkThroughTheDoor();
        const hero = w.rooms[w.BATTLE_ROOM].players.hero;
        hero.hp = 0;
        client.handle('death', 0);
        const after = w.rooms[w.SAFE_ROOM].players.hero;
        after.gold = 777;
        client.handle('death', 0); // alive now, so this must not do anything
        assert.strictEqual(w.rooms[w.SAFE_ROOM].players.hero.gold, 777);
    });
});
