'use strict';
// Every spell must run without crashing the game loop, and the ones that were broken must do their jobs.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');

const catalog = w.createAll();
const battle = () => w.rooms[w.BATTLE_ROOM];

describe('no spell crashes the game', () => {
    // Moves that exist in the projectile code but aren't sold by any teacher yet.
    const unreleased = [];
    const spells = Object.keys(catalog).concat(unreleased);

    for (const name of spells) {
        it(name, () => {
            for (let roomIndex = 0; roomIndex < w.rooms.length; roomIndex++) {
                for (const distance of [1, 3, 6]) {
                    const state = w.rooms[roomIndex];
                    w.rooms.forEach(w.resetRoom);
                    const move = catalog[name] ? w.createAll()[name]
                        : Object.assign({}, catalog.magicbolt, { name, duration: 50, magnitude: 2, damage: 2, range: 10, numUses: 1 });
                    const { id, player } = w.addPlayer(state);
                    player.moves[name] = move;
                    player.currentMove = name;
                    if (state.enemies.some((e) => e.pos)) w.placeEnemy(state, 3 + distance, 3);
                    const where = name + ' in room ' + roomIndex + ' with an enemy ' + distance + ' away';
                    assert.doesNotThrow(() => {
                        w.shootProjectile(state, id);
                        w.tick(8, player);
                        w.paintedRoom(roomIndex);
                    }, where);
                }
            }
        });
    }
});

describe('lightning', () => {
    let state;
    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        state = battle();
    });
    const cast = (extra) => w.addPlayer(state, Object.assign({ moves: ['lightning'], current: 'lightning' }, extra));

    it('builds a well-formed projectile aimed at the enemy in line', () => {
        const { id } = cast();
        const enemy = w.placeEnemy(state, 8, 3);
        w.tick(1);
        w.shootProjectile(state, id);
        const bolt = state.projectiles[0];
        assert.strictEqual(typeof bolt.checkCollision, 'function');
        assert.strictEqual(bolt.target, enemy, 'the target is the enemy itself');
    });

    it('tells the client where the beam ends', () => {
        const { id } = cast();
        w.placeEnemy(state, 8, 3);
        w.tick(1);
        w.shootProjectile(state, id);
        const painted = w.paintedRoom(w.BATTLE_ROOM).projectiles.find((p) => p.type === 'lightning');
        assert.ok(painted.targetPos);
        assert.strictEqual(painted.targetPos.x, 8);
        assert.strictEqual(painted.targetPos.y, 3);
    });

    it('damages the enemy in line and then disappears', () => {
        const { id, player } = cast();
        const enemy = w.placeEnemy(state, 8, 3);
        w.tick(1);
        w.shootProjectile(state, id);
        w.tick(4, player);
        assert.strictEqual(enemy.hp, 1000 - player.moves.lightning.damage);
        assert.strictEqual(state.projectiles.length, 0);
    });

    it('does nothing (and does not crash) when no enemy is in line', () => {
        const { id, player } = cast();
        const enemy = w.placeEnemy(state, 8, 9);
        w.tick(1);
        w.shootProjectile(state, id);
        w.tick(4, player);
        assert.strictEqual(enemy.hp, 1000);
        assert.strictEqual(state.projectiles.length, 0);
    });

    it('does nothing in the safe town, instead of crashing the game loop', () => {
        const town = w.rooms[w.SAFE_ROOM];
        const { id, player } = w.addPlayer(town, { moves: ['lightning'], current: 'lightning' });
        w.shootProjectile(town, id);
        assert.doesNotThrow(() => w.tick(4, player));
        assert.strictEqual(town.projectiles.length, 0);
    });
});

