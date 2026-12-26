'use strict';
// The hirer sells party members; a party follows its owner from room to room until it dies.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const { HIRES, PARTY_CAP } = require('../server/allies.js');
const { MAX_PARTY_CAP } = require('../server/constants.js');
const { progress, resetProgress } = require('../server/progress.js');

describe('party', () => {
    let engine, client, p, town;
    const ask = (...args) => client.handle('npc', ...args);
    const atHirer = (gold) => { p.npc = town.friends.find((f) => f.type === 'hirer'); p.gold = gold; };
    const dogs = (state) => state.allies.filter((a) => a.type === 'dog');

    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        resetProgress();
        engine = w.createEngine();
        client = w.connect(engine, 'cl');
        client.joinTown('#00ff00', 'Tester', 0);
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

    it('only has dogs and bank runners until the last boss is beaten, then soldiers too', () => {
        const forSale = () => {
            client.handle('keydown', 72);
            return client.last('npcTransaction').args[0].forSale;
        };
        atHirer(1000);
        assert.deepStrictEqual(forSale(), ['dog', 'runner']);
        ask('hire', 'soldier');
        assert.strictEqual(p.party.length, 0);
        assert.strictEqual(p.gold, 1000);
        progress.secondBossBeaten = true;
        assert.deepStrictEqual(forSale(), ['dog', 'soldier', 'runner']);
        ask('hire', 'soldier');
        assert.strictEqual(p.party.length, 1);
    });

    it('sells a soldier for 250 gold: a tougher, harder-hitting dog', () => {
        progress.secondBossBeaten = true;
        atHirer(300);
        ask('hire', 'soldier');
        assert.strictEqual(p.gold, 50);
        const soldier = p.party[0];
        assert.strictEqual(soldier.type, 'soldier');
        assert.strictEqual(soldier.hp, 30);
        assert.ok(soldier.hp > HIRES.dog.hp);
        assert.strictEqual(soldier.damage, 2);
        assert.strictEqual(HIRES.soldier.cost, 250);
        assert.strictEqual(soldier.duration, Infinity, 'no time limit');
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

    it('lets the trainer raise the cap, a skill point each, up to a maximum', () => {
        const atTrainer = (skillPoints) => { p.npc = { type: 'trainer' }; p.skillPoints = skillPoints; };
        atTrainer(0);
        ask('trainParty');
        assert.strictEqual(p.partyCap, PARTY_CAP, 'no skill point');
        atTrainer(10);
        ask('trainParty');
        assert.strictEqual(p.partyCap, PARTY_CAP + 1);
        assert.strictEqual(p.skillPoints, 9);
        ask('trainParty');
        assert.strictEqual(p.skillPoints, 8);

        atHirer(1000);
        for (let i = 0; i < 6; i++) ask('hire', 'dog');
        assert.strictEqual(p.party.length, PARTY_CAP + 2, 'the new cap is what the hirer goes by');

        p.npc = { type: 'banker' }; p.skillPoints = 100;
        ask('trainParty');
        assert.strictEqual(p.partyCap, PARTY_CAP + 2, 'only at the trainer');
        p.npc = { type: 'trainer' };
        for (let i = 0; i < 20; i++) ask('trainParty');
        assert.strictEqual(p.partyCap, MAX_PARTY_CAP);
        assert.strictEqual(p.skillPoints, 100 - (MAX_PARTY_CAP - PARTY_CAP - 2), 'a full party costs no more points');
    });

    it('sends hires past the party cap to the pool', () => {
        atHirer(1000);
        for (let i = 0; i < PARTY_CAP + 2; i++) ask('hire', 'dog');
        assert.strictEqual(p.party.length, PARTY_CAP);
        assert.strictEqual(dogs(town).length, PARTY_CAP);
        assert.strictEqual(p.bench.length, 2);
        assert.strictEqual(p.gold, 1000 - (PARTY_CAP + 2) * HIRES.dog.cost);
    });

    it('swaps members between the party and the pool at the hirer, keeping their health', () => {
        atHirer(1000);
        for (let i = 0; i < PARTY_CAP + 1; i++) ask('hire', 'dog');
        ask('equipMember', 0);
        assert.strictEqual(p.party.length, PARTY_CAP, 'no room');

        p.party[0].hp = 4;
        ask('benchMember', 0);
        assert.strictEqual(dogs(town).length, PARTY_CAP - 1);
        assert.deepStrictEqual(p.bench.map((m) => m.hp), [15, 4]);
        ask('equipMember', 1);
        assert.strictEqual(dogs(town).length, PARTY_CAP);
        assert.strictEqual(p.party[PARTY_CAP - 1].hp, 4);

        p.npc = { type: 'banker' };
        ask('benchMember', 0);
        assert.strictEqual(p.party.length, PARTY_CAP, 'only at the hirer');
        atHirer(0);
        for (const bad of [-1, 99, 'x', '__proto__', null]) { ask('benchMember', bad); ask('equipMember', bad); }
        assert.deepStrictEqual([p.party.length, p.bench.length], [PARTY_CAP, 1]);
    });

    it('keeps a fallen member fallen through the pool', () => {
        atHirer(50);
        ask('hire', 'dog');
        p.party[0].hp = 0;
        w.tick();
        atHirer(0);
        ask('benchMember', 0);
        ask('equipMember', 0);
        assert.deepStrictEqual([p.roster.length, p.party.length, dogs(town).length], [1, 0, 0]);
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
        assert.strictEqual(data.dog.cost, 50);
        assert.strictEqual(sent.partyCap, PARTY_CAP);
    });

    it('travels with you to the same square, and stays out of the room you left', () => {
        atHirer(100);
        ask('hire', 'dog');
        ask('hire', 'dog');
        const door = town.friends.find((f) => f.type === 'door' && !f.building);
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
        const door = town.friends.find((f) => f.type === 'door' && !f.building);
        p.door = door;
        door.unlocked = true;
        client.handle('keydown', 84);
        assert.strictEqual(p.party.length, 1);
        w.tick(5);
        assert.strictEqual(p.party.length, 1);
        assert.ok(w.rooms[door.destination].allies.includes(p.party[0]));
    });

    const nurse = () => w.rooms[18].friends.find((f) => f.type === 'nurse'); // in the hospital
    const atNurse = (gold) => { p.npc = nurse(); p.gold = gold; };
    const goOut = () => {
        const door = town.friends.find((f) => f.type === 'door' && !f.building);
        p.door = door;
        door.unlocked = true;
        client.handle('keydown', 84);
        return w.rooms[door.destination];
    };
    const comeHome = (battle) => {
        p.door = battle.friends.find((f) => f.type === 'door' && f.destination === w.SAFE_ROOM);
        p.door.unlocked = true;
        client.handle('keydown', 84);
    };

    it('loses a member that dies, and does not get it back just by reaching a safe place', () => {
        atHirer(100);
        ask('hire', 'dog');
        ask('hire', 'dog');
        const battle = goOut();
        p.party[0].hp = 0;
        w.tick(2);
        assert.strictEqual(p.party.length, 1, 'dead in the field');
        assert.strictEqual(dogs(battle).length, 1);
        assert.strictEqual(p.roster.length, 2, 'still on the roster');
        comeHome(battle);
        assert.ok(town.players.cl, 'back in town');
        assert.strictEqual(p.party.length, 1, 'not revived for free');
        assert.strictEqual(dogs(town).length, 1);
    });

    it('counts fallen members against the cap', () => {
        atHirer(1000);
        for (let i = 0; i < PARTY_CAP; i++) ask('hire', 'dog');
        p.party[0].hp = 0;
        w.tick(2);
        assert.strictEqual(p.party.length, PARTY_CAP - 1);
        ask('hire', 'dog');
        assert.strictEqual(p.roster.length, PARTY_CAP, 'no room for a fourth');
        assert.strictEqual(p.gold, 1000 - PARTY_CAP * HIRES.dog.cost);
    });

    describe('the nurse', () => {
        beforeEach(() => {
            atHirer(100);
            ask('hire', 'dog');
            ask('hire', 'dog');
        });

        it('lists you and every member with what each heal costs, fallen ones included', () => {
            p.hp = p.totalHp - 9;
            p.party[1].hp = 0;
            w.tick(2);
            atNurse(100);
            client.handle('keydown', 72);
            const offer = client.last('npcTransaction').args[0].nurse;
            assert.strictEqual(offer.self.cost, 3);
            assert.strictEqual(offer.members.length, 2);
            assert.deepStrictEqual(offer.members.map((m) => m.fallen), [false, true]);
            assert.strictEqual(offer.members[0].cost, 0);
            assert.strictEqual(offer.members[1].cost, 3, 'sqrt(15) rounded down');
            assert.strictEqual(offer.all, 6);
        });

        it('heals a member the way it heals you', () => {
            const dog = p.party[0];
            dog.hp = 6; // 9 missing: sqrt = 3
            atNurse(10);
            ask('heal', 0);
            assert.strictEqual(dog.hp, 15);
            assert.strictEqual(p.gold, 7);
            dog.hp = 1; p.gold = 2; // can't pay sqrt(14): 2 gold buys 4 health
            ask('heal', 0);
            assert.strictEqual(dog.hp, 5);
            assert.strictEqual(p.gold, 0);
        });

        it('revives a fallen member at full health on your square, and only when you pay for it', () => {
            const battle = goOut();
            p.party[1].hp = 0;
            w.tick(2);
            comeHome(battle);
            atNurse(100);
            ask('heal', 1);
            assert.strictEqual(p.party.length, 2);
            assert.strictEqual(dogs(town).length, 2);
            const back = p.party[1];
            assert.strictEqual(back.hp, 15);
            assert.deepStrictEqual([back.pos.x, back.pos.y], [p.pos.x, p.pos.y]);
            assert.strictEqual(p.gold, 97);
        });

        it('heals everyone with heal all, paying the sum', () => {
            const battle = goOut();
            p.party[1].hp = 0;
            w.tick(2);
            comeHome(battle);
            p.hp = p.totalHp - 4;
            p.party[0].hp = 6;
            atNurse(100);
            ask('healAll');
            assert.strictEqual(p.hp, p.totalHp);
            assert.strictEqual(p.party.length, 2);
            assert.ok(p.party.every((m) => m.hp === 15));
            assert.strictEqual(p.gold, 100 - 2 - 3 - 3);
        });

        it('heal all still lists the full price when you cannot pay it, and heals all it can', () => {
            p.totalHp = 20; p.hp = 4; // 4 gold
            p.party[0].hp = 6;     // 3 gold
            p.party[1].hp = 6;     // 3 gold
            atNurse(5);
            client.handle('keydown', 72);
            assert.strictEqual(client.last('npcTransaction').args[0].nurse.all, 10, 'the full price, more than the 5 gold');
            ask('healAll');
            assert.strictEqual(p.hp, p.totalHp, 'you are paid for first');
            assert.strictEqual(p.gold, 0, 'what was left went to the first dog');
            assert.strictEqual(p.party[0].hp, 7, '1 gold buys 1 health');
            assert.strictEqual(p.party[1].hp, 6, 'nothing left for the second');
            assert.strictEqual(client.last('npcTransaction').args[0].nurse.all, 2 + 3, 'the price is recalculated');
        });

        it('only works at the nurse, and ignores bad targets', () => {
            p.party[0].hp = 2;
            p.npc = null; p.gold = 100;
            ask('heal', 0);
            ask('healAll');
            assert.strictEqual(p.party[0].hp, 2);
            atNurse(100);
            for (const bad of [5, -1, 1.5, '0', null, undefined, {}]) ask('heal', bad);
            assert.strictEqual(p.party[0].hp, 2);
            assert.strictEqual(p.gold, 100);
        });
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
            w.resetRoom(battle);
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
