'use strict';
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const { resetState, resetPlayerlessState } = require('../server/game.js');

describe('resetting a room', () => {
    beforeEach(() => w.rooms.forEach(w.resetRoom));

    it('removes the auras (and every other projectile) that were left in it', () => {
        const state = w.rooms[w.BATTLE_ROOM];
        const { id, player } = w.addPlayer(state, { moves: ['healaura', 'damageaura'], current: 'healaura' });
        w.shootProjectile(state, id);
        w.tick(3, player);
        assert.ok(state.projectiles.length > 0);
        delete state.players[id];
        resetPlayerlessState(state);
        assert.strictEqual(state.projectiles.length, 0);
    });

    it('leaves a room with players in it alone', () => {
        const state = w.rooms[w.BATTLE_ROOM];
        const { id, player } = w.addPlayer(state, { moves: ['healaura'], current: 'healaura' });
        w.shootProjectile(state, id);
        w.tick(2, player);
        resetPlayerlessState(state);
        assert.ok(state.projectiles.length > 0);
    });
});
