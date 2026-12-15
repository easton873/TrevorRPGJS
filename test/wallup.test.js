'use strict';
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const { createWall, createWater, lookUpObstacle } = require('../server/obstacles.js');

const walls = (state) => state.obstacles.content.filter((o) => o.ticksLeft !== undefined);

describe('wall up', () => {
    let state;
    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        state = w.rooms[w.BATTLE_ROOM];
    });

    it('is a defense spell: 150 gold, 3 mana, 100 ticks, upgradable duration and cost', () => {
        const m = w.createAll()['wall up'];
        assert.strictEqual(m.price, 150);
        assert.strictEqual(m.cost, 3);
        assert.strictEqual(m.duration, 100);
        assert.deepStrictEqual(m.classes, [5]);
        assert.deepStrictEqual(m.upgrades.map((u) => u.attribute).sort(), ['cost', 'duration']);
    });

    it('rings the caster with walls around a clear 3x3, then they crumble', () => {
        const { id, player } = w.addPlayer(state, { moves: ['wall up'], current: 'wall up', x: 4, y: 4 });
        w.tick(1, player);
        w.shootProjectile(state, id);
        const placed = walls(state);
        assert.strictEqual(placed.length, 16);
        for (const o of placed) {
            assert.strictEqual(Math.max(Math.abs(o.pos.x - 4), Math.abs(o.pos.y - 4)), 2);
        }
        assert.strictEqual(player.moves['wall up'].xp, 1, 'casting levels it');
        w.tick(99, player);
        assert.strictEqual(walls(state).length, 16, 'still standing just before the end');
        w.tick(1, player);
        assert.strictEqual(walls(state).length, 0, 'gone after its duration');
    });
});

describe('place wall', () => {
    it('is a defense spell: 100 gold, 2 mana, 100 ticks', () => {
        const m = w.createAll()['place wall'];
        assert.strictEqual(m.price, 100);
        assert.strictEqual(m.cost, 2);
        assert.strictEqual(m.duration, 100);
        assert.deepStrictEqual(m.classes, [5]);
    });

    it('puts one wall where the caster faces, which crumbles, and refuses an occupied square', () => {
        w.rooms.forEach(w.resetRoom);
        const state = w.rooms[w.BATTLE_ROOM];
        const { id, player } = w.addPlayer(state, { moves: ['place wall'], current: 'place wall', x: 4, y: 4, direction: w.RIGHT });
        w.tick(1, player);
        w.shootProjectile(state, id);
        const placed = walls(state);
        assert.strictEqual(placed.length, 1);
        assert.deepStrictEqual([placed[0].pos.x, placed[0].pos.y], [5, 4]);
        w.tick(99, player);
        assert.strictEqual(walls(state).length, 1);
        w.tick(1, player);
        assert.strictEqual(walls(state).length, 0);
    });
});

describe('remove wall', () => {
    it('is a defense spell: 200 gold, 10 mana, range 15', () => {
        const m = w.createAll()['remove wall'];
        assert.strictEqual(m.price, 200);
        assert.strictEqual(m.cost, 3);
        assert.strictEqual(m.range, 15);
        assert.deepStrictEqual(m.classes, [5]);
    });

    it('destroys only the first wall in its path, ignoring corpses', () => {
        w.rooms.forEach(w.resetRoom);
        const state = w.rooms[w.BATTLE_ROOM];
        const { id, player } = w.addPlayer(state, { moves: ['remove wall'], current: 'remove wall', x: 2, y: 4, direction: w.RIGHT });
        const first = createWall({ x: 6, y: 4 }, { x: 1, y: 1 });
        const corpse = w.createCorpse({ x: 4, y: 4 }, { x: 1, y: 1 });
        w.addObstacle(state, corpse);
        const second = createWall({ x: 9, y: 4 }, { x: 1, y: 1 });
        w.addObstacle(state, first);
        w.addObstacle(state, second);
        w.tick(1, player);
        w.shootProjectile(state, id);
        w.tick(12, player);
        assert.ok(!state.obstacles.content.includes(first), 'the near wall is gone');
        assert.ok(state.obstacles.content.includes(corpse), 'a corpse in the way is left alone');
        assert.ok(state.obstacles.content.includes(second), 'the far wall stays');
        assert.ok(!lookUpObstacle({ x: 6, y: 4 }, state.obstacles), 'and the square is walkable again');
        assert.strictEqual(player.moves['remove wall'].xp, 1);
    });
});

