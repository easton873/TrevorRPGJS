'use strict';
// The hirer sells party members; a party follows its owner from room to room until it dies.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const { HIRES, PARTY_CAP } = require('../server/allies.js');

describe('party', () => {
    let engine, client, p, town;
    const ask = (...args) => client.handle('npc', ...args);
    const atHirer = (gold) => { p.npc = town.friends.find((f) => f.type === 'hirer'); p.gold = gold; };
    const dogs = (state) => state.allies.filter((a) => a.type === 'dog');

    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        engine = w.createEngine();
        client = w.connect(engine, 'cl');
        client.handle('joinGame', 'green', 'Tester', 0);
        town = w.rooms[w.SAFE_ROOM];
        p = town.players.cl;
        p.pos.x = 10;
        p.pos.y = 12;
    });

    it('sells a dog for 50 gold, standing on the buyer\'s square', () => {
        atHirer(80);
        ask('hire', 'dog');
        assert.strictEqual(p.gold, 30);
        assert.strictEqual(p.party.length, 1);
        const dog = dogs(town)[0];
        assert.strictEqual(dog, p.party[0]);
        assert.deepStrictEqual([dog.pos.x, dog.pos.y], [10, 12]);
        assert.strictEqual(dog.hp, 15);
        assert.strictEqual(dog.damage, 1);
        assert.strictEqual(dog.duration, Infinity, 'no time limit');
        assert.strictEqual(HIRES.dog.cost, 50);
    });

    it('only sells at the hirer, only what is on offer, and only to someone who can pay', () => {
        p.npc = { type: 'banker' }; p.gold = 500;
        ask('hire', 'dog');
        atHirer(49);
        ask('hire', 'dog');
        atHirer(500);
        for (const bad of ['cat', '__proto__', 'constructor', 5, null, undefined]) ask('hire', bad);
        assert.strictEqual(p.party.length, 0);
        assert.strictEqual(p.gold, 500);
        p.npc = null;
        ask('hire', 'dog');
        assert.strictEqual(p.party.length, 0);
    });

    it('stops at the party cap without taking the gold', () => {
        atHirer(1000);
        for (let i = 0; i < PARTY_CAP + 2; i++) ask('hire', 'dog');
        assert.strictEqual(p.party.length, PARTY_CAP);
        assert.strictEqual(p.gold, 1000 - PARTY_CAP * HIRES.dog.cost);
    });

    it('tells the screen what it needs, and the reply can be sent over the wire', () => {
        atHirer(100);
        ask('hire', 'dog');
        const sent = client.last('npcTransaction').args[0];
        assert.deepStrictEqual(sent.party, ['dog']);
        assert.deepStrictEqual(sent.roster, ['dog']);
        assert.doesNotThrow(() => JSON.stringify(sent));
        const probe = w.connect(engine, 'probe');
        probe.handle('static', 'hires');
        const data = probe.last('staticData').args[1];
        assert.strictEqual(data.partyCap, PARTY_CAP);
        assert.strictEqual(data.hires.dog.cost, 50);
    });

    it('travels with you to the same square, and stays out of the room you left', () => {
        atHirer(100);
        ask('hire', 'dog');
        ask('hire', 'dog');
        const door = town.friends.find((f) => f.type === 'door');
        p.door = door;
        door.unlocked = true;
        p.pos.x = 7;
        p.pos.y = 9;
        const destination = w.rooms[door.destination];
        client.handle('keydown', 84); // 't'
        assert.ok(destination.players.cl, 'the player went through');
        assert.strictEqual(dogs(town).length, 0);
        assert.strictEqual(dogs(destination).length, 2);
        for (const dog of p.party) {
            assert.deepStrictEqual([dog.pos.x, dog.pos.y], [p.pos.x, p.pos.y], 'on the player\'s square');
        }
    });

    it('survives the room it left resetting, since it left with you', () => {
        atHirer(100);
        ask('hire', 'dog');
        const door = town.friends.find((f) => f.type === 'door');
        p.door = door;
        door.unlocked = true;
        client.handle('keydown', 84);
        assert.strictEqual(p.party.length, 1);
        w.tick(5);
        assert.strictEqual(p.party.length, 1);
        assert.ok(w.rooms[door.destination].allies.includes(p.party[0]));
    });

    it('loses a member that dies, but gets it back on arriving in a safe place', () => {
        atHirer(100);
        ask('hire', 'dog');
        ask('hire', 'dog');
        const door = town.friends.find((f) => f.type === 'door');
        p.door = door;
        door.unlocked = true;
        client.handle('keydown', 84); // out to the battle room
        const battle = w.rooms[door.destination];
        p.party[0].hp = 0;
        w.tick(2);
        assert.strictEqual(p.party.length, 1, 'dead in the field');
        assert.strictEqual(dogs(battle).length, 1);
        assert.strictEqual(p.roster.length, 2, 'still on the roster');

        // back to town: the fallen dog is replaced, on the player's square
        p.door = battle.friends.find((f) => f.type === 'door' && f.destination === w.SAFE_ROOM);
        assert.ok(p.door, 'a door home');
        p.door.unlocked = true;
        client.handle('keydown', 84);
        assert.ok(town.players.cl, 'back in town');
        assert.strictEqual(p.party.length, 2);
        assert.strictEqual(dogs(town).length, 2);
        assert.strictEqual(dogs(battle).length, 0);
        for (const dog of p.party) {
            assert.strictEqual(dog.hp, 15);
            assert.deepStrictEqual([dog.pos.x, dog.pos.y], [p.pos.x, p.pos.y]);
        }
    });

    it('does not bring anyone back in a battle room, and fallen members count against the cap', () => {
        atHirer(1000);
        for (let i = 0; i < PARTY_CAP; i++) ask('hire', 'dog');
        p.party[0].hp = 0;
        w.tick(2);
        assert.strictEqual(p.party.length, PARTY_CAP - 1);
        ask('hire', 'dog');
        assert.strictEqual(p.roster.length, PARTY_CAP, 'no room for a fourth');
        assert.strictEqual(p.gold, 1000 - PARTY_CAP * HIRES.dog.cost);
    });

    it('comes back after the player dies and respawns in town', () => {
        atHirer(100);
        ask('hire', 'dog');
        const door = town.friends.find((f) => f.type === 'door');
        p.door = door;
        door.unlocked = true;
        client.handle('keydown', 84);
        p.party[0].hp = 0;
        w.tick(2);
        p.hp = 0;
        client.handle('death', w.SAFE_ROOM);
        assert.ok(town.players.cl);
        assert.strictEqual(p.party.length, 1);
        assert.strictEqual(dogs(town).length, 1);
    });

    it('leaves with its owner when they disconnect', () => {
        atHirer(100);
        ask('hire', 'dog');
        client.connection.disconnect();
        assert.strictEqual(dogs(town).length, 0);
    });

    describe('in a fight', () => {
        let battle, owner, dog;
        beforeEach(() => {
            battle = w.rooms[w.BATTLE_ROOM];
            ({ player: owner } = w.addPlayer(battle, { x: 5, y: 5 }));
            dog = require('../server/allies.js').hireMember(owner, battle, 'dog');
        });

        it('follows its owner around', () => {
            battle.enemies.length = 0;
            owner.pos.x = 15;
            w.tick(60, owner);
            assert.ok(Math.abs(dog.pos.x - owner.pos.x) <= 3 && Math.abs(dog.pos.y - owner.pos.y) <= 3);
        });

        it('goes after an enemy near its owner and bites it for 1', () => {
            const enemy = w.placeEnemy(battle, 5 + 6, 5);
            const hp = enemy.hp;
            w.tick(40, owner);
            assert.ok(enemy.hp < hp, 'bitten');
            assert.strictEqual(hp - enemy.hp >= 1, true);
        });

        it('ignores an enemy beyond its own range', () => {
            const enemy = w.placeEnemy(battle, 5 + 14, 5);
            const hp = enemy.hp;
            const start = { x: dog.pos.x, y: dog.pos.y };
            w.tick(6, owner); // the enemy walks closer, but not within 10 squares in this time
            assert.strictEqual(enemy.hp, hp);
            assert.deepStrictEqual([dog.pos.x, dog.pos.y], [start.x, start.y], 'it stayed with its owner');
        });
    });
});
