'use strict';
// The summoned lich (and mage) shoot as soon as an enemy is lined up with them, whichever way they face, and the bolt starts on
// their own square, so an enemy on the same square is hit too. They don't walk around first.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const { createLich, createMage } = require('../server/allies.js');
const { createChaser } = require('../server/enemy.js');
const { createObstacles } = require('../server/obstacles.js');

describe('the summoned lich', () => {
    let room, player, lich;
    const enemyAt = (x, y) => { const e = createChaser(x, y); e.moveFunc = () => {}; room.enemies.push(e); return e; };
    const act = () => lich.moveFunc(room, lich); // (an ally only acts every few ticks: this is one of its turns)
    const bolts = () => room.projectiles.filter((p) => p.type === 'lichbolt');

    beforeEach(() => {
        room = w.rooms[w.BATTLE_ROOM];
        w.resetRoom(room);
        room.enemies = [];
        room.obstacles = createObstacles([]);
        ({ player } = w.addPlayer(room, { x: 1, y: 1 }));
        const move = w.createAll()['summon lich'];
        lich = createLich(player, move, { x: 10, y: 10, direction: w.UP });
        room.allies.push(lich);
    });

    for (const [side, x, y, face] of [['below', 10, 15, w.UP], ['above', 10, 4, w.DOWN], ['to the left', 4, 10, w.RIGHT], ['to the right', 16, 10, w.LEFT]]) {
        it(`shoots an enemy ${side} it straight away, turning to face it, without walking`, () => {
            enemyAt(x, y);
            lich.pos.direction = face; // facing the wrong way
            act();
            assert.deepStrictEqual([lich.pos.x, lich.pos.y], [10, 10], 'did not walk');
            assert.strictEqual(bolts().length, 1, 'fired');
            assert.notStrictEqual(lich.pos.direction, face, 'turned round');
        });
    }

    it('keeps shooting what it is facing, even if another enemy is closer behind it', () => {
        enemyAt(10, 4);  // 6 up, the way it faces
        enemyAt(10, 12); // 2 down, closer, behind it
        act();
        assert.strictEqual(bolts().length, 1);
        assert.strictEqual(lich.pos.direction, w.UP, 'did not turn away from the one in front');
    });

    it('hits an enemy standing on its own square', () => {
        const enemy = enemyAt(10, 10);
        const hp = enemy.hp;
        act(); w.tick(3, player);
        assert.ok(enemy.hp < hp, 'the bolt starts on the lich\'s square, so it hits');
        assert.deepStrictEqual([lich.pos.x, lich.pos.y], [10, 10]);
    });

    it('still walks toward an enemy that is not lined up, and shoots the closer of two that are', () => {
        enemyAt(14, 13);
        act();
        assert.strictEqual(bolts().length, 0);
        room.enemies = [];
        lich.pos.x = 10; lich.pos.y = 10; // (it walked a step toward the first one)
        const far = enemyAt(10, 18), near = enemyAt(10, 12);
        act();
        assert.strictEqual(bolts().length, 1);
        assert.strictEqual(lich.pos.direction, w.DOWN);
        assert.ok(near && far);
    });

    it('does not shoot an enemy out of range', () => {
        const range = lich.moves.lichbolt.range;
        room.enemies = [];
        enemyAt(10, 10 + range + 1);
        act();
        assert.strictEqual(bolts().length, 0);
    });

    it('the mage shoots the same way', () => {
        room.allies = [];
        const mage = createMage(player, w.createAll()['summon mage']);
        mage.pos = { x: 10, y: 10, direction: w.UP };
        room.allies.push(mage);
        enemyAt(15, 10);
        mage.moveFunc(room, mage);
        assert.deepStrictEqual([mage.pos.x, mage.pos.y], [10, 10]);
        assert.strictEqual(room.projectiles.filter((p) => p.type === 'magicbolt').length, 1);
        assert.strictEqual(mage.pos.direction, w.RIGHT);
    });
});
