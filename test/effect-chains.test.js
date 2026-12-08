'use strict';
// Effects change speed and damage through chains of handlers (server/chain.js) instead of
// overwriting the stat, so they can't leave it wrong, whatever order they come and go in.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const { createChain, getSpeed } = require('../server/chain.js');
const { createSlowEffect, createFreezeEffect, handleEffects, removeAllEffects } = require('../server/effects.js');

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

    it('same priority runs in the order added; adding a name again replaces it', () => {
        const order = [];
        const chain = createChain(() => order.push('base'));
        chain.add('a', 5, (next) => { order.push('a'); return next(); });
        chain.add('b', 5, (next) => { order.push('b'); return next(); });
        chain();
        assert.deepStrictEqual(order, ['a', 'b', 'base']);
        order.length = 0;
        chain.add('a', 5, (next) => { order.push('a2'); return next(); });
        chain();
        assert.deepStrictEqual(order, ['b', 'a2', 'base']);
        assert.ok(chain.has('a') && !chain.has('zzz'));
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
            const give = (effect) => { guy.effects[effect.name] = effect; };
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

            it('removeAllEffects puts everything back at once', () => {
                give(createSlowEffect(guy, 100, 20));
                give(createFreezeEffect(guy, 100));
                run(1);
                removeAllEffects(guy);
                assert.strictEqual(getSpeed(guy), base);
            });
        });
    }

    it('a frozen player cannot move until it thaws', () => {
        const { player } = w.addPlayer(room, { x: 3, y: 3 });
        player.effects.freeze = createFreezeEffect(player, 20);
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

describe('after dying and in town', () => {
    let engine, client;
    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        engine = w.createEngine();
        client = w.connect(engine, 'p');
        client.handle('joinGame', 'red', 'Pat', 0);
    });

    it('a player who dies frozen and slowed respawns at normal speed with no effects', () => {
        const player = w.rooms[0].players.p;
        player.effects.freeze = createFreezeEffect(player, 1000);
        player.effects.slow = createSlowEffect(player, 1000, 20);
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
        player.effects.slow = createSlowEffect(player, 1000, 20);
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
        player.effects.slow = createSlowEffect(player, 10, 20);
        player.effects.freeze = createFreezeEffect(player, 10);
        assert.doesNotThrow(() => JSON.stringify(paintableNpcPlayer(player)));
        assert.ok(player.effects.slow, "the real player keeps its effects");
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
