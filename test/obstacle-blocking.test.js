'use strict';
// Walls stop enemies and allies that walk toward a target (they don't path around them).
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const { createChaser, createFreezer } = require('../server/enemy.js');
const { createObstacles, createWall } = require('../server/obstacles.js');

const WALL_X = 6;

describe('obstacles stop walking enemies and allies', () => {
    let room;
    beforeEach(() => {
        room = w.rooms[w.BATTLE_ROOM];
        w.resetRoom(room);
        room.enemies = [];
    });

    const wallDownTheMiddle = () => {
        room.obstacles = createObstacles([createWall({ x: WALL_X, y: 0 }, w.createDimensions(1, room.gridsize))]);
    };
    const run = (ticks, check) => { for (let i = 0; i < ticks; i++) { w.tick(); check(); } };

    for (const [name, make] of [['a chaser', createChaser], ['a freezer', createFreezer]]) {
        it(`${name} never enters a wall on its way to a player`, () => {
            wallDownTheMiddle();
            w.addPlayer(room, { x: 19, y: 5 }); // far enough that a freezer walks instead of casting
            const enemy = make(2, 5);
            room.enemies.push(enemy);
            run(300, () => assert.notStrictEqual(enemy.pos.x, WALL_X, 'stepped into the wall'));
            assert.strictEqual(enemy.pos.x, WALL_X - 1, 'got as far as the wall');
        });
    }

    it('the same chaser does reach the player when nothing is in the way', () => {
        w.addPlayer(room, { x: 12, y: 5 });
        const enemy = createChaser(2, 5);
        room.enemies.push(enemy);
        w.tick(300);
        assert.ok(enemy.pos.x > WALL_X, 'walked past where the wall would have been');
    });

    it('an ally stops at a wall too', () => {
        wallDownTheMiddle();
        const { player } = w.addPlayer(room, { x: 2, y: 2 });
        const target = require('../server/enemy.js').createDummy(12, 5);
        target.hp = target.totalHp = 1000;
        room.enemies.push(target);
        const skeleton = w.createSkeleton(player, w.createAll()['summon skeleton'], { x: 2, y: 5, direction: w.RIGHT });
        room.allies.push(skeleton);
        run(300, () => assert.notStrictEqual(skeleton.pos.x, WALL_X, 'stepped into the wall'));
        assert.strictEqual(skeleton.pos.x, WALL_X - 1);
    });

    it('a ghost walks straight through walls', () => {
        wallDownTheMiddle();
        const { player } = w.addPlayer(room, { x: 2, y: 2, moves: ['summon ghost'] });
        const target = require('../server/enemy.js').createDummy(12, 5);
        target.hp = target.totalHp = 1000;
        room.enemies.push(target);
        const ghost = w.createGhost(player, w.createAll()['summon ghost'], { x: 2, y: 5, direction: w.RIGHT });
        room.allies.push(ghost);
        w.tick(300);
        assert.ok(ghost.pos.x > WALL_X, 'went through the wall');
    });
});
