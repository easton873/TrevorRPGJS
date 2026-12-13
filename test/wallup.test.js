'use strict';
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const { createWall, lookUpObstacle } = require('../server/obstacles.js');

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

describe('remove obstacle', () => {
    it('is a defense spell: 800 gold, 15 mana, range 15', () => {
        const m = w.createAll()['remove obstacle'];
        assert.strictEqual(m.price, 800);
        assert.strictEqual(m.cost, 15);
        assert.strictEqual(m.range, 15);
        assert.deepStrictEqual(m.classes, [5]);
    });

    it('destroys the first obstacle of any kind, corpses included', () => {
        w.rooms.forEach(w.resetRoom);
        const state = w.rooms[w.BATTLE_ROOM];
        const { id, player } = w.addPlayer(state, { moves: ['remove obstacle'], current: 'remove obstacle', x: 2, y: 4, direction: w.RIGHT });
        const corpse = w.createCorpse({ x: 4, y: 4 }, { x: 1, y: 1 });
        const wall = createWall({ x: 8, y: 4 }, { x: 1, y: 1 });
        w.addObstacle(state, corpse);
        w.addObstacle(state, wall);
        w.tick(1, player);
        w.shootProjectile(state, id);
        w.tick(12, player);
        assert.ok(!state.obstacles.content.includes(corpse), 'the corpse is destroyed');
        assert.ok(state.obstacles.content.includes(wall), 'the wall behind it stays');
    });
});

describe('remove obstacle on walls', () => {
    it('destroys a wall, whether it is the only obstacle or part of a bigger one', () => {
        w.rooms.forEach(w.resetRoom);
        const state = w.rooms[w.BATTLE_ROOM];
        const { id, player } = w.addPlayer(state, { moves: ['remove obstacle'], current: 'remove obstacle', x: 2, y: 4, direction: w.RIGHT });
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
        const { id, player } = w.addPlayer(state, { moves: ['remove obstacle'], current: 'remove obstacle', x: 2, y: 4, direction: w.RIGHT });
        const wall = createWall({ x: 3, y: 4 }, { x: 1, y: 1 });
        w.addObstacle(state, wall);
        w.tick(1, player);
        w.shootProjectile(state, id);
        w.tick(3, player);
        assert.ok(!state.obstacles.content.includes(wall));
    });
});

describe('remove obstacle wave', () => {
    it('is a defense spell: 1000 gold, 25 mana, the same range as skeleton wave', () => {
        const all = w.createAll();
        const m = all['remove obstacle wave'];
        assert.strictEqual(m.price, 1000);
        assert.strictEqual(m.cost, 25);
        assert.strictEqual(m.range, all['skeleton wave'].range);
        assert.deepStrictEqual(m.classes, [5]);
        assert.deepStrictEqual(m.upgrades.map((u) => u.attribute).sort(), ['cost', 'range']);
    });

    it('destroys every obstacle in reach, of every kind, and leaves the rest', () => {
        w.rooms.forEach(w.resetRoom);
        const state = w.rooms[w.BATTLE_ROOM];
        const { id, player } = w.addPlayer(state, { moves: ['remove obstacle wave'], current: 'remove obstacle wave', x: 5, y: 5 });
        const near = [
            createWall({ x: 6, y: 5 }, { x: 1, y: 1 }),
            createWall({ x: 5, y: 3 }, { x: 1, y: 1 }),
            w.createCorpse({ x: 4, y: 4 }, { x: 1, y: 1 }),
            createWall({ x: 3, y: 5 }, { x: 1, y: 1 }),
        ];
        const far = createWall({ x: 12, y: 12 }, { x: 1, y: 1 });
        near.concat(far).forEach((o) => w.addObstacle(state, o));
        w.tick(1, player);
        w.shootProjectile(state, id);
        w.tick(8, player);
        near.forEach((o) => assert.ok(!state.obstacles.content.includes(o), 'destroyed'));
        assert.ok(state.obstacles.content.includes(far), 'out of range, so it stays');
    });
});

