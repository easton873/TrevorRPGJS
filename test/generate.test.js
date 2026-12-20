'use strict';
// generateMap deals a pool of rooms out into a graph, easiest first, with the boss at the end.
const { describe, it } = require('node:test');
const assert = require('node:assert');
require('./helpers/world.js'); // loads the server modules in the order the app does
const { generateMap, seededRandom } = require('../server/generate.js');
const { createRoom } = require('./helpers/rooms.js');
const { SAFE_PLACE } = require('../server/constants.js');

const doors = (room) => room.friends.filter((f) => f.type == 'door');

function build(seed, difficulties, noExits = []) {
    const town = createRoom(30);
    town.type = SAFE_PLACE;
    town.friends = [];
    const make = (difficulty, i) => ({room: createRoom(20), difficulty, noExits: noExits.includes(i), name: i});
    const start = make(0, 'start');
    const pool = difficulties.map(make);
    const boss = make(9, 'boss');
    const states = [town, start.room, ...pool.map((e) => e.room), boss.room];
    generateMap(states, town, start, pool, boss, seededRandom(seed));
    return {states, town, start, pool, boss};
}

describe('generateMap', () => {
    it('connects every room, both ways, and every door faces the room it leads to', () => {
        const {states} = build(1, [1, 2, 2, 2, 2, 2, 2, 2]);
        states.forEach((room, index) => doors(room).forEach((door) => {
            assert.notStrictEqual(door.destination, null, 'every door leads somewhere');
            assert.ok(doors(states[door.destination]).some((back) => back.destination === index), 'and back');
        }));
        const seen = new Set([0]);
        const queue = [0];
        while (queue.length) doors(states[queue.pop()]).forEach((d) => { if (!seen.has(d.destination)) { seen.add(d.destination); queue.push(d.destination); } });
        assert.strictEqual(seen.size, states.length, 'all reachable from the town');
    });

    it('never puts two doors on one side of a room', () => {
        for (let seed = 0; seed < 50; ++seed) {
            build(seed, [1, 2, 2, 2, 2, 2, 2, 2, 2, 2]).states.forEach((room) => {
                const sides = doors(room).map((d) => d.pos.direction);
                assert.strictEqual(new Set(sides).size, sides.length);
            });
        }
    });

    it('lays easier rooms down before harder ones', () => {
        const {states, pool} = build(3, [2, 1, 2, 1, 0, 2]);
        const order = pool.map((e) => ({d: e.difficulty, index: states.indexOf(e.room)}));
        // Depth in the graph never decreases from an easier room to a harder one it hangs off.
        pool.forEach((entry) => {
            const parent = states[findEntranceDest(entry.room)];
            const parentEntry = pool.find((e) => e.room === parent);
            if (parentEntry) assert.ok(parentEntry.difficulty <= entry.difficulty);
        });
        assert.strictEqual(order.length, 6);
    });

    it('hangs the boss off the last room placed, and nothing off the boss', () => {
        const {states, boss} = build(5, [1, 2, 2, 2]);
        assert.strictEqual(doors(boss.room).length, 1);
        assert.ok(states[findEntranceDest(boss.room)] !== states[0]);
    });

    it('hangs nothing off rooms marked noExits', () => {
        for (let seed = 0; seed < 30; ++seed) {
            const {pool} = build(seed, [2, 2, 2, 2, 2, 2], [0, 1, 2]);
            pool.filter((e) => e.noExits).forEach((e) => assert.strictEqual(doors(e.room).length, 1));
        }
    });

    it('builds the same map from the same seed', () => {
        const shape = (b) => b.states.map((room) => doors(room).map((d) => [d.pos.direction, d.destination].join(':')).join(','));
        assert.deepStrictEqual(shape(build(7, [1, 2, 2, 2, 2])), shape(build(7, [1, 2, 2, 2, 2])));
    });
});

function findEntranceDest(room) {
    return room.friends.find((f) => f.entrance).destination;
}
