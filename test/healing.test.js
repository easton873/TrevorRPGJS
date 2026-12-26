'use strict';
// Every heal spell heals player teammates as well as allies, and never past max health.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');

describe('healing', () => {
    let state;
    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        state = w.rooms[w.BATTLE_ROOM];
    });

    // A caster at (3,3) and a hurt teammate (40/100) elsewhere in the room.
    function scene(spell, friendAt) {
        const caster = w.addPlayer(state, { moves: [spell], current: spell });
        caster.player.totalHp = 100;
        caster.player.hp = 100;
        const friend = w.addPlayer(state, Object.assign({ name: 'Buddy', color: 'blue' }, friendAt));
        friend.player.totalHp = 100;
        friend.player.hp = 40;
        w.tick(1); // so the game knows both players are on the same team, as in real play
        return { caster, friend };
    }

    const cast = (caster, ticks) => {
        w.shootProjectile(state, caster.id);
        w.tick(ticks, caster.player);
    };

    for (const [spell, friendAt] of [['heal', { x: 6 }], ['healbeam', { x: 7 }], ['healwave', { x: 5 }]]) {
        it(spell + ' heals a player teammate', () => {
            const { caster, friend } = scene(spell, friendAt);
            cast(caster, 10);
            assert.ok(friend.player.hp > 40, 'health went up: 40 -> ' + friend.player.hp);
            assert.ok(friend.player.hp <= 100);
        });
    }

    it('healaura heals teammates inside it, and the caster too', () => {
        const { caster, friend } = scene('healaura', { x: 2, y: 3 });
        caster.player.hp = 50;
        cast(caster, 20);
        assert.ok(friend.player.hp > 40, 'teammate: 40 -> ' + friend.player.hp);
        assert.ok(caster.player.hp > 50, 'caster: 50 -> ' + caster.player.hp);
    });

    it('healaura earns experience every tick, for each target it heals, and needs more of it per level', () => {
        const { caster } = scene('healaura', { x: 2, y: 3 });
        caster.player.hp = 50; // hurt, so healing them counts too
        const aura = caster.player.moves.healaura;
        const bolt = w.createAll().magicbolt;
        assert.ok(aura.nextLevel > bolt.nextLevel, 'a level costs more than a normal spell: ' + aura.nextLevel + ' vs ' + bolt.nextLevel);

        w.shootProjectile(state, caster.id);
        const gained = [];
        for (let i = 0; i < 4; i++) {
            const before = aura.xp;
            w.tick(1, caster.player);
            gained.push(aura.xp - before);
        }
        assert.ok(gained.every((n) => n > 0), 'experience every tick: ' + gained);
        assert.ok(gained.every((n) => n >= 2), 'and for both the caster and the teammate inside it: ' + gained);
        assert.strictEqual(aura.level, 1, 'a few ticks are not enough for a level');

        // one experience point short of a level: the next tick in the aura levels it up
        const needed = aura.nextLevel;
        aura.xp = needed - 1;
        w.tick(1, caster.player);
        assert.ok(aura.level >= 2, 'it levelled up');
        assert.strictEqual(aura.skillPoints, aura.level - 1);
        assert.ok(aura.nextLevel - needed > 100, 'and the next level costs more again: ' + (aura.nextLevel - needed));
    });

    for (const [spell, friendAt] of [['heal', { x: 6 }], ['healbeam', { x: 7 }], ['healwave', { x: 5 }], ['regen', { x: 6 }], ['healaura', { x: 2 }]]) {
        it(spell + ' earns experience only when it gives health back', () => {
            const { caster, friend } = scene(spell, friendAt);
            const move = caster.player.moves[spell];
            friend.player.hp = friend.player.totalHp;
            cast(caster, 20);
            assert.strictEqual(move.xp, 0, 'nothing to heal');

            state.projectiles.length = 0;
            friend.player.hp = 40;
            caster.player.counter = 99;
            cast(caster, 20);
            assert.ok(friend.player.hp > 40);
            assert.ok(move.xp > 0, 'it healed, so it counts');
        });
    }

    it('a healer ally levels its spell only when it gives health back', () => {
        const { caster, friend } = scene('summon healer', { x: 20, y: 20 });
        const move = caster.player.moves['summon healer'];
        cast(caster, 6);
        friend.player.hp = friend.player.totalHp;
        friend.player.pos = { x: 7, y: 3, direction: w.RIGHT };
        w.tick(30, caster.player);
        assert.strictEqual(move.xp, 0, 'nothing to heal');
        friend.player.hp = 40;
        w.tick(30, caster.player);
        assert.ok(move.xp > 0);
    });

    it('a healer ally heals player teammates', () => {
        const { caster, friend } = scene('summon healer', { x: 20, y: 20 });
        cast(caster, 30);
        assert.ok(state.allies.some((a) => a.type === 'healer'), 'the healer was summoned');
        assert.strictEqual(state.allies.find((a) => a.type === 'healer').color, '#f2f2f2', 'drawn as a white wizard');
        friend.player.pos = { x: 7, y: 3, direction: w.RIGHT };
        w.tick(30, caster.player);
        assert.ok(friend.player.hp > 40, '40 -> ' + friend.player.hp);
    });

    it('healbeam still heals allies', () => {
        const { caster } = scene('healbeam', { x: 20, y: 20 });
        const skeleton = w.createSkeleton(caster.player, w.createAll()['summon skeleton'], { x: 9, y: 3, direction: w.RIGHT });
        skeleton.totalHp = 100;
        skeleton.hp = 40;
        state.allies.push(skeleton);
        w.tick(1);
        cast(caster, 6);
        assert.ok(skeleton.hp > 40);
    });

    it('never heals a player past max health', () => {
        const { caster, friend } = scene('healbeam', { x: 7 });
        friend.player.hp = 98;
        cast(caster, 6);
        assert.strictEqual(friend.player.hp, 100);
    });

    it('never heals an ally past max health', () => {
        const { caster } = scene('healbeam', { x: 20, y: 20 });
        const skeleton = w.createSkeleton(caster.player, w.createAll()['summon skeleton'], { x: 6, y: 3, direction: w.RIGHT });
        skeleton.totalHp = 100;
        skeleton.hp = 98;
        state.allies.push(skeleton);
        w.tick(1);
        cast(caster, 6);
        assert.strictEqual(skeleton.hp, 100);
    });

    it('keeps displayed health tidy after many small heals (no 40.30000000000001)', () => {
        const { caster, friend } = scene('healaura', { x: 2, y: 3 });
        cast(caster, 25);
        assert.strictEqual(Math.round(friend.player.hp * 10) / 10, friend.player.hp);
    });
});
