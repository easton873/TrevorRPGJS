'use strict';
// The bank runner: a hire who takes your gold to the bank, and keeps himself out of trouble until then.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const { HIRES, movePartyToRoom } = require('../server/allies.js');
const { runnerMove } = require('../server/runner.js');
const { createWall, createLava, addObstacle } = require('../server/obstacles.js');
const { BAD, GOOD } = require('../server/constants.js');

describe('bank runner', () => {
    let engine, client, p, town, field;
    const ask = (...args) => client.handle('npc', ...args);
    const atHirer = (gold) => { p.npc = town.friends.find((f) => f.type === 'hirer'); p.gold = gold; };
    const hire = () => { atHirer(HIRES.runner.cost); ask('hire', 'runner'); return p.party[0]; };

    // walk the player and party into a battle room
    const goOut = () => {
        field = w.rooms[w.BATTLE_ROOM];
        field.players.cl = p;
        engine.game.clientRooms.cl = w.BATTLE_ROOM;
        movePartyToRoom(p, town, field);
        delete town.players.cl;
    };

    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        engine = w.createEngine();
        client = w.connect(engine, 'cl');
        client.joinTown('#00ff00', 'Tester', 0);
        town = w.rooms[w.SAFE_ROOM];
        p = town.players.cl;
        p.pos.x = 10;
        p.pos.y = 12;
    });

    it('is hired at the hirer for 50 gold, and you can have more than one', () => {
        assert.strictEqual(HIRES.runner.cost, 50);
        assert.strictEqual(hire().type, 'runner');
        atHirer(80);
        ask('hire', 'runner');
        assert.strictEqual(p.party.length, 2);
        assert.strictEqual(p.gold, 30);
    });

    it('sends one runner at a time, the nearest, even when two share a square', () => {
        const first = hire();
        hire();
        const second = p.party[1];
        goOut();
        field.enemies.length = 0;
        p.gold = 10;
        w.tick();
        assert.strictEqual(p.npc.pos, first.pos, 'both on your square: the first one');
        ask('sendRunner');
        assert.deepStrictEqual(p.party, [second]);
        assert.deepStrictEqual([p.gold, p.savings], [0, 10]);

        p.gold = 5;
        w.tick();
        assert.strictEqual(p.npc.pos, second.pos);
        ask('sendRunner');
        assert.strictEqual(p.party.length, 0);
        assert.deepStrictEqual([p.savings, p.away.length], [15, 2]);
    });

    it('takes your gold to the bank from out in the field, and is back when you are', () => {
        const runner = hire();
        runner.hp = 7;
        goOut();
        p.gold = 80;
        ask('sendRunner');
        assert.deepStrictEqual([p.gold, p.savings], [0, 80]);
        assert.strictEqual(p.party.length, 0);
        assert.ok(!field.allies.includes(runner));
        assert.deepStrictEqual(p.roster, ['runner'], 'keeps his place in the party');
        w.tick(3);
        assert.strictEqual(p.party.length, 0, 'still away');

        p.gold = 25; // earned after he left: still at risk
        p.hp = 0;
        client.handle('death', w.SAFE_ROOM);
        assert.deepStrictEqual([p.gold, p.savings], [0, 80]);
        w.tick();
        assert.strictEqual(p.party.length, 1);
        assert.strictEqual(p.party[0].hp, 7);
        assert.ok(town.allies.includes(p.party[0]));
        assert.strictEqual(p.away.length, 0);
    });

    it('stays with you if you send him in a safe place', () => {
        const runner = hire();
        p.gold = 30;
        ask('sendRunner');
        assert.deepStrictEqual([p.gold, p.savings], [0, 30]);
        assert.strictEqual(p.party[0], runner);
    });

    it('can only be sent by a living player with gold, who is near him', () => {
        const runner = hire();
        goOut();
        ask('sendRunner'); // no gold
        assert.strictEqual(p.party.length, 1);
        p.gold = 50;
        runner.pos.x = p.pos.x + 6;
        ask('sendRunner');
        assert.strictEqual(p.gold, 50);
        runner.pos.x = p.pos.x;
        p.hp = 0;
        ask('sendRunner');
        assert.deepStrictEqual([p.gold, p.savings], [50, 0]);
    });

    it('offers to talk when you stand next to him', () => {
        const runner = hire();
        goOut();
        field.enemies.length = 0;
        w.tick();
        assert.strictEqual(p.npc && p.npc.type, 'runner');
        client.handle('keydown', 72);
        assert.strictEqual(client.last('npcTransaction').args[0].npc.type, 'runner');
        runner.pos.x = p.pos.x + 2;
        runner.counter = 0;
        w.tick();
        assert.strictEqual(p.npc, null);
    });

    describe('movement', () => {
        let state, owner, ally;
        const enemyAt = (x, y) => { state.enemies.push({ pos: { x, y } }); };
        const shotAt = (x, y, direction, extra) => state.projectiles.push(
            Object.assign({ pos: { x, y, direction }, targetTeam: GOOD, shooter: BAD, damage: 1, range: 10 }, extra));
        const step = () => runnerMove(state, ally);
        const at = () => [ally.pos.x, ally.pos.y];

        beforeEach(() => {
            state = { gridsize: 20, enemies: [], projectiles: [], obstacles: town.obstaclesFunc() };
            for (const obstacle of state.obstacles.content.slice()) require('../server/obstacles.js').removeObstacle(state, obstacle);
            owner = { pos: { x: 10, y: 10 } };
            ally = { pos: { x: 10, y: 11, direction: w.DOWN }, summoner: owner, counter: 0 };
        });

        it('stays put near you when nothing is going on', () => {
            step();
            assert.deepStrictEqual(at(), [10, 11]);
        });

        it('follows when you get ahead', () => {
            owner.pos.y = 5;
            step();
            assert.deepStrictEqual(at(), [10, 10]);
        });

        it('side steps a shot that is close, but not one still far off or going away', () => {
            shotAt(5, 11, w.RIGHT);
            shotAt(12, 11, w.RIGHT);
            step();
            assert.deepStrictEqual(at(), [10, 11]);
            shotAt(8, 11, w.RIGHT);
            step();
            assert.strictEqual(ally.pos.x, 10);
            assert.notStrictEqual(ally.pos.y, 11);
        });

        it('pays no attention to a heal from his own side', () => {
            shotAt(8, 11, w.RIGHT, { shooter: { team: GOOD }, damage: -3 });
            step();
            assert.deepStrictEqual(at(), [10, 11]);
        });

        it('side steps away from a wall and from lava', () => {
            addObstacle(state, createWall({ x: 10, y: 10 }, { x: 1, y: 1 }));
            shotAt(8, 11, w.RIGHT);
            step();
            assert.deepStrictEqual(at(), [10, 12]);
            ally.pos.y = 11;
            addObstacle(state, createLava({ x: 10, y: 12 }, { x: 1, y: 1 }));
            step();
            assert.deepStrictEqual(at(), [10, 11], 'nowhere to go');
        });

        it('hides from an enemy: gets out of its line of fire without leaving you', () => {
            enemyAt(10, 16);
            for (let i = 0; i < 6; i++) step();
            assert.notStrictEqual(ally.pos.x, 10);
            assert.notStrictEqual(ally.pos.y, 16);
            assert.ok(ally.pos.y <= 10, 'on the far side of you');
            assert.ok(Math.hypot(ally.pos.x - 10, ally.pos.y - 10) <= 2);
        });
    });
});
