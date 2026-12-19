'use strict';
// Effects change speed and damage through chains of handlers (server/chain.js) instead of
// overwriting the stat, so they can't leave it wrong, whatever order they come and go in.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const { createChain, getSpeed } = require('../server/chain.js');
const { createSlowEffect, createFreezeEffect, createTransparentEffect, createRegenEffect, createSpeedBoostEffect, createInvincibleEffect, giveEffect, hasEffect, handleEffects, removeAllEffects } = require('../server/effects.js');
const { isTransparent } = require('../server/chain.js');

describe('createChain', () => {
    it('is just the base function when nothing is on it', () => {
        const chain = createChain((a, b) => a + b);
        assert.strictEqual(chain(2, 3), 5);
    });

    it('runs higher priorities first, and a handler can change what the rest return', () => {
        const chain = createChain((x) => x);
        chain.add('double', 5, (next, x) => next(x) * 2);
        chain.add('plusOne', 10, (next, x) => next(x) + 1); // outermost: applied to the result of the others
        assert.strictEqual(chain(10), 21);                    // (10 * 2) + 1
    });

    it('a handler that does not call next ends the chain', () => {
        const chain = createChain((x) => x);
        chain.add('double', 5, (next, x) => next(x) * 2);
        chain.add('zero', 10, () => 0);
        assert.strictEqual(chain(10), 0);
        chain.remove('zero');
        assert.strictEqual(chain(10), 20);
    });

    it('next() with no arguments passes the original ones along; next(...) replaces them', () => {
        const chain = createChain((x) => x);
        chain.add('same', 5, (next) => next());
        assert.strictEqual(chain(7), 7);
        chain.add('minusTwo', 6, (next, x) => next(x - 2));
        assert.strictEqual(chain(7), 5);
    });

    it('at the same priority only the most recently added handler is in force', () => {
        const chain = createChain((x) => x);
        chain.add('slow', 5, (next, x) => next(x) * 2);
        assert.strictEqual(chain(10), 20);
        chain.add('boost', 5, (next, x) => next(x) - 4);   // ties with slow, and is newer
        assert.strictEqual(chain(10), 6, 'the boost, not the slow and not both');
        chain.add('slow2', 5, (next, x) => next(x) * 3);   // newer still
        assert.strictEqual(chain(10), 30);
    });

    it('when the newest one is removed, the one it was shadowing takes over again', () => {
        const chain = createChain((x) => x);
        chain.add('old', 5, (next, x) => next(x) * 2);
        chain.add('new', 5, (next, x) => next(x) * 3);
        chain.remove('new');
        assert.strictEqual(chain(10), 20);
        chain.remove('old');
        assert.strictEqual(chain(10), 10);
    });

    it('different priorities all run, and a shadowed handler does not hide lower priorities', () => {
        const chain = createChain((x) => x);
        chain.add('a', 1, (next, x) => next(x) + 100);
        chain.add('b', 5, (next, x) => next(x) * 2);
        chain.add('c', 5, (next, x) => next(x) * 3);       // shadows b
        chain.add('d', 9, (next, x) => next(x) + 1);
        assert.strictEqual(chain(10), 331);                 // ((10 + 100) * 3) + 1
    });

    it('adding a name that is already there replaces it, as the newest', () => {
        const chain = createChain((x) => x);
        chain.add('a', 5, (next, x) => next(x) * 2);
        chain.add('b', 5, (next, x) => next(x) * 3);
        chain.add('a', 5, (next, x) => next(x) * 4);
        assert.strictEqual(chain(10), 40);
        chain.remove('a');
        assert.strictEqual(chain(10), 30);
        assert.ok(chain.has('b') && !chain.has('a'));
    });
});

