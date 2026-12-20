'use strict';
// A landmine goes off for an enemy on its square or any of the 8 around it, and for nothing farther.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');

const room = () => w.rooms[w.BATTLE_ROOM];

function layMine() {
    const state = room();
    w.resetRoom(state);
    state.enemies = state.enemiesFunc();
    const { id, player } = w.addPlayer(state, { x: 5, y: 5, moves: ['landmine'], current: 'landmine' });
    w.shootProjectile(state, id);
    const mine = state.projectiles.find((p) => p.type === 'landmine');
    assert.ok(mine, 'the mine was laid');
    state.enemies.forEach((e) => { e.pos.x = 18; e.pos.y = 18; }); // out of the way
    return { state, mine, enemy: state.enemies[0] };
}

const goesOff = (state, mine) => mine.range === -1 || state.projectiles.some((p) => p.type !== 'landmine');

describe('landmine', () => {
    beforeEach(() => w.rooms.forEach(w.resetRoom));

    const around = [];
    for (let dx = -1; dx <= 1; ++dx) for (let dy = -1; dy <= 1; ++dy) around.push([dx, dy]);

    for (const [dx, dy] of around) {
        it(`goes off for an enemy at ${dx},${dy} from it`, () => {
            const { state, mine, enemy } = layMine();
            enemy.pos.x = mine.pos.x + dx;
            enemy.pos.y = mine.pos.y + dy;
            w.tick(1);
            assert.ok(goesOff(state, mine));
        });
    }

    for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2], [2, 2], [-2, -2], [3, 1]]) {
        it(`does not go off for an enemy ${dx},${dy} from it`, () => {
            const { state, mine, enemy } = layMine();
            enemy.pos.x = mine.pos.x + dx;
            enemy.pos.y = mine.pos.y + dy;
            w.tick(1);
            assert.ok(!goesOff(state, mine));
        });
    }
});