describe('remove obstacle wave start', () => {
    it('starts on the square the caster is standing on', () => {
        w.rooms.forEach(w.resetRoom);
        const state = w.rooms[w.BATTLE_ROOM];
        const { id, player } = w.addPlayer(state, { moves: ['remove obstacle wave'], current: 'remove obstacle wave', x: 5, y: 5 });
        const under = w.createCorpse({ x: 5, y: 5 }, { x: 1, y: 1 });
        w.addObstacle(state, under);
        w.tick(1, player);
        w.shootProjectile(state, id);
        w.tick(1, player);
        assert.ok(!state.obstacles.content.includes(under), 'the obstacle under the caster goes on the first tick');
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
        const names = ['wall up', 'wall up+', 'place wall', 'walled in', 'remove wall', 'remove obstacle', 'remove obstacle wave'];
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
        for (const name of ['wall up', 'wall up+', 'place wall', 'walled in', 'remove wall', 'remove obstacle', 'remove obstacle wave', 'moat']) {
            assert.strictEqual(all[name].nextLevel, 5, name);
        }
    });
});

describe('lava moat, hole moat and place hole', () => {
    const made = (state, image) => state.obstacles.content.filter((o) => o.image === image && o.ticksLeft !== undefined); // only the spell's, not the room's own
    const cast = (spell, extra = {}) => {
        w.rooms.forEach(w.resetRoom);
        const state = w.rooms[w.BATTLE_ROOM];
        const { id, player } = w.addPlayer(state, Object.assign({ moves: [spell], current: spell, x: 10, y: 15 }, extra));
        w.tick(1, player);
        w.shootProjectile(state, id);
        return { state, player };
    };

    it('lava moat: 1000 gold, 20 mana, like the moat but lava', () => {
        const m = w.createAll()['lava moat'];
        assert.strictEqual(m.price, 1000);
        assert.strictEqual(m.cost, 20);
        assert.strictEqual(m.duration, 200);
        assert.deepStrictEqual(m.classes, [5]);
        assert.deepStrictEqual(m.upgrades.map((u) => u.attribute).sort(), ['cost', 'duration', 'thickness']);
        const { state, player } = cast('lava moat');
        assert.strictEqual(made(state, 'fire').length, 40);
        w.tick(200, player);
        assert.strictEqual(made(state, 'fire').length, 0);
    });

    it('lava hurts whoever stands in it', () => {
        const { state, player } = cast('lava moat');
        const spot = made(state, 'fire')[0].pos;
        player.pos.x = spot.x;
        player.pos.y = spot.y;
        const before = player.hp;
        w.tick(3, player);
        assert.ok(player.hp < before);
    });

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

    it('place hole: 1500 gold, 25 mana, a 3x3 hole just in front that fills back in', () => {
        const m = w.createAll()['place hole'];
        assert.strictEqual(m.price, 1500);
        assert.strictEqual(m.cost, 25);
        assert.strictEqual(m.duration, 100);
        assert.deepStrictEqual(m.classes, [5]);
        const { state, player } = cast('place hole', { x: 4, y: 15, direction: w.RIGHT });
        const holes = made(state, 'black');
        assert.strictEqual(holes.length, 9);
        const xs = holes.map((o) => o.pos.x);
        const ys = holes.map((o) => o.pos.y);
        assert.deepStrictEqual([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], [5, 7, 14, 16]);
        w.tick(100, player);
        assert.strictEqual(made(state, 'black').length, 0);
    });

    it('place hole never opens under the caster, whichever way they face', () => {
        for (const direction of [w.UP, w.DOWN, w.LEFT, w.RIGHT]) {
            const { state, player } = cast('place hole', { x: 10, y: 15, direction });
            assert.strictEqual(made(state, 'black').length, 9);
            assert.ok(!made(state, 'black').some((o) => o.pos.x === player.pos.x && o.pos.y === player.pos.y));
        }
    });

    it('a hole kills what it opens under', () => {
        w.rooms.forEach(w.resetRoom);
        const state = w.rooms[w.BATTLE_ROOM];
        const { id, player } = w.addPlayer(state, { moves: ['place hole'], current: 'place hole', x: 4, y: 15, direction: w.RIGHT });
        const enemy = w.placeEnemy(state, 6, 15);
        enemy.speed = 1e9;
        w.tick(1, player);
        w.shootProjectile(state, id);
        w.tick(2, player);
        assert.ok(enemy.hp <= 0 || !state.enemies.includes(enemy));
    });
});
