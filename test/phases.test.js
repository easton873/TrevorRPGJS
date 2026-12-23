'use strict';
// The game's flow: a short first run (starter, basic spawner, summoner) while the safe place has only
// the upgrader, trainer and nurse; beating the summoner brings the banker and teacher and the difficulty 2
// rooms; beating the boss at the end of those brings the hirer, and they repeat.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
delete process.env.HAND_BUILT_MAP; // these tests are about the generated map
const w = require('./helpers/world.js');
const { progress, resetProgress } = require('../server/progress.js');
const { resetRoomsOnSafeArrival, gameLoop } = require('../server/game.js');
const { findArrivalDoor } = require('../server/friends.js');
const { createTutorialRoom } = require('../server/db.js');
const { skipScene } = require('../server/scenes.js');

const states = w.rooms;
const town = states[0];
const SUMMONER = 16, BANK = 17, HOSPITAL = 18, HOUSE = 19, BOSS = 4, STARTER = 1, BASIC = 12;
const doors = (room) => room.friends.filter((f) => f.type == 'door' && !f.disabled); // (a disabled door is there to look at and does nothing)
const allDoors = (room) => room.friends.filter((f) => f.type == 'door');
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
    if (room.scene){ // a cut scene (the boss's intro) began and froze the room: skip it
        skipScene(room);
        gameLoop(states);
    }
    Object.keys(room.players).forEach((id) => delete room.players[id]);
};