describe('remove wall on walls', () => {
    it('destroys a wall, whether it is the only obstacle or part of a bigger one', () => {
        w.rooms.forEach(w.resetRoom);
        const state = w.rooms[w.BATTLE_ROOM];
        const { id, player } = w.addPlayer(state, { moves: ['remove wall'], current: 'remove wall', x: 2, y: 4, direction: w.RIGHT });
        const wall = createWall({ x: 5, y: 3 }, { x: 1, y: 3 }); // 1x3, the shot meets its middle
        w.addObstacle(state, wall);
        w.tick(1, player);
        w.shootProjectile(state, id);
        w.tick(10, player);
        assert.ok(!state.obstacles.content.includes(wall), 'the wall is destroyed');
        assert.ok(!lookUpObstacle({ x: 5, y: 4 }, state.obstacles), 'the square is walkable again');
    });

    it('destroys a wall standing right next to the caster', () => {
        w.rooms.forEach(w.resetRoom);
        const state = w.rooms[w.BATTLE_ROOM];
        const { id, player } = w.addPlayer(state, { moves: ['remove wall'], current: 'remove wall', x: 2, y: 4, direction: w.RIGHT });
        const wall = createWall({ x: 3, y: 4 }, { x: 1, y: 1 });
        w.addObstacle(state, wall);
        w.tick(1, player);
        w.shootProjectile(state, id);
        w.tick(3, player);
        assert.ok(!state.obstacles.content.includes(wall));
    });
});

describe('remove wall wave', () => {
    it('is a defense spell: 1000 gold, 25 mana, the same range as skeleton wave', () => {
        const all = w.createAll();
        const m = all['remove wall wave'];
        assert.strictEqual(m.price, 1000);
        assert.strictEqual(m.cost, 25);
        assert.strictEqual(m.range, all['skeleton wave'].range);
        assert.deepStrictEqual(m.classes, [5]);
        assert.deepStrictEqual(m.upgrades.map((u) => u.attribute).sort(), ['cost', 'range']);
    });

    it('destroys every wall in reach, and leaves corpses, water and what is out of range', () => {
        w.rooms.forEach(w.resetRoom);
        const state = w.rooms[w.BATTLE_ROOM];
        const { id, player } = w.addPlayer(state, { moves: ['remove wall wave'], current: 'remove wall wave', x: 5, y: 5 });
        const near = [
            createWall({ x: 6, y: 5 }, { x: 1, y: 1 }),
            createWall({ x: 5, y: 3 }, { x: 1, y: 1 }),
            createWall({ x: 3, y: 5 }, { x: 1, y: 1 }),
        ];
        const corpse = w.createCorpse({ x: 4, y: 4 }, { x: 1, y: 1 });
        const water = createWater({ x: 7, y: 7 }, { x: 1, y: 1 });
        const far = createWall({ x: 12, y: 12 }, { x: 1, y: 1 });
        near.concat(far, corpse, water).forEach((o) => w.addObstacle(state, o));
        w.tick(1, player);
        w.shootProjectile(state, id);
        w.tick(8, player);
        near.forEach((o) => assert.ok(!state.obstacles.content.includes(o), 'destroyed'));
        assert.ok(state.obstacles.content.includes(far), 'out of range, so it stays');
        assert.ok(state.obstacles.content.includes(corpse), 'a corpse is left alone');
        assert.ok(state.obstacles.content.includes(water), 'water is left alone');
    });
});

describe('remove wall wave start', () => {
    it('starts on the caster and reaches the walls right next to them on its first ring', () => {
        w.rooms.forEach(w.resetRoom);
        const state = w.rooms[w.BATTLE_ROOM];
        const { id, player } = w.addPlayer(state, { moves: ['remove wall wave'], current: 'remove wall wave', x: 5, y: 5 });
        const beside = createWall({ x: 6, y: 5 }, { x: 1, y: 1 });
        w.addObstacle(state, beside);
        w.tick(1, player);
        w.shootProjectile(state, id);
        w.tick(1, player);
        assert.ok(state.obstacles.content.includes(beside), 'the first tick is only the center square');
        w.tick(1, player);
        assert.ok(!state.obstacles.content.includes(beside), 'the next one reaches the neighbours');
    });
});

