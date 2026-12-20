'use strict';
// The game's flow: a short first run (tutorial, starter, basic spawner, summoner) while the safe place has only
// the upgrader, trainer and nurse; beating the summoner brings the banker and teacher and the difficulty 2
// rooms; beating the boss at the end of those brings the hirer, and they repeat.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
delete process.env.HAND_BUILT_MAP; // these tests are about the generated map
const w = require('./helpers/world.js');
const { progress, resetProgress } = require('../server/progress.js');
const { resetRoomsOnSafeArrival, gameLoop } = require('../server/game.js');
const { findArrivalDoor } = require('../server/friends.js');

const states = w.rooms;
const town = states[0];
const TUTORIAL = 16, SUMMONER = 17, BOSS = 4, STARTER = 1, BASIC = 12;
const doors = (room) => room.friends.filter((f) => f.type == 'door');
const npcs = (room) => room.friends.filter((f) => f.type != 'door').map((f) => f.type).sort();
const arriveInTown = () => resetRoomsOnSafeArrival(states, town);
const reachable = () => {
    const seen = new Set([0]);
    const queue = [0];
    while (queue.length) doors(states[queue.pop()]).forEach((d) => { if (!seen.has(d.destination)) { seen.add(d.destination); queue.push(d.destination); } });
    return seen;
};
const beat = (index) => { // a boss is beaten when it is gone and a tick goes by with someone in the room
    const room = states[index];
    w.addPlayer(room);
    room.enemies = room.enemies.filter((e) => !e.boss);
    gameLoop(states);
    Object.keys(room.players).forEach((id) => delete room.players[id]);
};

describe('the first run', () => {
    beforeEach(() => { resetProgress(); arriveInTown(); });

    it('starts with only the upgrader, trainer and nurse in the safe place', () => {
        assert.deepStrictEqual(npcs(town), ['nurse', 'trainer', 'upgrader']);
    });

    it('goes tutorial, starter, basic spawner, summoner, and the summoner leads back to the safe place', () => {
        const next = (room) => doors(room).filter((d) => !d.entrance && !d.exit).map((d) => d.destination);
        assert.deepStrictEqual(next(town), [TUTORIAL]);
        assert.deepStrictEqual(next(states[TUTORIAL]), [STARTER]);
        assert.deepStrictEqual(next(states[STARTER]), [BASIC]);
        assert.deepStrictEqual(next(states[BASIC]), [SUMMONER]);
        assert.ok(doors(states[SUMMONER]).some((d) => d.exit && d.destination === 0));
        assert.strictEqual(reachable().size, 5);
    });

    it('has a 10x10 tutorial with just a dummy and a line walker, and the door needs both dead', () => {
        const room = states[TUTORIAL];
        assert.strictEqual(room.gridsize, 10);
        assert.strictEqual(room.enemies.length, 2);
        assert.deepStrictEqual(room.enemies.map((e) => e.color).sort(), ['#FFFF00', '#FFFFFF']);
        assert.strictEqual(doors(room).find((d) => d.destination === STARTER).requiredKills, 2);
    });

    it('says what to do in the tutorial, and less as it goes', () => {
        const room = states[TUTORIAL];
        room.onTick(room);
        assert.match(room.hint, /SPACE/);
        room.enemies.pop();
        room.onTick(room);
        assert.match(room.hint, /One more/);
        room.enemies.pop();
        room.onTick(room);
        assert.match(room.hint, /door/);
    });

    it('lets you walk back into the safe place from the boss room', () => {
        const door = findArrivalDoor(town, SUMMONER);
        assert.ok(door && door.type == 'door');
    });
});

describe('the summoner', () => {
    beforeEach(() => { resetProgress(); arriveInTown(); });

    it('has 50 hp and keeps calling chasers and shooting chasers, six at a time', () => {
        const room = states[SUMMONER];
        const boss = room.enemies.find((e) => e.boss);
        assert.strictEqual(boss.hp, 50);
        w.addPlayer(room, {x: 9, y: 18});
        for (let i = 0; i < 400; ++i) {
            room.enemies.forEach((e) => { if (e.minion) e.counter = -1e9; }); // keep the minions where they stand
            gameLoop(states);
        }
        const minions = room.enemies.filter((e) => e.minion);
        assert.strictEqual(minions.length, 6);
        assert.ok(minions.some((m) => m.moves && m.moves.magicbolt), 'some shoot');
        assert.ok(minions.some((m) => m.range === 20 && !Object.keys(m.moves).length), 'some chase');
    });

    it('calls one minion every 2 seconds (20 ticks)', () => {
        const room = states[SUMMONER];
        w.resetRoom(room);
        w.addPlayer(room, {x: 9, y: 18});
        const count = () => room.enemies.filter((e) => e.minion).length;
        const counts = [];
        for (let i = 0; i < 100; ++i) {
            room.enemies.forEach((e) => { if (e.minion) e.counter = -1e9; });
            gameLoop(states);
            if (i % 20 == 19) counts.push(count());
        }
        assert.deepStrictEqual(counts, [1, 2, 3, 4, 5]);
    });

    it('is walled off from the exit until it is dead, then the minions go too', () => {
        const room = states[SUMMONER];
        w.resetRoom(room);
        room.enemies.push({minion: true, pos: {x: 1, y: 1}, hp: 1, totalHp: 1, deathFunc: () => false, takeDamage() {}});
        assert.ok(room.obstacles.content.some((o) => o.gate));
        beat(SUMMONER);
        assert.ok(!room.obstacles.content.some((o) => o.gate), 'the wall is gone');
        assert.strictEqual(room.enemies.length, 0);
        assert.ok(progress.firstBossBeaten);
    });
});

describe('after the summoner', () => {
    beforeEach(() => { resetProgress(); arriveInTown(); });

    it('brings the banker and teacher to the safe place and deals out the difficulty 2 rooms and the boss', () => {
        beat(SUMMONER);
        arriveInTown();
        assert.deepStrictEqual(npcs(town), ['banker', 'nurse', 'teacher', 'trainer', 'upgrader']);
        const seen = reachable();
        assert.ok(seen.has(BOSS));
        [TUTORIAL, STARTER, BASIC, SUMMONER].forEach((i) => assert.ok(!seen.has(i), 'room ' + i + ' is not in the map'));
        assert.strictEqual(seen.size, 1 + 12 + 1, 'the town, the twelve difficulty 2 rooms and the boss');
    });

    it('brings the hirer when the boss at the end of those is beaten, and keeps dealing the same rooms', () => {
        beat(SUMMONER);
        arriveInTown();
        assert.ok(!npcs(town).includes('hirer'));
        w.resetRoom(states[BOSS]);
        beat(BOSS);
        assert.ok(states[BOSS].obstacles.content.every((o) => !o.gate), 'the hole is gone');
        arriveInTown();
        assert.deepStrictEqual(npcs(town), ['banker', 'hirer', 'nurse', 'teacher', 'trainer', 'upgrader']);
        assert.strictEqual(reachable().size, 14);
    });

    it('puts the hole back for the next run', () => {
        beat(BOSS);
        arriveInTown();
        assert.ok(states[BOSS].obstacles.content.some((o) => o.gate));
        assert.ok(states[BOSS].enemies.some((e) => e.boss));
    });
});