describe('other repaired spells', () => {
    let state;
    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        state = battle();
    });
    const caster = (spell, extraMoves = []) => w.addPlayer(state, { moves: [spell].concat(extraMoves), current: spell });
    const cast = (id, player, ticks) => { w.tick(1); w.shootProjectile(state, id); w.tick(ticks, player); };

    it('healbeam draws like lightning, so the client is told where it ends', () => {
        const { id } = caster('healbeam');
        const skeleton = w.createSkeleton(state.players[id], w.createAll()['summon skeleton'], { x: 7, y: 3, direction: w.RIGHT });
        state.allies.push(skeleton);
        w.tick(1);
        w.shootProjectile(state, id);
        const beam = w.paintedRoom(w.BATTLE_ROOM).projectiles.find((p) => p.type === 'healbeam');
        assert.ok(beam && beam.targetPos);
    });

    it('chainlightning hits the enemy in line and chains to a nearby one', () => {
        const { id, player } = caster('chainlightning');
        const first = w.placeEnemy(state, 7, 3, 0);
        const second = w.placeEnemy(state, 7, 6, 1);
        cast(id, player, 5);
        assert.ok(first.hp < 1000, 'first enemy hit');
        assert.ok(second.hp < 1000, 'second enemy hit by the chain');
    });

    it('freeze freezes the enemy it hits', () => {
        const { id, player } = caster('freeze');
        const enemy = w.placeEnemy(state, 6, 3);
        cast(id, player, 4);
        assert.ok(require('../server/effects.js').hasEffect(enemy, 'freeze'));
    });

    it('firewave damages enemies in its path', () => {
        const { id, player } = caster('firewave');
        const enemy = w.placeEnemy(state, 5, 3);
        cast(id, player, 8);
        assert.ok(enemy.hp < 1000);
    });

    it('energystream is a single line ahead of the caster, one square longer each step, up to its range', () => {
        const { id, player } = caster('energystream');
        w.tick(1);
        w.shootProjectile(state, id);
        w.tick(4, player);
        const wave = state.projectiles.find((p) => p.type === 'energystream');
        const area = wave ? wave.area : [];
        assert.ok(area.length > 0 && area.length <= 7);
        assert.ok(area.every((pos) => pos.y === player.pos.y));
    });

    it('teleports move the caster five squares forward, right, left and back, still facing the same way', () => {
        const expected = {forward: [8, 3], right: [3, 8], left: [3, -2], back: [-2, 3]};
        for (const way of Object.keys(expected)) {
            w.rooms.forEach(w.resetRoom);
            state = battle();
            const name = 'teleport ' + way;
            const { id, player } = caster(name);
            player.pos.x = 3; player.pos.y = 3; player.pos.direction = w.RIGHT;
            cast(id, player, 1);
            const [x, y] = expected[way];
            if (x >= 0 && y >= 0) {
                assert.deepStrictEqual([player.pos.x, player.pos.y], [x, y], name);
            } else {
                // off the board: lands as far along as it can instead
                assert.ok(player.pos.x >= 0 && player.pos.y >= 0, name);
            }
            assert.strictEqual(player.pos.direction, w.RIGHT);
        }
    });

    it('teleports have a distance upgrade that makes the jump longer', () => {
        const { id, player } = caster('teleport forward');
        const move = player.moves['teleport forward'];
        assert.deepStrictEqual(move.upgrades.map((u) => u.attribute).sort(), ['cost', 'distance']);
        move.distance += 2;
        player.pos.x = 3; player.pos.y = 3; player.pos.direction = w.RIGHT;
        cast(id, player, 1);
        assert.strictEqual(player.pos.x, 10);
    });

    it('ring of fire damages enemies standing on its ring (two cells out)', () => {
        const { id, player } = caster('ring of fire');
        const enemy = w.placeEnemy(state, 5, 3);
        cast(id, player, 8);
        assert.ok(enemy.hp < 1000);
    });

    it('ring of fire is two thick to start: a second ring one cell further out burns too, and no further', () => {
        const { id, player } = caster('ring of fire');
        const inner = w.placeEnemy(state, 5, 3);
        const outer = w.placeEnemy(state, 6, 3, 1);
        const beyond = w.placeEnemy(state, 7, 3, 2);
        [inner, outer, beyond].forEach((e) => { e.speed = 1e9; });
        cast(id, player, 8);
        assert.ok(inner.hp < 1000);
        assert.ok(outer.hp < 1000);
        assert.strictEqual(beyond.hp, 1000);
    });

    it('ring of fire is a defense spell with a thickness upgrade that levels at the normal rate', () => {
        const m = w.createAll()['ring of fire'];
        assert.strictEqual(m.thickness, 2);
        assert.strictEqual(m.price, 200);
        assert.strictEqual(m.cost, 10);
        assert.deepStrictEqual(m.classes, [5]);
        assert.ok(m.upgrades.some((u) => u.attribute === 'thickness'));
        assert.ok(!m.upgrades.some((u) => u.attribute === 'range'), 'no range upgrade');
        assert.deepStrictEqual(m.xpCurve, { type: 'exponential', start: 200, increase: 7 });
    });

    it('firewall scales like an aura and ring of fire starts at 200 and multiplies by 7', () => {
        const { xpNeeded } = require('../server/moves.js');
        const all = w.createAll();
        assert.deepStrictEqual([1, 2, 3, 4, 5].map((l) => xpNeeded(all.firewall.xpCurve, l)), [100, 500, 2500, 12500, 62500]);
        assert.deepStrictEqual([1, 2, 3, 4, 5].map((l) => xpNeeded(all['ring of fire'].xpCurve, l)), [200, 1400, 9800, 68600, 480200]);
        assert.strictEqual(all['ring of fire'].nextLevel, 200);
    });

    it('firewall is a cheaper defense spell with a thickness upgrade', () => {
        const all = w.createAll();
        const m = all.firewall;
        assert.ok(m.cost < all['ring of fire'].cost && m.price < all['ring of fire'].price);
        assert.strictEqual(m.thickness, 1);
        assert.strictEqual(m.width, 5);
        assert.deepStrictEqual(m.classes, [5]);
        assert.deepStrictEqual(m.upgrades.map((u) => u.attribute).sort(), ['cost', 'damage', 'duration', 'thickness', 'width']);
        assert.ok(!m.upgrades.some((u) => u.attribute === 'range'), 'no range upgrade');
        assert.strictEqual(m.nextLevel, 100, 'the first level costs 100 xp, like the other auras');
        assert.deepStrictEqual(m.xpCurve, { type: 'exponential', start: 100, increase: 5 });
    });

    it('firewall only burns in front of the caster, two cells out and five across to start', () => {
        const { id, player } = caster('firewall'); // facing right from (3, 3)
        const front = w.placeEnemy(state, 5, 3, 0);
        const frontEdge = w.placeEnemy(state, 5, 5, 1);
        const behind = w.placeEnemy(state, 1, 3, 2);
        [front, frontEdge, behind].forEach((e) => { e.speed = 1e9; });
        cast(id, player, 8);
        assert.ok(front.hp < 1000, 'the middle of the wall');
        assert.ok(frontEdge.hp < 1000, 'its far edge');
        assert.strictEqual(behind.hp, 1000, 'nothing behind the caster');
    });

    it('a wider firewall is longer, centered on the caster, and the range stays put', () => {
        const { id, player } = w.addPlayer(state, { moves: ['firewall'], current: 'firewall', x: 8, y: 8, direction: w.UP });
        player.moves.firewall.width = 7;
        const edge = w.placeEnemy(state, 11, 6, 0);
        const past = w.placeEnemy(state, 12, 6, 1);
        const nearer = w.placeEnemy(state, 8, 7, 2);
        [edge, past, nearer].forEach((e) => { e.speed = 1e9; });
        cast(id, player, 8);
        assert.ok(edge.hp < 1000, 'three to the side now burns');
        assert.strictEqual(past.hp, 1000);
        assert.strictEqual(nearer.hp, 1000, 'the wall still starts two squares out');
    });

    it('firewall follows the way the caster faces, and thickens away from them', () => {
        const { id, player } = w.addPlayer(state, { moves: ['firewall'], current: 'firewall', x: 8, y: 8, direction: w.UP });
        player.moves.firewall.thickness = 2;
        const near = w.placeEnemy(state, 8, 6, 0);
        const thick = w.placeEnemy(state, 8, 5, 1);
        const beyond = w.placeEnemy(state, 8, 4, 2);
        [near, thick, beyond].forEach((e) => { e.speed = 1e9; });
        cast(id, player, 8);
        assert.ok(near.hp < 1000);
        assert.ok(thick.hp < 1000, 'the second row');
        assert.strictEqual(beyond.hp, 1000);
    });

    it('armageddon damages enemies in the battle room', () => {
        const { id, player } = caster('armageddon');
        const enemy = w.placeEnemy(state, 8, 8);
        cast(id, player, 10);
        assert.ok(enemy.hp < 1000);
    });

    it('skeleton wave raises a skeleton from a corpse', () => {
        const { id, player } = caster('skeleton wave', ['summon skeleton']);
        w.addObstacle(state, w.createCorpse({ x: 5, y: 3 }, w.createDimensions(1, 1)));
        cast(id, player, 6);
        assert.ok(state.allies.some((a) => a.type === 'skeleton'));
    });

    for (const spell of ['summon turret', 'summon mage', 'summon lich']) {
        it(spell + ': its shots hitting enemies do not crash the game loop', () => {
            const { id, player } = caster(spell);
            w.placeEnemy(state, 6, 3);
            assert.doesNotThrow(() => cast(id, player, 15));
        });
    }

    it('summon lich raises a lich from a corpse, and does nothing without one', () => {
        const { id, player } = caster('summon lich');
        cast(id, player, 6);
        assert.strictEqual(state.allies.filter((a) => a.type === 'lich').length, 0, 'no corpse, no lich');

        w.addObstacle(state, w.createCorpse({ x: 5, y: 3 }, w.createDimensions(1, 1)));
        cast(id, player, 6);
        const lich = state.allies.find((a) => a.type === 'lich');
        assert.ok(lich, 'a lich rose from the corpse');
        assert.deepStrictEqual([lich.pos.x, lich.pos.y], [5, 3], 'where the corpse was');
        assert.strictEqual(lich.currentMove, 'lichbolt');
        assert.strictEqual(lich.image, 'lich');
        assert.ok(!state.obstacles.content.some((o) => o.dead), 'the corpse was used up');
    });

    it('a summoned mage is drawn as a maroon wizard', () => {
        const { id, player } = caster('summon mage', ['magicbolt']);
        player.mana = 100;
        cast(id, player, 6);
        assert.strictEqual(state.allies.find((a) => a.type === 'mage').color, '#8a2a2a');
    });

    it('a lich\'s and a mage\'s hits level up their summon spell, like a skeleton\'s do', () => {
        for (const [spell, type] of [['summon lich', 'lich'], ['summon mage', 'mage']]) {
            w.resetRoom(state);
            const { id, player } = caster(spell, ['lichbolt', 'magicbolt']);
            player.mana = 100;
            if (type === 'lich') w.addObstacle(state, w.createCorpse({ x: 5, y: 3 }, w.createDimensions(1, 1)));
            cast(id, player, 6);
            const ally = state.allies.find((a) => a.type === type);
            const xpBefore = player.moves[spell].xp;
            const boltXp = player.moves.lichbolt.xp + player.moves.magicbolt.xp;
            ally.pos.direction = w.RIGHT;
            w.placeEnemy(state, ally.pos.x + 3, ally.pos.y);
            for (let i = 0; i < 30; i++) w.tick(1, player);
            assert.ok(player.moves[spell].xp > xpBefore, spell + ' gained experience from its ' + type + ' attacking');
            assert.strictEqual(player.moves.lichbolt.xp + player.moves.magicbolt.xp, boltXp, 'the player\'s own bolt spells did not');
        }
    });

    it('a turret\'s hits level up its summon spell', () => {
        const { id, player } = caster('summon turret', ['magicbolt']);
        player.mana = 100;
        cast(id, player, 1);
        const turret = state.allies.find((a) => a.type === 'turret');
        w.placeEnemy(state, turret.pos.x + 3, turret.pos.y);
        for (let i = 0; i < 30; i++) w.tick(1, player);
        assert.ok(player.moves['summon turret'].xp > 0);
        assert.strictEqual(player.moves.magicbolt.xp, 0);
    });

    it('afterimage earns experience each time it is cast, and lasts 20 ticks', () => {
        const { id, player } = caster('afterimage');
        cast(id, player, 1);
        assert.strictEqual(player.moves.afterimage.xp, 1);
        assert.strictEqual(player.moves.afterimage.duration, 20);
    });

    it('lightning, chain lightning and a landmine earn experience when they hit', () => {
        for (const spell of ['lightning', 'chainlightning', 'landmine']) {
            w.resetRoom(state);
            const { id, player } = caster(spell);
            player.mana = 100;
            w.placeEnemy(state, spell === 'landmine' ? 4 : 6, 3);
            cast(id, player, 6);
            assert.ok(player.moves[spell].xp > 0, spell);
        }
    });

    it('upgrading healbeam makes it heal more', () => {
        const beam = w.createAll().healbeam;
        assert.strictEqual(beam.upgrades.find((u) => u.attribute === 'damage').direction, w.DOWN);
    });

    it('a lich shoots lichbolts and a mage still shoots magicbolts', () => {
        for (const [spell, type, bolt] of [['summon lich', 'lich', 'lichbolt'], ['summon mage', 'mage', 'magicbolt']]) {
            w.resetRoom(state);
            const { id, player } = caster(spell);
            player.mana = 100;
            if (type === 'lich') w.addObstacle(state, w.createCorpse({ x: 5, y: 3 }, w.createDimensions(1, 1)));
            cast(id, player, 6);
            const ally = state.allies.find((a) => a.type === type);
            assert.ok(ally, spell + ' made a ' + type);
            assert.strictEqual(ally.currentMove, bolt);
            ally.pos.direction = w.RIGHT;
            w.placeEnemy(state, ally.pos.x + 3, ally.pos.y);
            let shot = false;
            for (let i = 0; i < 15 && !shot; i++) {
                w.tick(1, player);
                shot = state.projectiles.some((pr) => pr.type === bolt);
            }
            assert.ok(shot, type + ' shot a ' + bolt);
        }
    });

    // The sizes of the blast's area over the ticks after a bolt hits an enemy in front of the caster.
    const blastSizes = (spell, blastType) => {
        const { id, player } = caster(spell);
        w.placeEnemy(state, 6, 3);
        w.tick(1);
        w.shootProjectile(state, id);
        const sizes = [];
        for (let i = 0; i < 10; i++) {
            w.tick(1, player);
            const blast = state.projectiles.find((pr) => pr.type === blastType);
            if (blast && blast.area.length) sizes.push(blast.area.length);
        }
        return sizes;
    };

    it('a fireball\'s blast is a single square that grows three times (1, then 8, 16 and 24 cells)', () => {
        assert.deepStrictEqual(blastSizes('fireball', 'explosion'), [1, 8, 16, 24]);
    });

    it('a lichbolt\'s blast is the same kind of ring, just smaller: the hit square, then one ring, 3x3 around it', () => {
        assert.deepStrictEqual(blastSizes('lichbolt', 'lichblast'), [1, 8]);
    });

    it('a lichbolt\'s blast hurts the bolt\'s targets next to the hit, but not others nearby', () => {
        const { id, player } = caster('lichbolt');
        const hit = w.placeEnemy(state, 6, 3);
        const beside = w.placeEnemy(state, 6, 4, 1);
        const far = w.placeEnemy(state, 6, 6, 2);
        state.enemies.forEach((e) => { e.damage = 0; }); // so only the blast could hurt the bystander
        const bystander = w.addPlayer(state, { x: 7, y: 2 }).player;
        const bystanderHp = bystander.hp;
        w.tick(1);
        w.shootProjectile(state, id);
        w.tick(8, player);
        assert.ok(hit.hp < 1000, 'the enemy that was hit');
        assert.ok(beside.hp < 1000, 'an enemy in the ring, hurt by the blast');
        assert.strictEqual(far.hp, 1000, 'an enemy outside it is untouched');
        assert.strictEqual(bystander.hp, bystanderHp, 'the blast only hurts the bolt\'s targets');
    });

    it('lichbolt is a necro spell that players can buy', () => {
        assert.deepStrictEqual(catalog.lichbolt.classes, [4]);
        assert.ok(catalog.lichbolt.price > 0);
    });

    it('summon lich is a necro spell', () => {
        assert.deepStrictEqual(catalog['summon lich'].classes, [4]);
        assert.strictEqual(catalog['summon lich'].price, catalog['summon mage'].price);
    });

    it('slow cast at the boss is ignored instead of crashing (the boss has no status effects)', () => {
        const boss = w.rooms[w.BOSS_ROOM];
        const { id, player } = w.addPlayer(boss, { moves: ['slow'], current: 'slow' });
        assert.doesNotThrow(() => {
            for (let i = 0; i < 7; i++) {
                w.shootProjectile(boss, id);
                w.tick(6, player);
            }
        });
    });
});
