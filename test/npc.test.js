'use strict';
// Everything an NPC does for a player is decided by the server: a client only asks.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');

describe('NPC transactions (server-checked)', () => {
    let engine, client, p, catalog;
    const ask = (...args) => client.handle('npc', ...args);
    const at = (type, gold = 0) => { p.npc = { type }; p.gold = gold; };

    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        engine = w.createEngine();
        client = w.connect(engine, 'cl');
        client.joinTown('#00ff00', 'Cheat', 0);
        p = w.rooms[0].players.cl;
        const probe = w.connect(engine, 'probe');
        probe.handle('static', 'teacherMoves');
        catalog = probe.last('staticData').args[1];
    });

    it('is not changed by the old upgrade message, or by unknown actions', () => {
        at('trainer', 5);
        client.handle('upgrade', { gold: 1e9 });
        for (const bad of ['nope', '__proto__', 5, null, {}, undefined]) ask(bad, 1);
        assert.strictEqual(p.gold, 5);
    });

    it('replies with the real player, only while at an NPC', () => {
        at('banker', 10);
        ask('deposit', 4);
        const sent = client.last('npcTransaction').args[0];
        assert.strictEqual(sent.gold, 6);
        assert.strictEqual(sent.savings, 4);
        const count = client.all('npcTransaction').length;
        p.npc = null;
        ask('deposit', 1);
        assert.strictEqual(client.all('npcTransaction').length, count);
    });

    describe('teacher', () => {
        const spare = () => Object.values(catalog).find((m) => !(m.name in p.moves) && m.price > 2 && !m.classes.includes(p.playerClass));

        it('charges the server price, copies the spell from the catalog and equips it', () => {
            const move = spare();
            at('teacher', move.price + 7);
            ask('buySpell', move.name);
            assert.strictEqual(p.gold, 7);
            assert.strictEqual(p.moves[move.name].damage, move.damage);
            assert.ok(p.hotbar.includes(move.name));
        });

        it('gives the half-price class discount, and none on misc spells', () => {
            const own = Object.values(catalog).find((m) => !(m.name in p.moves) && m.classes.includes(p.playerClass));
            at('teacher', own.price);
            ask('buySpell', own.name);
            assert.strictEqual(p.gold, own.price - Math.ceil(own.price / 2));
            at('teacher', catalog.chaosbolt.price);
            ask('buySpell', 'chaosbolt');
            assert.strictEqual(p.gold, 0);
            assert.ok(p.moves.chaosbolt);
        });

        it('refuses when short on gold, away from a teacher, or already owning it', () => {
            const move = spare();
            at('teacher', move.price - 1);
            ask('buySpell', move.name);
            assert.strictEqual(p.moves[move.name], undefined);
            assert.strictEqual(p.gold, move.price - 1);

            p.npc = null; p.gold = 1e6;
            ask('buySpell', move.name);
            assert.strictEqual(p.moves[move.name], undefined);

            at('banker', 1e6);
            ask('buySpell', move.name);
            assert.strictEqual(p.moves[move.name], undefined, 'a banker does not sell spells');

            at('teacher', 1e6);
            ask('buySpell', move.name);
            ask('buySpell', move.name);
            assert.strictEqual(p.gold, 1e6 - move.price, 'charged once');
        });

        it('will not sell a spell until the player owns its prerequisite', () => {
            assert.strictEqual(catalog['skeleton wave'].prerequisite, 'summon skeleton');
            at('teacher', 1e6);
            ask('buySpell', 'skeleton wave');
            assert.strictEqual(p.moves['skeleton wave'], undefined, 'refused without summon skeleton');
            assert.strictEqual(p.gold, 1e6, 'and nothing was charged');
            ask('buySpell', 'summon skeleton');
            ask('buySpell', 'skeleton wave');
            assert.ok(p.moves['skeleton wave'], 'sold once summon skeleton is owned');
        });

        it('ignores hostile or unknown spell names', () => {
            at('teacher', 1e6);
            const before = Object.keys(p.moves).join();
            for (const bad of ['nope', '__proto__', 'constructor', {}, 5, null, undefined]) ask('buySpell', bad);
            assert.strictEqual(Object.keys(p.moves).join(), before);
            assert.strictEqual(p.gold, 1e6);
        });
    });

    describe('trainer', () => {
        const atTrainer = (skillPoints) => { p.npc = { type: 'trainer' }; p.skillPoints = skillPoints; };

        it('sells +3 health, +3 mana and +0.1 mana regen to a standard player, a skill point each', () => {
            atTrainer(3);
            const { totalHp, hp, totalMana, mana, manaRecharge } = p;
            ask('trainHealth');
            ask('trainMana');
            ask('trainRegen');
            assert.strictEqual(p.skillPoints, 0);
            assert.strictEqual(p.totalHp, totalHp + 3);
            assert.strictEqual(p.hp, hp + 3);
            assert.strictEqual(p.totalMana, totalMana + 3);
            assert.strictEqual(p.mana, mana + 3);
            assert.strictEqual(p.manaRecharge, Math.round((manaRecharge + .1) * 10) / 10);
        });

        it('gives each class its own amounts: a summoner gets +5 mana but only +2 health', () => {
            p.playerClass = 3;
            atTrainer(2);
            const { totalHp, totalMana } = p;
            ask('trainHealth');
            ask('trainMana');
            assert.strictEqual(p.totalHp, totalHp + 2);
            assert.strictEqual(p.totalMana, totalMana + 5);
        });

        it('refuses without a skill point or away from a trainer, and gold does not help', () => {
            atTrainer(0);
            p.gold = 1000;
            const totalHp = p.totalHp;
            ask('trainHealth');
            atTrainer(5);
            p.npc = { type: 'teacher' };
            ask('trainHealth');
            assert.strictEqual(p.totalHp, totalHp);
            assert.strictEqual(p.skillPoints, 5);
            assert.strictEqual(p.gold, 1000);
        });
    });

    describe('banker', () => {
        it('moves gold both ways, by amount or all at once', () => {
            at('banker', 100);
            ask('deposit', 30);
            assert.deepStrictEqual([p.gold, p.savings], [70, 30]);
            ask('withdraw', 10);
            assert.deepStrictEqual([p.gold, p.savings], [80, 20]);
            ask('depositAll');
            assert.deepStrictEqual([p.gold, p.savings], [0, 100]);
            ask('withdrawAll');
            assert.deepStrictEqual([p.gold, p.savings], [100, 0]);
        });

        it('refuses overdrafts, negative, fractional or junk amounts, and other NPCs', () => {
            at('banker', 10);
            for (const bad of [11, -5, 0, 1.5, NaN, Infinity, '5', null, {}, undefined]) {
                ask('deposit', bad);
                ask('withdraw', bad);
            }
            assert.deepStrictEqual([p.gold, p.savings], [10, 0]);
            at('trainer', 10);
            ask('deposit', 5);
            assert.deepStrictEqual([p.gold, p.savings], [10, 0]);
        });
    });

    describe('upgrader', () => {
        const move = () => p.moves.magicbolt;

        it('spends a skill point on an upgrade', () => {
            at('upgrader');
            const m = move();
            m.skillPoints = 2;
            const upgrade = m.upgrades[0];
            const value = m[upgrade.attribute];
            ask('upgradeMove', 'magicbolt', 0);
            assert.ok(m[upgrade.attribute] > value);
            assert.strictEqual(m.skillPoints, 1);
            assert.strictEqual(upgrade.tier, 1);
        });

        it('respec gives a spell its original numbers and all its skill points back', () => {
            at('upgrader');
            const aura = JSON.parse(JSON.stringify(w.createAll().damageaura));
            p.moves.damageaura = aura;
            const original = JSON.parse(JSON.stringify(aura));
            aura.skillPoints = 5;
            const damageAt = aura.upgrades.findIndex((u) => u.attribute === 'damage');
            const costAt = aura.upgrades.findIndex((u) => u.attribute === 'cost');
            for (let i = 0; i < 3; i++) ask('upgradeMove', 'damageaura', damageAt);
            for (let i = 0; i < 2; i++) ask('upgradeMove', 'damageaura', costAt);
            assert.strictEqual(aura.skillPoints, 0);
            ask('respecMove', 'damageaura');
            assert.strictEqual(aura.skillPoints, 5);
            assert.strictEqual(aura.damage, original.damage);
            assert.strictEqual(aura.cost, original.cost);
            assert.ok(aura.upgrades.every((u) => u.tier === 0));
            // and the points can go somewhere else
            ask('upgradeMove', 'damageaura', costAt);
            assert.strictEqual(aura.skillPoints, 4);
        });

        it('respec refuses away from an upgrader, for unknown spells, or with nothing to take back', () => {
            at('upgrader');
            const m = move();
            m.skillPoints = 1;
            ask('upgradeMove', 'magicbolt', 0);
            p.npc = null;
            ask('respecMove', 'magicbolt');
            assert.strictEqual(m.skillPoints, 0);
            at('upgrader');
            for (const name of ['nope', '__proto__', 5]) ask('respecMove', name);
            ask('respecMove', 'magicbolt');
            ask('respecMove', 'magicbolt'); // nothing left to take back
            assert.strictEqual(m.skillPoints, 1);
        });

        it('keeps small upgrade steps: damage aura +0.05 each time, fire aura +0.01', () => {
            at('upgrader');
            const aura = JSON.parse(JSON.stringify(w.createAll().damageaura));
            const fire = JSON.parse(JSON.stringify(w.createAll().fireaura));
            p.moves.damageaura = aura;
            p.moves.fireaura = fire;
            aura.skillPoints = fire.skillPoints = 3;
            const damageAt = (m) => m.upgrades.findIndex((u) => u.attribute === 'damage');
            const seen = [];
            for (let i = 0; i < 3; i++) { ask('upgradeMove', 'damageaura', damageAt(aura)); seen.push(aura.damage); }
            assert.deepStrictEqual(seen, [.1, .15, .2]);
            for (let i = 0; i < 3; i++) ask('upgradeMove', 'fireaura', damageAt(fire));
            assert.strictEqual(fire.damage, .04);
        });

        it('refuses with no skill points, away from an upgrader, or for bad targets', () => {
            at('upgrader');
            const m = move();
            const attr = m.upgrades[0].attribute;
            const value = m[attr];
            m.skillPoints = 0;
            ask('upgradeMove', 'magicbolt', 0);
            m.skillPoints = 3;
            p.npc = null;
            ask('upgradeMove', 'magicbolt', 0);
            at('upgrader');
            for (const [name, i] of [['nope', 0], ['__proto__', 0], ['magicbolt', 99], ['magicbolt', -1], ['magicbolt', 0.5], ['magicbolt', '0'], [5, 0]]) {
                ask('upgradeMove', name, i);
            }
            assert.strictEqual(m[attr], value);
            assert.strictEqual(m.skillPoints, 3);
        });

        it('stops at the upgrade\'s maximum', () => {
            at('upgrader');
            const m = p.moves.fireball;
            const idx = m.upgrades.findIndex((u) => u.max);
            const upgrade = m.upgrades[idx];
            m.skillPoints = 50;
            for (let i = 0; i < 20; i++) ask('upgradeMove', 'fireball', idx);
            assert.strictEqual(m[upgrade.attribute], upgrade.max);
            assert.ok(m.skillPoints > 0, 'did not keep spending points at the max');
        });
    });

    describe('trainer respec', () => {
        const stats = () => [p.totalHp, p.hp, p.totalMana, p.mana, p.manaRecharge, p.partyCap, p.skillPoints];

        it('takes back everything trained and returns the skill points', () => {
            at('trainer');
            p.skillPoints = 5;
            const before = stats();
            for (const action of ['trainHealth', 'trainHealth', 'trainMana', 'trainRegen', 'trainParty']) ask(action);
            assert.strictEqual(p.skillPoints, 0);
            ask('respecTraining');
            assert.deepStrictEqual(stats(), before);
            assert.strictEqual(client.last('npcTransaction').args[0].canRespec, false);
        });

        it('returns party places too, moving the extra hires to the pool, and needs the trainer', () => {
            at('trainer');
            p.skillPoints = 2;
            const cap = p.partyCap;
            ask('trainParty');
            ask('trainParty');
            p.roster = new Array(cap + 1).fill('dog');
            p.npc = { type: 'banker' };
            ask('respecTraining');
            assert.strictEqual(p.partyCap, cap + 2);
            at('trainer');
            ask('respecTraining');
            assert.deepStrictEqual([p.partyCap, p.skillPoints, p.roster.length, p.bench.length], [cap, 2, cap, 1]);
        });
    });

    describe('paying from savings', () => {
        it('at the teacher, spends what you carry first', () => {
            const move = catalog.chaosbolt;
            at('teacher', 4);
            p.savings = move.price;
            ask('buySpell', 'chaosbolt');
            assert.ok(p.moves.chaosbolt);
            assert.deepStrictEqual([p.gold, p.savings], [0, 4]);
        });

        it('at the hirer', () => {
            at('hirer', 20);
            p.savings = 40;
            ask('hire', 'dog');
            assert.deepStrictEqual(p.roster, ['dog']);
            assert.deepStrictEqual([p.gold, p.savings], [0, 10]);
        });

        it('at the nurse', () => {
            at('nurse', 1);
            p.totalHp = 20;
            p.hp = 4;
            p.savings = 10;
            ask('heal', 'self');
            assert.strictEqual(p.hp, 20);
            assert.deepStrictEqual([p.gold, p.savings], [0, 7]);
        });
    });

    describe('nurse', () => {
        const heal = (who) => ask('heal', who);

        it('heals fully for sqrt(missing health) gold, or as much as the gold buys', () => {
            at('nurse', 100);
            p.totalHp = 20; p.hp = 4;
            heal('self');
            assert.strictEqual(p.hp, 20);
            assert.strictEqual(p.gold, 100 - 4);

            p.hp = 1; p.gold = 2;
            heal('self');
            assert.strictEqual(p.hp, 5);
            assert.strictEqual(p.gold, 0);
        });

        it('does not heal a dead player or someone not at a nurse', () => {
            at('nurse', 100);
            p.totalHp = 20; p.hp = 0;
            heal('self');
            assert.strictEqual(p.hp, 0);
            at('banker', 100);
            p.hp = 3;
            heal('self');
            ask('healAll');
            assert.strictEqual(p.hp, 3);
            assert.strictEqual(p.gold, 100);
        });

        it('opens a screen with the price of every heal, instead of healing on its own', () => {
            at('nurse', 100);
            p.totalHp = 20; p.hp = 4;
            client.handle('keydown', 72);
            assert.strictEqual(p.hp, 4);
            const sent = client.last('npcTransaction').args[0];
            assert.strictEqual(sent.nurse.self.cost, 4);
            assert.strictEqual(sent.nurse.all, 4);
            assert.doesNotThrow(() => JSON.stringify(sent));
        });
    });
});
