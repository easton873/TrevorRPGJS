'use strict';
// Decoy and invincible decoy: a copy of the caster that runs straight off the way they face and
// draws enemies. The plain one dies when its health is spent; the invincible one never does.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');

const battle = () => w.rooms[w.BATTLE_ROOM];

describe('decoys', () => {
    let state, id, player;
    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        state = battle();
        ({ id, player } = w.addPlayer(state, { moves: ['decoy', 'invincible decoy'], x: 3, y: 3, direction: w.RIGHT }));
    });

    function cast(name) {
        player.currentMove = name;
        w.shootProjectile(state, id);
        return state.allies[state.allies.length - 1];
    }

    it('appears on the caster, looking like them, and enemies can see it', () => {
        const decoy = cast('decoy');
        assert.ok(decoy);
        assert.deepStrictEqual([decoy.pos.x, decoy.pos.y], [3, 3]);
        assert.strictEqual(decoy.image, 'hero');
        assert.strictEqual(decoy.color, player.color, 'wears the caster\'s color');
        assert.notStrictEqual(decoy.transparent, true);
        assert.strictEqual(decoy.hp, player.moves.decoy.hp);
        assert.strictEqual(player.moves.decoy.hp, 20);
        assert.strictEqual(player.moves.decoy.cost, 3);
        assert.strictEqual(player.moves['invincible decoy'].cost, 8);
        assert.strictEqual(player.moves.decoy.duration, 10);
        assert.strictEqual(player.moves['invincible decoy'].duration, 10);
        assert.strictEqual(player.moves.decoy.upgrades.find((u) => u.attribute === 'hp').amount, 5, 'five health per upgrade');
    });

    for (const [name, direction, axis, sign] of [['right', w.RIGHT, 'x', 1], ['left', w.LEFT, 'x', -1], ['up', w.UP, 'y', -1], ['down', w.DOWN, 'y', 1]]) {
        it('runs straight ' + name + ' when the caster faces ' + name, () => {
            player.pos = { x: 5, y: 5, direction };
            const decoy = cast('decoy');
            const other = axis === 'x' ? 'y' : 'x';
            w.tick(6, player);
            assert.ok((decoy.pos[axis] - 5) * sign >= 2, 'it moved away: ' + JSON.stringify(decoy.pos));
            assert.strictEqual(decoy.pos[other], 5, 'in a straight line');
            assert.strictEqual(decoy.pos.direction, direction);
        });
    }

    it('stops at the edge of the room instead of leaving it', () => {
        player.pos = { x: 1, y: 3, direction: w.LEFT };
        const decoy = cast('decoy');
        w.tick(6, player);
        assert.strictEqual(decoy.pos.x, 0);
        assert.ok(state.allies.includes(decoy), 'still there');
    });

    it('stops at a wall', () => {
        // the first battle room has a wall along y = 10 from x = 7 to 13
        player.pos = { x: 9, y: 8, direction: w.DOWN };
        const decoy = cast('decoy');
        w.tick(6, player);
        assert.strictEqual(decoy.pos.y, 9);
    });

    it('dies once it has been hit as many times as it has health', () => {
        const decoy = cast('decoy');
        const hits = decoy.hp;
        for (let i = 0; i < hits - 1; i++) decoy.takeDamage(decoy, 1);
        w.tick(1, player);
        assert.ok(state.allies.includes(decoy), 'one hit of health left');
        decoy.takeDamage(decoy, 1);
        w.tick(1, player);
        assert.ok(!state.allies.includes(decoy), 'gone');
    });

    it('the invincible one shrugs off any damage', () => {
        const decoy = cast('invincible decoy');
        const hp = decoy.hp;
        for (let i = 0; i < 50; i++) decoy.takeDamage(decoy, 1000);
        w.tick(5, player);
        assert.ok(state.allies.includes(decoy));
        assert.strictEqual(decoy.hp, hp);
    });

    it('both go away when their time is up', () => {
        const plain = cast('decoy');
        const tough = cast('invincible decoy');
        w.tick(player.moves.decoy.duration + 5, player);
        assert.ok(!state.allies.includes(plain));
        assert.ok(!state.allies.includes(tough));
    });

    it('each hit levels the spell up', () => {
        const decoy = cast('decoy');
        const before = player.moves.decoy.xp;
        decoy.takeDamage(decoy, 1);
        assert.strictEqual(player.moves.decoy.xp, before + 1);
    });

    it('an enemy next to the decoy attacks it', () => {
        player.pos = { x: 3, y: 3, direction: w.LEFT }; // runs into the corner, away from the enemy
        const decoy = cast('invincible decoy');
        const enemy = w.placeEnemy(state, 14, 14);
        enemy.hp = enemy.totalHp = 1000;
        w.tick(1, player);
        decoy.pos.x = 1; decoy.pos.y = 3;
        player.pos = { x: 15, y: 15, direction: w.LEFT };
        enemy.pos.x = 2; enemy.pos.y = 3;
        let hit = false;
        const real = decoy.takeDamage;
        decoy.takeDamage = (e, d) => { if (d > 0) hit = true; return real(e, d); };
        w.tick(15, player);
        assert.ok(hit, 'the enemy went for the decoy');
    });
});
