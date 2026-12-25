'use strict';
// Everything a client sends is untrusted (a friend's browser, or any socket.io client).
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');

describe('validation of client messages', () => {
    let engine;
    const room = () => w.rooms[0];
    const frameOf = (client) => JSON.parse(client.last('gameState').args[0]).states[0];
    const join = (id, name = 'Tester', color = '#ff0000', cls = 0) => {
        const c = w.connect(engine, id);
        c.joinTown(color, name, cls);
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
            c.handle('joinGame', '#12345', 'X', 0);
            c.handle('joinGame', 'red', 'X', 0); // color names are no longer accepted
            c.handle('joinGame', '#ff0000', 'X', 99);
            c.handle('joinGame', {}, [], 'z');
            c.handle('joinGame');
            assert.strictEqual(c.last('init'), undefined);
            assert.strictEqual(real('bad'), undefined);
        });

        it('accepts any #rrggbb color, lowercased, and keeps it readable', () => {
            join('c1', 'A', '#33AA77');
            assert.strictEqual(real('c1').color, '#33aa77');
            join('c2', 'B', '#000000');
            join('c3', 'C', '#ffffff');
            const lightness = (hex) => { const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); return (Math.max(...v) + Math.min(...v)) / 2; };
            assert.ok(lightness(real('c2').color) >= 0.24, 'black is lightened');
            assert.ok(lightness(real('c3').color) <= 0.86, 'white is darkened');
            assert.match(real('c2').color, /^#[0-9a-f]{6}$/);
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

        it('makes the name "test" a debug character with every spell', () => {
            join('a', 'test');
            const p = real('a');
            assert.strictEqual(p.hp, 10000);
            assert.strictEqual(p.totalHp, 10000);
            assert.strictEqual(p.mana, 5000);
            assert.strictEqual(p.totalMana, 5000);
            assert.strictEqual(p.manaRecharge * 10, 100, '100 mana a second at 10 frames a second');
            assert.deepStrictEqual(Object.keys(p.moves).sort(), Object.keys(w.createAll()).concat('teleport room', 'set tier').sort());
            assert.strictEqual(p.hotbar.filter(Boolean).length, 10);
            assert.deepStrictEqual(p.hotbar.slice(0, 3), ['teleport room', 'armageddon', 'set tier']);
            assert.strictEqual(p.moves['teleport room'].cost, 0);
            assert.ok(p.hotbar.every((n) => n === null || n in p.moves));
        });

        it('does not make other names (or "Test") debug characters', () => {
            join('a', 'Test');
            join('b', 'test2');
            assert.strictEqual(real('a').hp, 10);
            assert.strictEqual(real('b').totalMana, 10);
        });

        it('shows dead bodies only to players with a necromancer spell on their hot keys', () => {
            const seesDead = (id) => w.paintedRoom(0).players[id].seesDead;
            const clients = { a: join('a', 'Classic', '#ff0000', 0), n: join('n', 'Necro', '#0000ff', 4) };
            assert.strictEqual(seesDead('a'), false, 'a classic player starts without necro spells');
            assert.strictEqual(seesDead('n'), true, 'a necromancer starts with them equipped');

            // a classic player who buys a necro spell sees bodies once it is on a hot key
            const p = real('a');
            p.npc = { type: 'teacher' };
            p.gold = 1e6;
            clients.a.handle('npc', 'buySpell', 'shadowball');
            assert.ok(p.hotbar.includes('shadowball'), 'it took a free hot key');
            assert.strictEqual(seesDead('a'), true);

            // and stops seeing them when it is taken off the hot keys again
            clients.a.handle('hotbar', p.hotbar.map((n) => (n === 'shadowball' ? null : n)));
            assert.strictEqual(seesDead('a'), false);
            assert.ok('shadowball' in p.moves, 'still owned, just not equipped');
        });

        it('ignores a second join from the same client', () => {
            const c = join('a', 'First');
            c.handle('joinGame', '#0000ff', 'Second', 1);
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
            c.handle('keydown', 39); // turns to face right
            c.handle('keydown', 39); // steps
            assert.strictEqual(real('a').pos.x, x + 1);
        });
    });

    describe('upgrade (removed: the server no longer trusts a client\'s player)', () => {
        it('ignores an old-style upgrade message completely', () => {
            const c = join('cl', 'Cheat', '#00ff00', 0);
            const p = real('cl');
            c.handle('upgrade', { gold: 1e9, savings: 1e9, hp: 1e9, totalHp: 1e9, moves: { fireball: {} } });
            assert.strictEqual(p.gold, 0);
            assert.strictEqual(p.savings, 0);
            assert.notStrictEqual(p.hp, 1e9);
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
