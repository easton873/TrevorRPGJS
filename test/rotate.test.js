'use strict';
// Rooms are built entered-from-the-bottom and rotated into place.
const { describe, it } = require('node:test');
const assert = require('node:assert');
require('./helpers/world.js'); // loads the server modules in the order the app does
const { UP, RIGHT, DOWN, LEFT } = require('../server/constants.js');
const { rotateRoom, orientRoom } = require('../server/rotate.js');
const { findEntrance, findArrivalDoor, connectRooms } = require('../server/friends.js');
const { createPos } = require('../server/algorithm/move.js');
const { createBoss } = require('../server/enemy.js');
const { createRoom } = require('./helpers/rooms.js');

const cells = (room) => {
    const out = [];
    room.obstacles.content.forEach((o) => {
        for (let x = 0; x < o.dimensions.x; ++x) for (let y = 0; y < o.dimensions.y; ++y) out.push((o.pos.x + x) + ',' + (o.pos.y + y));
    });
    return out.sort();
};

describe('rotateRoom', () => {
    it('turns the entrance door and everything else a quarter turn clockwise', () => {
        const room = createRoom(10);
        rotateRoom(room, 1);
        const door = findEntrance(room);
        assert.deepStrictEqual([door.pos.x, door.pos.y, door.pos.direction], [0, 4, LEFT]); // bottom -> left
        const chaser = room.enemies.find((e) => e.color === '#885511');
        assert.deepStrictEqual([chaser.pos.x, chaser.pos.y], [10 - 2 - 1, 7]); // (7, 2) -> (7, 7)
        const walker = room.enemies.find((e) => e.color === '#FFFF00');
        assert.strictEqual(walker.pos.direction, LEFT); // DOWN turned a quarter clockwise
        assert.deepStrictEqual(cells(room), ['4,2', '4,3', '4,4', '4,5']); // the 4x1 wall at (2,5) stands up
        const npc = room.friends.find((f) => f.type === 'trainer');
        assert.deepStrictEqual([npc.pos.x, npc.pos.y], [10 - 3 - 1, 1]);
    });

    it('is the same room after four turns, and rotated enemies keep coming back rotated after a reset', () => {
        const room = createRoom(10);
        const before = JSON.stringify([room.enemies.map((e) => e.pos), cells(room), room.friends.map((f) => f.pos)]);
        rotateRoom(room, 4);
        rotateRoom(room, 1);
        rotateRoom(room, 3);
        assert.strictEqual(JSON.stringify([room.enemies.map((e) => e.pos), cells(room), room.friends.map((f) => f.pos)]), before);
        rotateRoom(room, 2);
        const fresh = room.enemiesFunc().find((e) => e.color === '#885511');
        assert.deepStrictEqual([fresh.pos.x, fresh.pos.y], [10 - 7 - 1, 10 - 2 - 1]);
        assert.deepStrictEqual(cells(createRoomObstaclesOnly(room)), cells(room));
    });

    it('rotates a boss with its segments', () => {
        const room = createRoom(30, [createBoss(createPos(2, 10), 100, '#FFFFFF', 5, 100)]);
        rotateRoom(room, 1);
        const boss = room.enemies[0];
        assert.deepStrictEqual([boss.pos.x, boss.pos.y], [30 - 10 - 2, 2]);
        const main = boss.segments.find((s) => s.main);
        assert.ok(main.pos === boss.pos, 'segments share the boss position');
        // (-2, 2) turned is (-2, -2); (2, 2) turned is (-2, 2)
        assert.deepStrictEqual(boss.segments.map((s) => [s.offset.x, s.offset.y]), [[0, 0], [-2, -2], [-2, 2]]);
    });
});

function createRoomObstaclesOnly(room) {
    return { obstacles: room.obstaclesFunc() };
}

describe('orientRoom and connectRooms', () => {
    it('turns a room until its entrance is on the side asked for', () => {
        for (const side of [UP, RIGHT, DOWN, LEFT]) {
            const room = createRoom(10);
            orientRoom(room, side);
            assert.strictEqual(findEntrance(room).pos.direction, side);
        }
    });

    it('hangs a child off a parent with the doors facing each other, and you arrive at the door you came through', () => {
        const parent = createRoom(10);
        parent.friends.length = 0;
        const child = createRoom(10);
        const states = [parent, child];
        connectRooms(states, parent, LEFT, child, 3);
        const out = parent.friends.find((f) => f.type === 'door');
        assert.deepStrictEqual([out.pos.x, out.pos.y, out.pos.direction, out.destination, out.requiredKills], [0, 4, LEFT, 1, 3]);
        const entrance = findEntrance(child);
        assert.strictEqual(entrance.pos.direction, RIGHT);
        assert.strictEqual(entrance.destination, 0);
        assert.strictEqual(findArrivalDoor(child, 0), entrance);
        assert.strictEqual(findArrivalDoor(parent, 1), out);
    });
});
