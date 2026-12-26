'use strict';
// Summon scout: an ally you walk in place of yourself until it dies, its time is up, or you end it.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');

const SPACE = 32, RIGHT_KEY = 39, DOWN_KEY = 40, END = 88;

describe('summon scout', () => {
    let engine, client, state, player;
    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        engine = w.createEngine();
        client = w.connect(engine, 'scouter');
        client.joinTown('#dd36ff', 'Tester', 3);
        state = w.rooms[w.SAFE_ROOM];
        player = state.players.scouter;
        player.moves['summon scout'] = w.createAll()['summon scout'];
        player.currentMove = 'summon scout';
        player.mana = 100;
        player.pos = { x: 5, y: 5, direction: w.RIGHT };
    });

    const scouts = () => state.allies.filter((ally) => ally.type === 'scout');
    const press = (key, n = 1) => { for (let i = 0; i < n; i++) client.handle('keydown', key); };
    function cast() {
        press(SPACE);
        assert.strictEqual(scouts().length, 1);
        return scouts()[0];
    }

    it('costs mana, levels up, and is upgraded by hp, duration and cost', () => {
        cast();
        const move = player.moves['summon scout'];
        assert.strictEqual(player.mana, 100 - move.cost);
        assert.strictEqual(move.xp, 1);
        assert.deepStrictEqual(move.upgrades.map((u) => u.attribute), ['hp', 'duration', 'cost']);
    });

    it('takes the movement keys, leaving the body where it was', () => {
        const scout = cast();
        press(RIGHT_KEY, 2);
        press(DOWN_KEY);
        assert.deepStrictEqual([scout.pos.x, scout.pos.y], [7, 6]);
        assert.deepStrictEqual([player.pos.x, player.pos.y], [5, 5]);
    });

    it('casts nothing while scouting', () => {
        cast();
        const mana = player.mana;
        press(SPACE);
        assert.strictEqual(scouts().length, 1);
        assert.strictEqual(player.mana, mana);
    });

    it('is painted for the client, and the player NPC screens stay JSON safe', () => {
        cast();
        engine.tick();
        const painted = JSON.parse(client.last('gameState').args[0]).states[w.SAFE_ROOM];
        assert.strictEqual(painted.players.scouter.scout.hp, 5);
        assert.strictEqual(painted.allies.filter((a) => a.type === 'scout').length, 1);
    });

    function assertBack() {
        assert.strictEqual(player.scout, null);
        assert.strictEqual(scouts().length, 0);
    }

    it('ends on the end key', () => {
        cast();
        press(END);
        assertBack();
        press(DOWN_KEY);
        assert.strictEqual(player.pos.y, 6, 'your own body moves again');
    });

    it('ends when the scout dies', () => {
        const scout = cast();
        scout.takeDamage(scout, 100);
        engine.tick();
        assertBack();
    });

    it('ends when its time is up', () => {
        cast();
        for (let i = 0; i < 150; i++) engine.tick();
        assert.strictEqual(scouts().length, 1);
        engine.tick();
        assertBack();
    });

    it('ends when the body dies', () => {
        cast();
        player.hp = 0;
        engine.tick();
        assertBack();
    });

    it('goes when the player leaves the game', () => {
        cast();
        client.connection.disconnect();
        assert.strictEqual(scouts().length, 0);
    });
});
