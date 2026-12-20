'use strict';
// The lightning and lava rooms can have a door on any side, so nothing blocks the middle of any wall.
// The orb room's walls leave two squares clear at both ends.
const { describe, it } = require('node:test');
const assert = require('node:assert');
const states = require('../server/db.js').states;

const find = (pred) => states.find(pred);
const lightning = find((s) => s.enemies.some((e) => e.moves && e.moves.lightning));
const orb = find((s) => s.enemies.some((e) => e.moves && e.moves.magicorb));
const lava = find((s) => !s.spawner && s.gridsize === 30 && s.enemies.some((e) => e.moves && e.moves['walled in']) &&
    s.obstacles.content.some((o) => o.image === 'fire'));

const blocked = (room, x, y) => room.obstaclesFunc().content.some((o) =>
    x >= o.pos.x && x < o.pos.x + o.dimensions.x && y >= o.pos.y && y < o.pos.y + o.dimensions.y);

// The two squares of a door on each side, and two squares in from each.
function doorCells(size) {
    const c = Math.floor((size - 1) / 2);
    const cells = [];
    for (let depth = 0; depth < 3; ++depth) {
        for (const along of [c, c + 1]) {
            cells.push([along, depth], [along, size - 1 - depth], [depth, along], [size - 1 - depth, along]);
        }
    }
    return cells;
}

describe('rooms with a door on any side', () => {
    for (const [name, room] of [['lightning', lightning], ['lava', lava]]) {
        it(`${name}: nothing stands in front of a door on any of the four sides`, () => {
            assert.ok(room, 'found the room');
            doorCells(room.gridsize).forEach(([x, y]) => assert.ok(!blocked(room, x, y), `${x},${y} is clear`));
        });
    }

    it('lightning: still has a lava border everywhere else', () => {
        assert.ok(blocked(lightning, 0, 0) && blocked(lightning, 19, 19) && blocked(lightning, 1, 5) && blocked(lightning, 18, 14));
    });

    it('orb: the dividing walls stop two squares short of the south wall (and the north one)', () => {
        const walls = orb.obstaclesFunc().content;
        assert.strictEqual(walls.length, 2);
        walls.forEach((wall) => {
            assert.strictEqual(wall.pos.y, 2);
            assert.strictEqual(wall.pos.y + wall.dimensions.y, orb.gridsize - 2);
        });
    });

});