describe('speed effects', () => {
    let room;
    beforeEach(() => {
        room = w.rooms[w.BATTLE_ROOM];
        w.resetRoom(room);
    });

    // Player or enemy: the same effects code has to work for both.
    const makers = {
        'a player (base speed 0)': () => w.addPlayer(room, { x: 3, y: 3 }).player,
        'an enemy (base speed 4)': () => {
            const enemy = require('../server/enemy.js').createChaser(3, 3);
            room.enemies = [enemy];
            return enemy;
        },
    };

    for (const [who, make] of Object.entries(makers)) {
        describe(who, () => {
            let guy, base;
            const give = (effect) => giveEffect(guy, effect);
            const run = (ticks) => { room.all = [guy]; for (let i = 0; i < ticks; i++) handleEffects(room); };
            beforeEach(() => { guy = make(); base = guy.speed; });

            it('slow makes it slower, then it recovers', () => {
                give(createSlowEffect(guy, 10, 20));
                run(1);
                assert.strictEqual(getSpeed(guy), base * 2 + 20);
                run(10);
                assert.strictEqual(getSpeed(guy), base);
            });

            it('freeze stops it acting, then it recovers', () => {
                give(createFreezeEffect(guy, 10));
                run(1);
                assert.strictEqual(getSpeed(guy), Infinity);
                run(10);
                assert.strictEqual(getSpeed(guy), base);
            });

            // slow/freeze applied in every order, with every one of them running out first
            for (const [slowFirst, slowTicks, freezeTicks, gap] of [
                [true, 30, 10, 0], [true, 10, 30, 0], [false, 30, 10, 0], [false, 10, 30, 0],
                [true, 30, 50, 5], [false, 50, 30, 5], [true, 30, 10, 5],
            ]) {
                it(`always ends at its normal speed (${slowFirst ? 'slow' : 'freeze'} first, slow ${slowTicks}, freeze ${freezeTicks}, ${gap} apart)`, () => {
                    const applySlow = () => give(createSlowEffect(guy, slowTicks, 20));
                    const applyFreeze = () => give(createFreezeEffect(guy, freezeTicks));
                    (slowFirst ? applySlow : applyFreeze)();
                    run(gap + 1);
                    (slowFirst ? applyFreeze : applySlow)();
                    run(1);
                    assert.strictEqual(getSpeed(guy), Infinity, 'frozen while both are on');
                    run(100);
                    assert.strictEqual(getSpeed(guy), base);
                    assert.deepStrictEqual(Object.keys(guy.effects), []);
                });
            }

            it('is slowed, not frozen, once the freeze ends but the slow has not', () => {
                give(createSlowEffect(guy, 30, 20));
                give(createFreezeEffect(guy, 5));
                run(3);
                assert.strictEqual(getSpeed(guy), Infinity);
                run(5);
                assert.strictEqual(getSpeed(guy), base * 2 + 20);
            });

            it('a second freeze while frozen refreshes it instead of adding on to it', () => {
                give(createFreezeEffect(guy, 10));
                run(5);
                give(createFreezeEffect(guy, 10));          // hit again halfway through
                run(9);
                assert.strictEqual(getSpeed(guy), Infinity, 'still frozen: 14 ticks since the first hit');
                run(2);
                assert.strictEqual(getSpeed(guy), base, 'thawed 15 ticks after the first hit, not 20');
            });

            it('two slows do not compound, and each wears off on its own timer', () => {
                give(createSlowEffect(guy, 10, 20));
                run(5);
                give(createSlowEffect(guy, 10, 20));
                run(1);
                assert.strictEqual(getSpeed(guy), base * 2 + 20, 'one slow in force, not two');
                run(10);
                assert.strictEqual(getSpeed(guy), base);
            });

            it('the most recent of two things at the same priority wins, and the older comes back after', () => {
                give(createSlowEffect(guy, 30, 20));
                run(1);
                // a speed boost that ties with slow, added later
                guy.chains.speed.add('boost', 5, (next, entity) => Math.max(0, next(entity) - 3));
                assert.strictEqual(getSpeed(guy), Math.max(0, base - 3), 'the boost, not the slow');
                guy.chains.speed.remove('boost');
                assert.strictEqual(getSpeed(guy), base * 2 + 20, 'the slow again');
            });

            it('removeAllEffects puts everything back at once', () => {
                give(createSlowEffect(guy, 100, 20));
                give(createFreezeEffect(guy, 100));
                run(1);
                removeAllEffects(guy);
                assert.strictEqual(getSpeed(guy), base);
            });
        });
    }

    it('transparent works the same way: overlapping hits end cleanly', () => {
        const room2 = room;
        const { player } = w.addPlayer(room2, { x: 3, y: 3 });
        room2.all = [player];
        giveEffect(player, createTransparentEffect(player, 10));
        handleEffects(room2);
        assert.strictEqual(isTransparent(player), true);
        for (let i = 0; i < 5; i++) handleEffects(room2);
        giveEffect(player, createTransparentEffect(player, 10));
        for (let i = 0; i < 30; i++) handleEffects(room2);
        assert.strictEqual(isTransparent(player), false, 'not left transparent');
    });

    it('allies that are transparent by nature stay transparent', () => {
        const { player } = w.addPlayer(room, { x: 3, y: 3 });
        const afterImage = w.createSkeleton(player, w.createAll()['summon skeleton'], { x: 4, y: 3, direction: 2 });
        afterImage.transparent = true;
        assert.strictEqual(isTransparent(afterImage), true);
        room.all = [afterImage];
        giveEffect(afterImage, createTransparentEffect(afterImage, 3));
        for (let i = 0; i < 10; i++) handleEffects(room);
        assert.strictEqual(isTransparent(afterImage), true);
    });

    it('a frozen player cannot move until it thaws', () => {
        const { player } = w.addPlayer(room, { x: 3, y: 3 });
        giveEffect(player, createFreezeEffect(player, 20));
        room.all = [player];
        const x = player.pos.x;
        for (let i = 0; i < 10; i++) {
            w.tick();
            const { getUpdatedPos } = require('../server/player.js');
            getUpdatedPos(39, player, room);
        }
        assert.strictEqual(player.pos.x, x);
    });
});

