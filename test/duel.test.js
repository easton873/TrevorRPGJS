'use strict';
// Duel: a bolt that, on hitting an enemy, takes the caster and that enemy to a private 10x10 room for a
// fight to the death. The winner goes back where they were; if the caster dies, the enemy goes home wounded.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');

const KEY_TRAVEL = 84; // 't'
const KEY_SPACE = 32;

describe('duel', () => {
    let engine, hero, friend, battle, target, bystander, h;
    const arenas = () => Object.values(engine.temporaryRooms());
    const arenaOf = (id) => arenas().find((room) => room.players[id]);
    const run = (n) => { for (let i = 0; i < n; i++) engine.tick(); };

    function walkThroughTheDoor(client, id) {
        w.rooms[w.SAFE_ROOM].players[id].pos = { x: 14, y: 1, direction: 1 };
        engine.tick();
        client.handle('keydown', KEY_TRAVEL);
    }

    beforeEach(() => {
        w.rooms.forEach(w.resetRoom);
        engine = w.createEngine();
        hero = w.connect(engine, 'hero');
        hero.handle('joinGame', 'red', 'Hero', 0);
        walkThroughTheDoor(hero, 'hero');
        battle = w.rooms[w.BATTLE_ROOM];
        h = battle.players.hero;
        h.moves.duel = w.createAll().duel;
        h.currentMove = 'duel';
        h.mana = h.totalMana = 100;
        h.pos = { x: 3, y: 3, direction: w.RIGHT };
        [target, bystander] = battle.enemies.filter((e) => e.pos);
        target.pos.x = 8; target.pos.y = 3;
        target.hp = target.totalHp = 10;
        bystander.pos.x = 17; bystander.pos.y = 17;
        battle.enemies.forEach((e) => { if (e !== target && e !== bystander && e.pos) { e.pos.x = 18; e.pos.y = 18; } });
    });

    const cast = () => hero.handle('keydown', KEY_SPACE);

    it('takes the caster and only the enemy that was hit to a private 10x10 room', () => {
        const others = battle.enemies.length - 1;
        cast();
        run(10);
        const arena = arenaOf('hero');
        assert.ok(arena, 'the caster is in an arena');
        assert.strictEqual(arena.gridsize, 10);
        assert.deepStrictEqual(arena.enemies, [target]);
        assert.strictEqual(battle.enemies.length, others, 'the rest of the enemies stayed');
        assert.ok(!battle.enemies.includes(target));
        assert.strictEqual(battle.players.hero, undefined);
        assert.strictEqual(arena.friends.length, 0, 'no door out');
    });

    it('the winner is brought back to where they stood, after a short wait', () => {
        h.gold = 0;
        target.gold = 7;
        cast();
        run(10);
        const arena = arenaOf('hero');
        target.hp = 0;
        run(3);
        assert.ok(arenaOf('hero'), 'still in the arena for a moment');
        run(15);
        assert.ok(battle.players.hero, 'back in the room they left');
        assert.deepStrictEqual([h.pos.x, h.pos.y], [3, 3]);
        assert.deepStrictEqual(Object.keys(engine.temporaryRooms()), [], 'arena gone');
        assert.ok(!battle.enemies.includes(target), 'the beaten enemy is gone for good');
        assert.strictEqual(h.gold, target.gold, 'the winner got the gold');
        assert.ok(hero.last('changeRoom'));
    });

    it('if the caster dies the enemy goes back to where it was, with the health it has left', () => {
        cast();
        let before; // where it stood the frame before it was pulled in (it can move one square in that frame)
        for (let i = 0; i < 30 && battle.enemies.includes(target); i++) {
            before = { x: target.pos.x, y: target.pos.y };
            engine.tick();
        }
        assert.ok(!battle.enemies.includes(target), 'it was pulled into the arena');
        run(2);
        target.hp = 4;
        h.hp = 0;
        hero.handle('death', 0);
        assert.deepStrictEqual(Object.keys(engine.temporaryRooms()), [], 'arena gone');
        assert.ok(w.rooms[w.SAFE_ROOM].players.hero, 'respawned in town');
        assert.ok(battle.enemies.includes(target), 'the enemy is back');
        assert.strictEqual(target.hp, 4);
        assert.ok(Math.abs(target.pos.x - before.x) <= 1 && Math.abs(target.pos.y - before.y) <= 1,
            'back where it was pulled from, not at its arena square');
    });

    it('the enemy is not sent back to a room that was refreshed meanwhile', () => {
        friend = w.connect(engine, 'friend');
        friend.handle('joinGame', 'blue', 'Buddy', 0);
        walkThroughTheDoor(friend, 'friend');
        cast();
        run(10);
        const door = battle.friends.find((f) => f.type === 'door' && f.pos.y === battle.gridsize - 1);
        battle.players.friend.pos = { x: door.pos.x, y: door.pos.y - 1, direction: 3 };
        engine.tick();
        friend.handle('keydown', KEY_TRAVEL); // the last player leaves: the room is refreshed
        assert.ok(!battle.players.friend);
        const fresh = battle.enemies.length;
        h.hp = 0;
        hero.handle('death', 0);
        assert.strictEqual(battle.enemies.length, fresh, 'no second copy of the dueled enemy');
        assert.ok(!battle.enemies.includes(target));
    });

    it('a disconnect in the arena also sends the enemy home', () => {
        cast();
        run(10);
        hero.connection.disconnect();
        assert.deepStrictEqual(Object.keys(engine.temporaryRooms()), []);
        assert.ok(battle.enemies.includes(target));
    });

    it('does nothing from inside an arena', () => {
        cast();
        run(10);
        const arena = arenaOf('hero');
        arena.enemies[0].pos.x = 5; arena.enemies[0].pos.y = 4;
        h.currentMove = 'duel';
        h.pos = { x: 2, y: 4, direction: w.RIGHT };
        cast();
        run(5);
        assert.strictEqual(arenas().length, 1);
    });

    it('does not work on a boss', () => {
        w.rooms.forEach(w.resetRoom);
        const boss = w.rooms[w.BOSS_ROOM];
        const { id, player } = w.addPlayer(boss, { moves: ['duel'], current: 'duel', x: 3, y: 3 });
        // the boss is made of segments: its hits never name a real enemy
        assert.ok(boss.enemies.some((e) => e.segments));
        const before = boss.enemies.length;
        w.shootProjectile(boss, id);
        w.tick(30, player);
        assert.strictEqual(boss.transfers.length, 0);
        assert.strictEqual(boss.enemies.length, before);
    });
});
