'use strict';
// Everything a client sends is untrusted (a friend's browser, or any socket.io client).
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');

describe('validation of client messages', () => {
    let engine;
    const room = () => w.rooms[0];
    const frameOf = (client) => JSON.parse(client.last('gameState').args[0]).states[0];
    const join = (id, name = 'Tester', color = 'red', cls = 0) => {
        const c = w.connect(engine, id);
        c.handle('joinGame', color, name, cls);
        return c;
    };
    // The player object the engine really holds (paint output is slimmed down).
    const real = (id) => room().players[id];

    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        engine = w.createEngine();
    });

    describe('joinGame', () => {
        it('rejects an unknown color, class, or garbage', () => {
            const c = w.connect(engine, 'bad');
            c.handle('joinGame', 'purple', 'X', 0);
            c.handle('joinGame', 'red', 'X', 99);
            c.handle('joinGame', {}, [], 'z');
            c.handle('joinGame');
            assert.strictEqual(c.last('init'), undefined);
            assert.strictEqual(real('bad'), undefined);
        });

        it('sanitizes names: control/bidi characters and length', () => {
            join('a', '  ‮evil\u0000name\n' + 'x'.repeat(50));
            const name = real('a').name;
            assert.ok(name.length <= 20, 'at most 20 characters');
            assert.ok(!/[\u0000-\u001f‮]/.test(name), 'no control or bidi characters');
            assert.ok(name.includes('evilname'));
        });

        it('falls back to "Player" for non-string or blank names', () => {
            join('a', 12345);
            join('b', '   ');
            assert.strictEqual(real('a').name, 'Player');
            assert.strictEqual(real('b').name, 'Player');
        });

        it('keeps the "rich_guy " dev cheat working', () => {
            join('a', 'rich_guy ');
            assert.strictEqual(real('a').savings, 1000000);
        });

        it('ignores a second join from the same client', () => {
            const c = join('a', 'First');
            c.handle('joinGame', 'blue', 'Second', 1);
            assert.strictEqual(real('a').name, 'First');
        });
    });

    describe('keydown', () => {
        it('ignores values that are not integer key codes 0-255', () => {
            const c = join('a');
            const before = JSON.stringify(real('a').pos);
            for (const bad of ['abc', 1e9, -5, {}, 39.5, null, NaN]) c.handle('keydown', bad);
            assert.strictEqual(JSON.stringify(real('a').pos), before);
        });

        it('accepts a real key code', () => {
            const c = join('a');
            const x = real('a').pos.x;
            c.handle('keydown', 39);
            assert.strictEqual(real('a').pos.x, x + 1);
        });
    });

    describe('upgrade (leaving an NPC)', () => {
        let client;
        let catalog;
        beforeEach(() => {
            client = join('cl', 'Cheat', 'green', 0);
            const probe = w.connect(engine, 'probe');
            probe.handle('static', 'teacherMoves');
            catalog = probe.last('staticData').args[1];
        });

        it('blocks prototype pollution', () => {
            client.handle('upgrade', JSON.parse('{"__proto__": {"polluted": true}, "gold": 5, "constructor": 1}'));
            assert.strictEqual(({}).polluted, undefined);
            assert.strictEqual(Object.prototype.polluted, undefined);
            assert.strictEqual(real('cl').gold, 5, 'whitelisted fields still apply');
        });

        it('ignores non-finite, negative, wrongly typed and non-whitelisted fields', () => {
            client.handle('upgrade', { gold: 5 });
            client.handle('upgrade', { gold: Infinity, hp: NaN, mana: -3, totalHp: '9', name: 'HACKED', id: 'x', pos: { x: 0, y: 0 }, isAdmin: true });
            const p = real('cl');
            assert.strictEqual(p.gold, 5);
            assert.strictEqual(p.name, 'Cheat');
            assert.strictEqual(p.id, 'cl');
            assert.strictEqual(p.isAdmin, undefined);
            assert.notStrictEqual(p.pos.x, 0);
        });

        it('ignores numeric fields that are not on the whitelist (level, xp, skill points, speed...)', () => {
            const p = real('cl');
            const before = { level: p.level, xp: p.xp, nextLevel: p.nextLevel, skillPoints: p.skillPoints, speed: p.speed };
            client.handle('upgrade', { level: 99, xp: 99999, nextLevel: 1, skillPoints: 500, speed: 0 });
            assert.deepStrictEqual({ level: p.level, xp: p.xp, nextLevel: p.nextLevel, skillPoints: p.skillPoints, speed: p.speed }, before);
        });

        it('rejects moves that no teacher sells', () => {
            const before = Object.keys(real('cl').moves).join();
            client.handle('upgrade', { moves: { totallyfake: { type: 'projectile', damage: 99999 }, ['__proto__']: { x: 1 } } });
            assert.strictEqual(Object.keys(real('cl').moves).join(), before);
        });

        it('does not add spells through an upgrade message (they must be bought)', () => {
            const name = Object.keys(catalog).find((n) => !(n in real('cl').moves));
            client.handle('upgrade', { moves: { [name]: { type: 'projectile', damage: 123456, price: 0 } } });
            assert.strictEqual(real('cl').moves[name], undefined);
        });

        describe('buySpell', () => {
            const atTeacher = (p, gold) => { p.npc = { type: 'teacher' }; p.gold = gold; };
            const priciest = () => Object.values(catalog).filter((m) => m.price > 0).sort((a, b) => a.price - b.price)[0];

            it('charges the server-side price, copies the spell from the catalog and equips it', () => {
                const p = real('cl');
                const move = Object.values(catalog).find((m) => !(m.name in p.moves) && m.price > 0 && !m.classes.includes(p.playerClass));
                atTeacher(p, move.price + 7);
                client.handle('buySpell', move.name);
                assert.strictEqual(p.gold, 7);
                assert.strictEqual(p.moves[move.name].damage, move.damage);
                assert.ok(p.hotbar.includes(move.name) || !p.hotbar.includes(null));
            });

            it('gives the half-price class discount, and none on misc spells', () => {
                const p = real('cl');
                const own = Object.values(catalog).find((m) => !(m.name in p.moves) && m.classes.includes(p.playerClass));
                atTeacher(p, own.price);
                client.handle('buySpell', own.name);
                assert.strictEqual(p.gold, own.price - Math.ceil(own.price / 2));
                const misc = catalog.chaosbolt;
                atTeacher(p, misc.price);
                client.handle('buySpell', 'chaosbolt');
                assert.strictEqual(p.gold, 0);
                assert.ok(p.moves.chaosbolt);
            });

            it('refuses when the player cannot afford it, is not at a teacher, or owns it', () => {
                const p = real('cl');
                const move = Object.values(catalog).find((m) => !(m.name in p.moves) && m.price > 2 && !m.classes.includes(p.playerClass));
                atTeacher(p, move.price - 1);
                client.handle('buySpell', move.name);
                assert.strictEqual(p.moves[move.name], undefined);
                assert.strictEqual(p.gold, move.price - 1);

                p.npc = null; p.gold = 1e6;
                client.handle('buySpell', move.name);
                assert.strictEqual(p.moves[move.name], undefined);

                atTeacher(p, 1e6);
                client.handle('buySpell', move.name);
                client.handle('buySpell', move.name);
                assert.strictEqual(p.gold, 1e6 - move.price, 'charged once');
            });

            it('ignores hostile or unknown names', () => {
                const p = real('cl');
                atTeacher(p, 1e6);
                const before = Object.keys(p.moves).join();
                for (const bad of ['nope', '__proto__', 'constructor', {}, 5, null, undefined]) client.handle('buySpell', bad);
                assert.strictEqual(Object.keys(p.moves).join(), before);
                assert.strictEqual(p.gold, 1e6);
            });
        });

        it('lets an existing move change only its upgradable values and skill points', () => {
            const move = real('cl').moves.magicbolt;
            const upgrade = move.upgrades[0];
            const { xp, name } = move;
            const value = move[upgrade.attribute];
            client.handle('upgrade', { moves: { magicbolt: { [upgrade.attribute]: value + 1, skillPoints: 2, name: 'pwn', xp: 9999 } } });
            const after = real('cl').moves.magicbolt;
            assert.strictEqual(after[upgrade.attribute], value + 1);
            assert.strictEqual(after.skillPoints, 2);
            assert.strictEqual(after.name, name);
            assert.strictEqual(after.xp, xp);
        });
    });

    describe('death (respawn)', () => {
        it('is ignored while the player is alive (no free full heal)', () => {
            const c = join('a');
            real('a').hp = 3;
            real('a').totalHp = 10;
            c.handle('death', 0);
            assert.strictEqual(real('a').hp, 3);
        });

        it('respawns a dead player at full health', () => {
            const c = join('a');
            real('a').totalHp = 10;
            real('a').hp = 0;
            c.handle('death', 0);
            assert.strictEqual(real('a').hp, 10);
        });

        it('ignores nonsense destinations', () => {
            const c = join('a');
            real('a').hp = 0;
            assert.doesNotThrow(() => { c.handle('death', 12345); c.handle('death', '0'); c.handle('death', null); });
            assert.strictEqual(real('a').hp, 0, 'still dead: none of those were valid');
        });
    });

    describe('flooding', () => {
        it('drops messages beyond the rate limit', () => {
            const c = join('flood');
            for (let i = 0; i < 100000; i++) c.handle('static', 'teacherMoves');
            const answered = c.all('staticData').length;
            assert.ok(answered > 0, 'some got through');
            assert.ok(answered < 1000, 'but only a burst of them: ' + answered + ' of 100000');
        });
    });
});