describe('speed boost', () => {
    let room, player, ally;
    const give = (guy, effect) => giveEffect(guy, effect);
    const run = (ticks) => { room.all = [player, ally]; for (let i = 0; i < ticks; i++) handleEffects(room); };
    beforeEach(() => {
        room = w.rooms[w.BATTLE_ROOM];
        w.resetRoom(room);
        player = w.addPlayer(room, { x: 3, y: 3, moves: ['speedboost'], current: 'speedboost' }).player;
        ally = w.createSkeleton(player, w.createAll()['summon skeleton'], { x: 6, y: 3, direction: w.RIGHT });
        room.allies.push(ally);
    });

    it('makes an ally act faster, then wears off', () => {
        assert.strictEqual(ally.speed, 4);
        give(ally, createSpeedBoostEffect(ally, 10, 2));
        run(1);
        assert.strictEqual(getSpeed(ally), 2);
        run(10);
        assert.strictEqual(getSpeed(ally), 4);
    });

    it('never goes below 0 and does nothing for a player (whose wait is already 0)', () => {
        give(player, createSpeedBoostEffect(player, 10, 2));
        run(1);
        assert.strictEqual(getSpeed(player), 0);
        give(ally, createSpeedBoostEffect(ally, 10, 50));
        run(1);
        assert.strictEqual(getSpeed(ally), 0);
    });

    it('shadows a slow that was hit earlier, and the slow is back if the boost ends first', () => {
        give(player, createSlowEffect(player, 30, 20));
        run(1);
        assert.strictEqual(getSpeed(player), 20);
        give(player, createSpeedBoostEffect(player, 5, 2));
        run(1);
        assert.strictEqual(getSpeed(player), 0, 'the boost (newer) is in force, not the slow');
        run(6);
        assert.strictEqual(getSpeed(player), 20, 'boost over, slow again');
        run(30);
        assert.strictEqual(getSpeed(player), 0);
    });

    it('a slow hit after the boost wins instead', () => {
        give(ally, createSpeedBoostEffect(ally, 30, 2));
        run(1);
        give(ally, createSlowEffect(ally, 30, 10));
        run(1);
        assert.strictEqual(getSpeed(ally), 4 * 2 + 10);
    });

    it('freeze still beats it', () => {
        give(ally, createSpeedBoostEffect(ally, 30, 2));
        give(ally, createFreezeEffect(ally, 5));
        run(1);
        assert.strictEqual(getSpeed(ally), Infinity);
        run(6);
        assert.strictEqual(getSpeed(ally), 2);
    });

    it('is a spell: cast at an ally, it hits the ally and speeds it up', () => {
        assert.strictEqual(w.createAll().speedboost.type, 'projectile');
        w.shootProjectile(room, Object.keys(room.players)[0]);
        w.tick(3);
        assert.ok(hasEffect(ally, 'speedboost'), 'the ally got the boost');
        assert.strictEqual(getSpeed(ally), 2);
        assert.strictEqual(hasEffect(player, 'speedboost'), false, 'the caster did not');
    });

    it('does not hit enemies', () => {
        const dummy = require('../server/enemy.js').createDummy(6, 5);
        dummy.hp = dummy.totalHp = 100;
        room.enemies = [dummy];
        room.allies.length = 0;
        player.pos = { x: 3, y: 5, direction: w.RIGHT };
        w.shootProjectile(room, Object.keys(room.players)[0]);
        w.tick(5);
        assert.strictEqual(hasEffect(dummy, 'speedboost'), false);
    });
});