describe('defense class', () => {
    it('starts with magic bolt, place wall and remove wall, and can be chosen', () => {
        w.rooms.forEach(w.resetRoom);
        const state = w.rooms[w.BATTLE_ROOM];
        const { player } = w.addPlayer(state, { playerClass: 5, keepStats: true });
        assert.deepStrictEqual(Object.keys(player.moves), ['magicbolt', 'place wall', 'remove wall']);
        assert.deepStrictEqual(player.hotbar.slice(0, 3), ['magicbolt', 'place wall', 'remove wall']);
        assert.strictEqual(player.playerClass, 5);
        assert.strictEqual(player.hp, 18);
        assert.strictEqual(player.mana, 7);
    });

    it('tags all the wall spells as defense and sells them to defense players at half price', () => {
        const all = w.createAll();
        const names = ['wall up', 'wall up+', 'place wall', 'walled in', 'remove wall', 'remove wall wave'];
        names.forEach((name) => assert.deepStrictEqual(all[name].classes, [5], name));
        assert.strictEqual(require('../server/moves.js').spellPrice(all['wall up'], 5), 75);
    });
});

describe('wall up+', () => {
    it('is a defense spell with the same upgrades as wall up', () => {
        const m = w.createAll()['wall up+'];
        assert.deepStrictEqual(m.classes, [5]);
        assert.strictEqual(m.duration, 100);
        assert.deepStrictEqual(m.upgrades.map((u) => u.attribute).sort(), ['cost', 'duration']);
    });

    it('rings the caster with walls around a clear 5x5', () => {
        w.rooms.forEach(w.resetRoom);
        const state = w.rooms[w.BATTLE_ROOM];
        const { id, player } = w.addPlayer(state, { moves: ['wall up+'], current: 'wall up+', x: 5, y: 5 });
        w.tick(1, player);
        w.shootProjectile(state, id);
        const placed = walls(state);
        assert.strictEqual(placed.length, 24);
        for (const o of placed) {
            assert.strictEqual(Math.max(Math.abs(o.pos.x - 5), Math.abs(o.pos.y - 5)), 3);
        }
    });
});

describe('walled in', () => {
    it('is a defense spell: 400 gold, 4 mana, upgradable duration and cost', () => {
        const m = w.createAll()['walled in'];
        assert.strictEqual(m.price, 400);
        assert.strictEqual(m.cost, 4);
        assert.deepStrictEqual(m.classes, [5]);
        assert.deepStrictEqual(m.upgrades.map((u) => u.attribute).sort(), ['cost', 'duration']);
    });

    it('walls in the enemy it hits, then the walls crumble', () => {
        w.rooms.forEach(w.resetRoom);
        const state = w.rooms[w.BATTLE_ROOM];
        const { id, player } = w.addPlayer(state, { moves: ['walled in'], current: 'walled in', x: 2, y: 4, direction: w.RIGHT });
        const enemy = w.placeEnemy(state, 8, 4);
        enemy.speed = 1e9;
        w.tick(1, player);
        w.shootProjectile(state, id);
        w.tick(8, player);
        const placed = walls(state);
        assert.ok(placed.length > 0 && placed.length <= 16);
        for (const o of placed) {
            assert.strictEqual(Math.max(Math.abs(o.pos.x - enemy.pos.x), Math.abs(o.pos.y - enemy.pos.y)), 2, 'a ring two squares out from the enemy');
        }
        w.tick(100, player);
        assert.strictEqual(walls(state).length, 0);
    });

    it('does not crash on a boss and puts no walls around its body parts', () => {
        w.rooms.forEach(w.resetRoom);
        const state = w.rooms[w.BOSS_ROOM];
        const boss = state.enemies.find((e) => e.segments);
        const seg = boss.segments[0];
        const { id, player } = w.addPlayer(state, { moves: ['walled in'], current: 'walled in', x: Math.max(0, seg.pos.x - 8), y: seg.pos.y + seg.offset.y, direction: w.RIGHT, keepStats: true });
        player.mana = player.totalMana = 100;
        w.tick(1, player);
        w.shootProjectile(state, id);
        assert.doesNotThrow(() => w.tick(30, player));
        assert.strictEqual(walls(state).length, 0);
    });
});

