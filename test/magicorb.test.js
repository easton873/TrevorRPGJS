'use strict';
// magicorb: a slow orb that fires a magic bolt every time it moves, turning clockwise.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const { createDummy } = require('../server/enemy.js');
const { createObstacles } = require('../server/obstacles.js');

describe('magic orb', () => {
    let room, id, player;
    const orbs = () => room.projectiles.filter((p) => p.type === 'magicorb');
    const bolts = () => room.projectiles.filter((p) => p.type === 'magicbolt');

    beforeEach(() => {
        room = w.rooms[w.BATTLE_ROOM];
        w.resetRoom(room);
        room.obstacles = createObstacles([]);
        room.enemies = [];
        ({ id, player } = w.addPlayer(room, { x: 3, y: 10, moves: ['magicorb'], current: 'magicorb' }));
        player.moves.magicorb.damage = 5;
        player.moves.magicorb.boltDamage = 0;
    });
    const cast = () => w.shootProjectile(room, id);

    it('is for sale, with upgrades for both the orb and its bolts', () => {
        const move = w.createAll().magicorb;
        assert.strictEqual(move.type, 'projectile');
        const attributes = move.upgrades.map((u) => u.attribute);
        for (const attribute of ['damage', 'range', 'boltDamage', 'boltRange']) {
            assert.ok(attributes.includes(attribute), attribute);
            assert.strictEqual(typeof move[attribute], 'number', attribute + ' is a stat on the move');
        }
    });

    it('moves once every other frame, in the direction it was cast', () => {
        cast();
        const xs = [];
        for (let i = 0; i < 6; i++) { w.tick(); xs.push(orbs()[0].pos.x); }
        assert.deepStrictEqual(xs, [4, 4, 5, 5, 6, 6]);
        assert.strictEqual(orbs()[0].pos.y, 10);
    });

    it('fires a bolt each time it moves: up, right, down, left', () => {
        cast();
        const directions = [];
        for (let i = 1; i <= 8; i++) {
            const shotsBefore = orbs()[0].shots;
            w.tick();
            if (i % 2 === 1) {
                assert.strictEqual(orbs()[0].shots, shotsBefore + 1, 'a bolt on the frame it moved');
                directions.push(bolts()[bolts().length - 1].pos.direction); // the newest bolt is last
            } else {
                assert.strictEqual(orbs()[0].shots, shotsBefore, 'no new bolt on its resting frame');
            }
        }
        assert.deepStrictEqual(directions, [w.UP, w.RIGHT, w.DOWN, w.LEFT]);
    });

    it('its bolts move once every frame', () => {
        cast();
        w.tick();                       // the orb moves to x=4 and fires UP
        const bolt = bolts()[0];
        const y0 = bolt.pos.y;
        w.tick(); w.tick();
        assert.strictEqual(bolt.pos.y, y0 - 2);
    });

    // No special handling: like the area spells it hurts what it overlaps on every collision check
    // (the game makes two a frame), and it rests on each tile for two frames.
    it('damages an enemy on every collision check while it overlaps it, and keeps going', () => {
        const dummy = createDummy(6, 10);
        dummy.hp = dummy.totalHp = 100;
        room.enemies = [dummy];
        cast();
        const hp = [];
        for (let i = 1; i <= 9; i++) { w.tick(); hp.push(dummy.hp); }
        // arrives on the dummy at frame 5 (one check), rests there through frame 6 (two more),
        // and gets one last check at the start of frame 7 before moving on
        assert.deepStrictEqual(hp, [100, 100, 100, 100, 95, 85, 80, 80, 80]);
        assert.strictEqual(orbs().length, 1, 'never used up');
        assert.strictEqual(orbs()[0].pos.x, 8);
    });

    it('its bolts use the bolt stats and level up the orb, not magic bolt', () => {
        player.moves.magicorb.boltDamage = 7;
        const dummy = createDummy(4, 5);   // straight up from where the first (up) bolt is fired
        dummy.hp = dummy.totalHp = 100;
        room.enemies = [dummy];
        cast();
        w.tick(8);
        assert.strictEqual(dummy.hp, 93);
        assert.ok(player.moves.magicorb.xp >= 1, 'orb gained xp');
        assert.strictEqual(player.moves.magicbolt.xp, 0, 'magic bolt did not');
    });

    it('bolt range comes from boltRange and the orb from range', () => {
        player.moves.magicorb.range = 2;
        player.moves.magicorb.boltRange = 3;
        cast();
        w.tick(12);
        assert.strictEqual(orbs().length, 0, 'orb is gone after its range');
        assert.strictEqual(bolts().length, 0, 'bolts are gone too');
    });
});