describe('invincible', () => {
    let room, player;
    const run = (ticks) => { room.all = [player]; for (let i = 0; i < ticks; i++) handleEffects(room); };
    beforeEach(() => {
        room = w.rooms[w.BATTLE_ROOM];
        w.resetRoom(room);
        ({ player } = w.addPlayer(room, { x: 10, y: 10, moves: ['invincible'], current: 'invincible' }));
        player.hp = player.totalHp = 100;
    });

    it('blocks damage while it lasts, then damage works again', () => {
        giveEffect(player, createInvincibleEffect(player, 10));
        run(1);
        player.takeDamage(player, 30);
        assert.strictEqual(player.hp, 100);
        run(10);
        player.takeDamage(player, 30);
        assert.strictEqual(player.hp, 70);
    });

    it('still lets you be healed', () => {
        player.hp = 50;
        giveEffect(player, createInvincibleEffect(player, 10));
        run(1);
        player.takeDamage(player, -20);
        assert.strictEqual(player.hp, 70);
    });

    it('beats armor, which sits beneath it on the chain', () => {
        player.chains.takeDamage.add('armor', 5, (next, entity, damage) => next(entity, Math.max(0, damage - 1)));
        player.takeDamage(player, 10);
        assert.strictEqual(player.hp, 91, 'armor alone takes a point off');
        giveEffect(player, createInvincibleEffect(player, 10));
        run(1);
        player.takeDamage(player, 10);
        assert.strictEqual(player.hp, 91, 'invincible blocks it');
        run(10);
        player.takeDamage(player, 10);
        assert.strictEqual(player.hp, 82, 'and armor is back after it');
    });

    it('a second one refreshes instead of stacking', () => {
        giveEffect(player, createInvincibleEffect(player, 10));
        run(5);
        giveEffect(player, createInvincibleEffect(player, 10));
        run(9);
        player.takeDamage(player, 10);
        assert.strictEqual(player.hp, 100, 'still protected 14 ticks after the first');
        run(2);
        player.takeDamage(player, 10);
        assert.strictEqual(player.hp, 90, 'over 15 ticks after the first');
    });

    it('is a spell: shot at an ally, it protects the ally and not the caster', () => {
        assert.strictEqual(w.createAll().invincible.type, 'projectile');
        const skeleton = w.createSkeleton(player, w.createAll()['summon skeleton'], { x: 13, y: 5, direction: w.RIGHT });
        skeleton.hp = skeleton.totalHp = 100;
        room.allies.push(skeleton);
        player.pos = { x: 10, y: 5, direction: w.RIGHT };
        w.shootProjectile(room, Object.keys(room.players)[0]);
        w.tick(5);
        assert.ok(hasEffect(skeleton, 'invincible'), 'the ally got it');
        skeleton.takeDamage(skeleton, 10);
        assert.strictEqual(skeleton.hp, 100);
        assert.strictEqual(hasEffect(player, 'invincible'), false, 'the caster did not');
    });

    it('hits the first friendly thing it reaches, and ignores enemies', () => {
        const enemy = w.placeEnemy(room, 12, 5);
        const skeleton = w.createSkeleton(player, w.createAll()['summon skeleton'], { x: 14, y: 5, direction: w.RIGHT });
        room.allies.push(skeleton);
        player.pos = { x: 10, y: 5, direction: w.RIGHT };
        w.shootProjectile(room, Object.keys(room.players)[0]);
        w.tick(8);
        assert.strictEqual(hasEffect(enemy, 'invincible'), false, 'not the enemy');
        assert.ok(hasEffect(skeleton, 'invincible'), 'the ally behind it still got it');
    });

    it('an enemy standing next to an invincible player cannot hurt them', () => {
        const enemy = w.placeEnemy(room, 11, 10);
        const pin = () => { enemy.pos.x = 11; enemy.pos.y = 10; };
        giveEffect(player, createInvincibleEffect(player, 25));
        for (let i = 0; i < 24; i++) { w.tick(1); pin(); }
        assert.strictEqual(player.hp, 100, 'untouched while it lasts');
        for (let i = 0; i < 40; i++) { w.tick(1); pin(); }
        assert.ok(player.hp < 100, 'hurt once it wore off');
    });
});

