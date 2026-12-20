'use strict';
// Chasing shooters fire whatever spell they are given; the orb and lightning rooms use them.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const e = require('../server/enemy.js');
const { createObstacles } = require('../server/obstacles.js');

const states = w.rooms;
// found now, before other tests change the rooms
const roomWith = (name) => states.findIndex((s) => !s.spawner && s.enemies.some((en) => en.moves && en.moves[name]));
const orbIndex = roomWith('magicorb');
const lightningIndex = roomWith('lightning');
const kamikazeIndex = states.findIndex((s) => !s.spawner && s.enemies.some((en) => en.moveFunc && en.moveFunc.name === 'kamakazeMove'));
const doorTo = (room, dest) => room.friends.find((f) => f.type === 'door' && f.destination === dest);

describe('spell chasers', () => {
    let room;
    beforeEach(() => {
        room = w.rooms[w.BATTLE_ROOM];
        w.resetRoom(room);
        room.enemies = [];
        room.obstacles = createObstacles([]);
    });

    const cases = [
        ['magicorb', e.createMagicOrbShooter], ['lichbolt', e.createLichBoltShooter],
        ['lightning', e.createLightningShooter], ['siphon health', e.createSiphonShooter],
    ];
    for (const [spell, make] of cases) {
        it(`the ${spell} shooter chases, then hurts you with ${spell}`, () => {
            const { player } = w.addPlayer(room, { x: 10, y: 16 });
            const shooter = make(10, 4);
            assert.strictEqual(shooter.currentMove, spell);
            assert.ok(shooter.moves[spell]);
            room.enemies.push(shooter);
            const hp = player.hp;
            w.tick(120, player);
            assert.ok(player.hp < hp, `${spell} did damage`);
        });
    }

    it('has the health it was given: orb 12, siphon health 12, lightning 10, lichbolt 8', () => {
        assert.strictEqual(e.createMagicOrbShooter(1, 1).hp, 12);
        assert.strictEqual(e.createSiphonShooter(1, 1).hp, 12);
        assert.strictEqual(e.createLightningShooter(1, 1).hp, 10);
        assert.strictEqual(e.createLichBoltShooter(1, 1).hp, 8);
        assert.strictEqual(e.createChasingShooter(1, 1).hp, 7, 'the plain chasing shooter is unchanged');
    });

    it('createSpellChaser takes any spell, and the plain chasing shooter still fires magic bolts', () => {
        assert.strictEqual(e.createChasingShooter(1, 1).currentMove, 'magicbolt');
        const { createFireball } = require('../server/moves.js');
        assert.strictEqual(e.createSpellChaser(1, 1, createFireball(1, 10), '#FFFFFF').currentMove, 'fireball');
    });
});

describe('orb and lightning rooms', () => {
    it('the orb room (3 orb + 3 lichbolt shooters) is north of the kamikaze room', () => {
        const fresh = states[orbIndex].enemiesFunc();
        assert.strictEqual(states[orbIndex].gridsize, 20);
        assert.strictEqual(fresh.filter((en) => en.moves.magicorb).length, 3);
        assert.strictEqual(fresh.filter((en) => en.moves.lichbolt).length, 3);
        assert.strictEqual(fresh.length, 6);
        assert.ok(doorTo(states[kamikazeIndex], orbIndex) && doorTo(states[orbIndex], kamikazeIndex));
    });

    it('the lightning room (2 lightning + 3 siphon health shooters) is north of the orb room', () => {
        const fresh = states[lightningIndex].enemiesFunc();
        assert.strictEqual(states[lightningIndex].gridsize, 20);
        assert.strictEqual(fresh.filter((en) => en.moves.lightning).length, 2);
        assert.strictEqual(fresh.filter((en) => en.moves['siphon health']).length, 3);
        assert.strictEqual(fresh.length, 5);
        assert.ok(doorTo(states[orbIndex], lightningIndex) && doorTo(states[lightningIndex], orbIndex));
    });

    it('the orb room has two walls dividing it into thirds, 2 squares short of both the top and the bottom wall', () => {
        const walls = states[orbIndex].obstaclesFunc().content;
        assert.strictEqual(walls.length, 2);
        assert.deepStrictEqual(walls.map((o) => o.pos.x).sort((a, b) => a - b), [6, 13]);
        for (const o of walls) {
            assert.ok(o.unpassable);
            assert.strictEqual(o.dimensions.x, 1, 'one thick');
            assert.strictEqual(o.pos.y + o.dimensions.y, 18, 'leaves 2 squares at the bottom');
            assert.strictEqual(o.pos.y, 2, 'leaves 2 squares at the top');
        }
    });

    it('the lightning room has a 2 thick border of lava, with a break in the middle of every side', () => {
        const room = states[lightningIndex];
        const lava = room.obstaclesFunc().content;
        assert.ok(lava.every((o) => o.image === 'fire'));
        const lit = (x, y) => lava.some((o) => x >= o.pos.x && x < o.pos.x + o.dimensions.x && y >= o.pos.y && y < o.pos.y + o.dimensions.y);
        const door = room.friends.find((f) => f.entrance);
        for (let x = 0; x < 20; x++) {
            for (let y = 0; y < 20; y++) {
                const edge = x < 2 || x > 17 || y < 2 || y > 17;
                const doorBreak = ((x == 9 || x == 10) && (y < 2 || y > 17)) || ((y == 9 || y == 10) && (x < 2 || x > 17));
                assert.strictEqual(lit(x, y), edge && !doorBreak, `square ${x},${y}`);
            }
        }
        assert.ok(!lit(door.pos.x, door.pos.y) && !lit(door.pos.x + 1, door.pos.y - 1), 'you can walk in from the door');
        for (const en of room.enemiesFunc()) {
            assert.ok(!lit(en.pos.x, en.pos.y), 'nobody starts in the lava');
        }
    });
});