describe('the first run', () => {
    beforeEach(() => { resetProgress(); arriveInTown(); });

    it('starts with the upgrader and trainer (in their house) and the nurse (in the hospital); nobody is out in the open', () => {
        assert.deepStrictEqual(npcs(town), []);
        assert.deepStrictEqual(npcs(states[HOUSE]), ['trainer', 'upgrader']);
        assert.deepStrictEqual(npcs(states[HOSPITAL]), ['nurse']);
        assert.ok(!doors(town).some((d) => d.building && d.destination === BANK), 'the bank is built but its door is shut');
        const bankDoor = allDoors(town).find((d) => d.building && d.destination === BANK);
        assert.ok(bankDoor && bankDoor.disabled, 'but it is drawn: it is there, and does nothing');
        assert.ok(allDoors(town).filter((d) => d.building).length === 3, 'all three buildings have their doors in the wall');
        assert.ok(doors(town).some((d) => d.building && d.destination === HOSPITAL), 'the hospital is open from the start');
        assert.ok(doors(town).some((d) => d.building && d.destination === HOUSE), 'and so is the house');
    });

    it('gives no prompt at the bank door until the first boss is beaten, and then it works', () => {
        const stand = () => {
            const door = allDoors(town).find((d) => d.building && d.destination === BANK);
            const { player } = w.addPlayer(town, { x: door.landing.x, y: door.landing.y });
            gameLoop(states);
            const prompted = player.door !== null && player.door !== undefined;
            delete town.players[Object.keys(town.players).find((id) => town.players[id] === player)];
            return prompted;
        };
        assert.strictEqual(stand(), false, 'a shut door does nothing');
        beat(SUMMONER);
        arriveInTown();
        assert.strictEqual(stand(), true, 'once the first boss is beaten it is a door like the others');
    });

    it('goes starter, basic spawner, summoner, and the summoner leads back to the safe place', () => {
        const next = (room) => doors(room).filter((d) => !d.entrance && !d.exit && !d.building).map((d) => d.destination);
        assert.deepStrictEqual(next(town), [STARTER]);
        assert.deepStrictEqual(next(states[STARTER]), [BASIC]);
        assert.deepStrictEqual(next(states[BASIC]), [SUMMONER]);
        assert.ok(doors(states[SUMMONER]).some((d) => d.exit && d.destination === 0));
        assert.strictEqual(reachable().size, 6);
    });

    it('has a 12x12 tutorial with eight dummies in two even rows, a line walker behind them, and a door that needs all nine dead', () => {
        const room = createTutorialRoom();
        assert.strictEqual(room.gridsize, 12);
        assert.strictEqual(room.enemies.length, 9);
        assert.ok(room.enemies.every((e) => e.pos.x >= 0 && e.pos.x < 12 && e.pos.y >= 0 && e.pos.y < 12), 'inside the room');
        const dummies = room.enemies.filter((e) => e.color === '#FFFFFF');
        const walkers = room.enemies.filter((e) => e.color === '#FFFF00');
        assert.strictEqual(dummies.length, 8);
        assert.strictEqual(walkers.length, 1);
        const rows = [...new Set(dummies.map((e) => e.pos.y))].sort((a, b) => a - b);
        assert.strictEqual(rows.length, 2, 'two rows');
        rows.forEach((y) => {
            const xs = dummies.filter((e) => e.pos.y === y).map((e) => e.pos.x).sort((a, b) => a - b);
            assert.strictEqual(xs.length, 4, 'four in each');
            const gaps = xs.slice(1).map((x, k) => x - xs[k]);
            assert.ok(gaps.every((g) => g === gaps[0]), 'evenly spaced: ' + xs);
            assert.strictEqual(xs[0], 11 - xs[3], 'and as far from one side as the other');
        });
        assert.ok(walkers[0].pos.y < rows[0], 'the line walker is at the back, behind the dummies');
        const exit = doors(room).find((d) => d.exit);
        assert.strictEqual(exit.requiredKills, 9);
        assert.strictEqual(exit.instance, 'intro', 'it leads to the intro, which leads to the town');
        assert.deepStrictEqual({ x: exit.pos.x, y: exit.pos.y }, { x: 5, y: 0 }, 'in the middle of the top wall');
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
        // Each one is a coin flip, so all six can be the same kind: only check that every one is a shooter or a chaser.
        const shoots = (m) => m.moves && m.moves.magicbolt;
        const chases = (m) => m.range === 20 && !Object.keys(m.moves).length;
        assert.ok(minions.every((m) => shoots(m) || chases(m)), 'each shoots or chases');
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

    it('leaves no way to get within reach of the exit door while the wall is up', () => {
        const room = states[SUMMONER];
        w.resetRoom(room);
        const exit = doors(room).find((d) => d.exit);
        const entrance = doors(room).find((d) => d.entrance);
        const second = exit.pos.direction % 2 == 1 ? { x: exit.pos.x + 1, y: exit.pos.y } : { x: exit.pos.x, y: exit.pos.y + 1 };
        const nearExit = (x, y) => Math.hypot(x - exit.pos.x, y - exit.pos.y) <= 1 || Math.hypot(x - second.x, y - second.y) <= 1;
        const blocked = (x, y) => { const o = room.obstacles.lookup[x] && room.obstacles.lookup[x][y]; return !!(o && o.unpassable); };
        // walk everywhere a player can walk from the entrance, a step at a time
        const seen = new Set([entrance.pos.x + ',' + entrance.pos.y]);
        const queue = [{ x: entrance.pos.x, y: entrance.pos.y }];
        while (queue.length) {
            const here = queue.pop();
            [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
                const x = here.x + dx, y = here.y + dy;
                if (x < 0 || y < 0 || x >= room.gridsize || y >= room.gridsize || blocked(x, y) || seen.has(x + ',' + y)) return;
                seen.add(x + ',' + y);
                queue.push({ x, y });
            });
        }
        assert.ok(seen.size > 100, 'the player can walk around the room');
        const reachable = [...seen].map((k) => k.split(',').map(Number)).filter(([x, y]) => nearExit(x, y));
        assert.deepStrictEqual(reachable, [], 'no square next to the door can be reached');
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
        assert.deepStrictEqual(npcs(town), ['teacher']);
        assert.ok(doors(town).some((d) => d.building && d.destination === BANK), 'and the bank opens');
        const seen = reachable();
        assert.ok(seen.has(BOSS));
        [STARTER, BASIC, SUMMONER].forEach((i) => assert.ok(!seen.has(i), 'room ' + i + ' is not in the map'));
        assert.strictEqual(seen.size, 1 + 12 + 1 + 3, 'the town, the twelve difficulty 2 rooms, the boss, the bank, the hospital and the house');
    });

    it('brings the hirer when the boss at the end of those is beaten, and keeps dealing the same rooms', () => {
        beat(SUMMONER);
        arriveInTown();
        assert.ok(!npcs(town).includes('hirer'));
        w.resetRoom(states[BOSS]);
        beat(BOSS);
        assert.ok(states[BOSS].obstacles.content.every((o) => !o.gate), 'the hole is gone');
        arriveInTown();
        assert.deepStrictEqual(npcs(town), ['hirer', 'teacher']);
        assert.strictEqual(reachable().size, 17);
    });

    it('puts the hole back for the next run', () => {
        beat(BOSS);
        arriveInTown();
        assert.ok(states[BOSS].obstacles.content.some((o) => o.gate));
        assert.ok(states[BOSS].enemies.some((e) => e.boss));
    });
});