describe('regen effect', () => {
    let room, guy;
    const run = (ticks) => { room.all = [guy]; for (let i = 0; i < ticks; i++) handleEffects(room); };
    beforeEach(() => {
        room = w.rooms[w.BATTLE_ROOM];
        w.resetRoom(room);
        guy = w.addPlayer(room, { x: 3, y: 3 }).player;
        guy.totalHp = 1000;
        guy.hp = 500;
    });

    it('heals every tick it is on, exactly as many times as its duration, then stops', () => {
        giveEffect(guy, createRegenEffect(guy, 10, 5));
        run(10);
        assert.strictEqual(guy.hp, 550);
        run(5);
        assert.strictEqual(guy.hp, 550);
        assert.deepStrictEqual(Object.keys(guy.effects), []);
    });

    it('a second regen refreshes the first instead of healing twice per tick', () => {
        giveEffect(guy, createRegenEffect(guy, 10, 5));
        run(5);                                            // +25
        giveEffect(guy, createRegenEffect(guy, 10, 5));
        run(1);
        assert.strictEqual(guy.hp, 530, 'one heal of 5 on that tick, not two');
        run(30);
        assert.strictEqual(guy.hp, 575, '25 from the first, then ten heals of 5 from the second, then it is over');
        assert.strictEqual(getSpeed(guy), guy.speed);
    });

    it('never heals past full health', () => {
        guy.hp = 998;
        giveEffect(guy, createRegenEffect(guy, 10, 5));
        run(10);
        assert.strictEqual(guy.hp, 1000);
    });

    describe('the spell', () => {
        let ally;
        beforeEach(() => {
            guy.moves.regen = w.createAll().regen;
            guy.moves['summon skeleton'] = w.createAll()['summon skeleton']; // a skeleton credits its summoner when it fights
            guy.currentMove = 'regen';
            guy.pos = { x: 10, y: 5, direction: w.RIGHT };
            ally = w.createSkeleton(guy, w.createAll()['summon skeleton'], { x: 13, y: 5, direction: w.RIGHT });
            ally.totalHp = 100;
            ally.hp = 50;
            room.allies.push(ally);
            room.enemies = []; // nothing to fight the ally, so its health only changes from the spell
        });
        const cast = () => w.shootProjectile(room, Object.keys(room.players)[0]);

        it('is sold, is a proper spell (it levels up like the others), and heals the ally it hits over time', () => {
            const move = w.createAll().regen;
            assert.strictEqual(move.type, 'projectile');
            assert.strictEqual(move.xp, 0);
            assert.strictEqual(move.level, 1);
            cast();
            w.tick(3);
            assert.ok(hasEffect(ally, 'regen'));
            w.tick(40);
            // 30 ticks of 0.1, give or take the ticks around the hit
            assert.ok(ally.hp > 52 && ally.hp <= 53.1, 'healed about 3: ' + ally.hp);
            const after = ally.hp;
            w.tick(10);
            assert.strictEqual(ally.hp, after, 'and stopped when it ran out');
            assert.ok(guy.moves.regen.xp >= 1, 'the hit counted toward leveling the spell');
        });

        it('does not heal the caster or hit enemies', () => {
            guy.hp = 500;
            const enemy = require('../server/enemy.js').createDummy(12, 5);   // in front of the caster
            enemy.hp = 5; enemy.totalHp = 10;
            room.enemies = [enemy];
            cast();
            w.tick(10);
            assert.strictEqual(hasEffect(enemy, 'regen'), false);
            assert.ok(enemy.hp <= 5, 'not healed');
            assert.strictEqual(hasEffect(guy, 'regen'), false);
            assert.strictEqual(guy.hp, 500);
        });
    });

    it('does nothing for something with no regen on it', () => {
        run(10);
        assert.strictEqual(guy.hp, 500);
    });
});