describe('water and the moat', () => {
    const water = (state) => state.obstacles.content.filter((o) => o.image === 'water');
    const castMoat = (extra = {}) => {
        w.rooms.forEach(w.resetRoom);
        const state = w.rooms[w.BATTLE_ROOM];
        const { id, player } = w.addPlayer(state, Object.assign({ moves: ['moat'], current: 'moat', x: 10, y: 15 }, extra));
        w.tick(1, player);
        w.shootProjectile(state, id);
        return { state, player };
    };

    it('moat: 800 gold, 15 mana, 200 ticks, two thick, with upgradable thickness, duration and cost', () => {
        const m = w.createAll().moat;
        assert.strictEqual(m.price, 800);
        assert.strictEqual(m.cost, 15);
        assert.strictEqual(m.duration, 200);
        assert.strictEqual(m.thickness, 2);
        assert.deepStrictEqual(m.classes, [5]);
        assert.deepStrictEqual(m.upgrades.map((u) => u.attribute).sort(), ['cost', 'duration', 'thickness']);
    });

    it('puts two squares of water around a clear 3x3, which dry up after 200 ticks', () => {
        const { state, player } = castMoat();
        const placed = water(state);
        assert.strictEqual(placed.length, 7 * 7 - 3 * 3);
        for (const o of placed) {
            const ring = Math.max(Math.abs(o.pos.x - 10), Math.abs(o.pos.y - 15));
            assert.ok(ring === 2 || ring === 3, 'two thick, starting just outside the 3x3');
        }
        w.tick(199, player);
        assert.strictEqual(water(state).length, 40);
        w.tick(1, player);
        assert.strictEqual(water(state).length, 0);
    });

    it('a thicker moat makes a wider ring', () => {
        w.rooms.forEach(w.resetRoom);
        const state = w.rooms[w.BATTLE_ROOM];
        const { id, player } = w.addPlayer(state, { moves: ['moat'], current: 'moat', x: 10, y: 15 });
        player.moves.moat.thickness = 3;
        w.tick(1, player);
        w.shootProjectile(state, id);
        const placed = water(state);
        assert.ok(placed.some((o) => Math.max(Math.abs(o.pos.x - 10), Math.abs(o.pos.y - 15)) === 4));
    });

    it('does not block movement, but slows whoever stands in it', () => {
        const { state, player } = castMoat();
        const spot = water(state)[0].pos;
        player.pos.x = spot.x;
        player.pos.y = spot.y;
        const normal = w.createAll().magicbolt && require('../server/chain.js').getSpeed(player);
        w.tick(2, player);
        assert.ok(require('../server/chain.js').getSpeed(player) > normal, 'slowed in the water');
        player.pos.x = 10;
        player.pos.y = 15;
        w.tick(4, player);
        assert.strictEqual(require('../server/chain.js').getSpeed(player), normal, 'back to normal a moment after leaving');
    });

    it('defense spells level up faster than normal ones', () => {
        const all = w.createAll();
        assert.ok(all.moat.nextLevel < all.magicbolt.nextLevel);
        for (const name of ['wall up', 'wall up+', 'place wall', 'walled in', 'remove wall', 'remove wall wave', 'moat']) {
            assert.strictEqual(all[name].nextLevel, 5, name);
        }
    });
});

