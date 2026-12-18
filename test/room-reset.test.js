'use strict';
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const { resetRoomsOnSafeArrival } = require('../server/game.js');

describe('resetting rooms', () => {
    beforeEach(() => w.rooms.forEach(w.resetRoom));

    function dirty(state) {
        const { id, player } = w.addPlayer(state, { moves: ['healaura', 'damageaura'], current: 'healaura' });
        w.shootProjectile(state, id);
        w.tick(3, player);
        assert.ok(state.projectiles.length > 0);
        delete state.players[id];
    }

    it('leaves an empty battle room alone until someone reaches the safe place', () => {
        const state = w.rooms[w.BATTLE_ROOM];
        dirty(state);
        resetRoomsOnSafeArrival(w.rooms, state);   // arriving in another battle room changes nothing
        assert.ok(state.projectiles.length > 0);
        resetRoomsOnSafeArrival(w.rooms, w.rooms[w.SAFE_ROOM]);
        assert.strictEqual(state.projectiles.length, 0);
    });

    it('waits for every player to be back in a safe place', () => {
        const state = w.rooms[w.BATTLE_ROOM];
        const other = w.rooms[w.BOSS_ROOM];
        dirty(state);
        const { id, player } = w.addPlayer(other, { moves: ['healaura'], current: 'healaura' });
        w.shootProjectile(other, id);
        w.tick(2, player);
        resetRoomsOnSafeArrival(w.rooms, w.rooms[w.SAFE_ROOM]);
        assert.ok(state.projectiles.length > 0, 'an empty room is kept while a player is still out');
        assert.ok(other.projectiles.length > 0, 'and so is the room they are in');
        delete other.players[id];
        resetRoomsOnSafeArrival(w.rooms, w.rooms[w.SAFE_ROOM]);
        assert.strictEqual(state.projectiles.length, 0);
        assert.strictEqual(other.projectiles.length, 0);
    });
});