describe('after dying and in town', () => {
    let engine, client;
    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        engine = w.createEngine();
        client = w.connect(engine, 'p');
        client.handle('joinGame', '#ff0000', 'Pat', 0);
    });

    it('a player who dies frozen and slowed respawns at normal speed with no effects', () => {
        const player = w.rooms[0].players.p;
        giveEffect(player, createFreezeEffect(player, 1000));
        giveEffect(player, createSlowEffect(player, 1000, 20));
        w.rooms[0].all = [player];
        handleEffects(w.rooms[0]);
        assert.strictEqual(getSpeed(player), Infinity);
        player.hp = 0;
        client.handle('death', 0);
        assert.strictEqual(getSpeed(w.rooms[0].players.p), player.speed);
        assert.deepStrictEqual(Object.keys(w.rooms[0].players.p.effects), []);
    });

    it('the town cleanses effects that came along', () => {
        const player = w.rooms[0].players.p;
        giveEffect(player, createSlowEffect(player, 1000, 20));
        w.rooms[0].all = [player];
        handleEffects(w.rooms[0]);
        w.tick();
        assert.deepStrictEqual(Object.keys(player.effects), []);
        assert.strictEqual(getSpeed(player), player.speed);
    });
});

describe('talking to an NPC while an effect is on you', () => {
    it('still works (effects point back at their target, which JSON cannot hold)', () => {
        const { paintableNpcPlayer } = require('../server/paint.js');
        const room = w.rooms[w.SAFE_ROOM];
        w.resetRoom(room);
        const { player } = w.addPlayer(room, {});
        giveEffect(player, createSlowEffect(player, 10, 20));
        giveEffect(player, createFreezeEffect(player, 10));
        assert.doesNotThrow(() => JSON.stringify(paintableNpcPlayer(player)));
        assert.ok(hasEffect(player, 'slow'), "the real player keeps its effects");
    });
});

describe('takeDamage chain', () => {
    let room, guy;
    beforeEach(() => {
        room = w.rooms[w.BATTLE_ROOM];
        w.resetRoom(room);
        guy = w.addPlayer(room, { x: 3, y: 3 }).player;
        guy.hp = guy.totalHp = 100;
    });

    it('is called the same way as always and does the normal damage with nothing on it', () => {
        guy.takeDamage(guy, 10);
        assert.strictEqual(guy.hp, 90);
    });

    it('armor reduces the damage and invincible (higher priority) blocks it entirely', () => {
        guy.chains.takeDamage.add('armor', 5, (next, entity, damage) => next(entity, damage - 3));
        guy.takeDamage(guy, 10);
        assert.strictEqual(guy.hp, 93);

        guy.chains.takeDamage.add('invincible', 10, () => {});
        guy.takeDamage(guy, 50);
        assert.strictEqual(guy.hp, 93, 'invincible has the last word');

        guy.chains.takeDamage.remove('invincible');
        guy.takeDamage(guy, 10);
        assert.strictEqual(guy.hp, 86, 'armor again');

        guy.chains.takeDamage.remove('armor');
        guy.takeDamage(guy, 10);
        assert.strictEqual(guy.hp, 76);
    });

    it('works for enemies and allies hit by spells too', () => {
        const enemy = require('../server/enemy.js').createDummy(5, 5);
        enemy.hp = enemy.totalHp = 10;
        enemy.chains.takeDamage.add('armor', 5, (next, entity, damage) => next(entity, Math.max(0, damage - 1)));
        enemy.takeDamage(enemy, 3);
        assert.strictEqual(enemy.hp, 8);
    });
});