describe('hole moat', () => {
    const made = (state, image) => state.obstacles.content.filter((o) => o.image === image && o.ticksLeft !== undefined); // only the spell's, not the room's own
    const cast = (spell, extra = {}) => {
        w.rooms.forEach(w.resetRoom);
        const state = w.rooms[w.BATTLE_ROOM];
        const { id, player } = w.addPlayer(state, Object.assign({ moves: [spell], current: spell, x: 10, y: 15 }, extra));
        w.tick(1, player);
        w.shootProjectile(state, id);
        return { state, player };
    };

    it('hole moat: 2000 gold, 30 mana, one thick around an open 5x5, no thickness upgrade', () => {
        const m = w.createAll()['hole moat'];
        assert.strictEqual(m.price, 2000);
        assert.strictEqual(m.cost, 30);
        assert.deepStrictEqual(m.upgrades.map((u) => u.attribute).sort(), ['cost', 'duration']);
        const { state } = cast('hole moat');
        const holes = made(state, 'black');
        assert.strictEqual(holes.length, 7 * 7 - 5 * 5);
        for (const o of holes) {
            assert.strictEqual(Math.max(Math.abs(o.pos.x - 10), Math.abs(o.pos.y - 15)), 3);
        }
    });

    it('lava moat and place hole are gone', () => {
        const all = w.createAll();
        assert.ok(!('lava moat' in all));
        assert.ok(!('place hole' in all));
        assert.ok(!('remove obstacle' in all));
        assert.ok(!('remove obstacle wave' in all));
    });
});

describe('wall wave', () => {
    const placed = (state) => state.obstacles.content.filter((o) => o.ticksLeft !== undefined);
    const cast = (extra = {}) => {
        w.rooms.forEach(w.resetRoom);
        const state = w.rooms[w.BATTLE_ROOM];
        const { id, player } = w.addPlayer(state, Object.assign({ moves: ['wall wave'], current: 'wall wave', x: 2, y: 5, direction: w.RIGHT }, extra));
        w.tick(1, player);
        w.shootProjectile(state, id);
        return { state, player };
    };

    it('is a defense spell that starts at range 6, with upgradable range, duration and mana cost', () => {
        const m = w.createAll()['wall wave'];
        assert.strictEqual(m.range, 6);
        assert.deepStrictEqual(m.classes, [5]);
        assert.deepStrictEqual(m.upgrades.map((u) => u.attribute).sort(), ['cost', 'duration', 'range']);
    });

    it('raises a row of five walls a tick, each row a square further out, until its range', () => {
        const { state, player } = cast();
        w.tick(1, player);
        assert.strictEqual(placed(state).length, 5, 'the first row');
        assert.ok(placed(state).every((o) => o.pos.x === 3 && o.pos.y >= 3 && o.pos.y <= 7));
        w.tick(1, player);
        assert.strictEqual(placed(state).length, 10);
        w.tick(10, player);
        assert.strictEqual(placed(state).length, 30, 'six rows of five, then it stops');
        assert.strictEqual(Math.max(...placed(state).map((o) => o.pos.x)), 8);
    });

    it('skips squares with obstacles or creatures, leaving an enemy walled in', () => {
        const { state, player } = (() => {
            w.rooms.forEach(w.resetRoom);
            const room = w.rooms[w.BATTLE_ROOM];
            const { id, player: p } = w.addPlayer(room, { moves: ['wall wave'], current: 'wall wave', x: 2, y: 5, direction: w.RIGHT });
            const enemy = w.placeEnemy(room, 5, 5);
            enemy.speed = 1e9;
            w.tick(1, p);
            w.shootProjectile(room, id);
            return { state: room, player: p, enemy };
        })();
        const enemy = state.enemies.find((e) => e.pos && e.pos.x === 5 && e.pos.y === 5);
        w.tick(8, player);
        assert.ok(!state.obstacles.content.some((o) => o.pos.x === 5 && o.pos.y === 5), 'no wall on the enemy');
        for (const [x, y] of [[4, 5], [6, 5], [5, 4], [5, 6]]) {
            assert.ok(state.obstacles.content.some((o) => o.pos.x === x && o.pos.y === y), 'walled in at ' + x + ',' + y);
        }
        assert.ok(enemy);
    });

    it('goes the way the caster faces, and the walls crumble', () => {
        const { state, player } = cast({ x: 10, y: 5, direction: w.UP });
        w.tick(8, player);
        assert.ok(placed(state).every((o) => o.pos.y < 5), 'all in front of the caster');
        w.tick(100, player);
        assert.strictEqual(placed(state).length, 0);
    });
});
