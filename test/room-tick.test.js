'use strict';
// Each room decides what it does beyond the steps every room shares: the game loop runs the shared steps,
// then calls room.onTick (see server/room-behaviors.js).
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const path = require('path');
const w = require('./helpers/world.js');
const { createPlace, createBattlePlace, emptyList, emptyObstacles } = require(path.join(__dirname, '..', 'server', 'room-factories.js'));
const { gameLoop } = require(path.join(__dirname, '..', 'server', 'game.js'));
const { battleTick, safeTick } = require(path.join(__dirname, '..', 'server', 'room-behaviors.js'));

describe('room ticks', () => {
    let room;
    beforeEach(() => {
        room = createBattlePlace(10, emptyList, emptyList, [], emptyObstacles, 'stone_floor', 'x.mp3');
    });

    it('a battle room gets the battle behavior and a safe room the safe one', () => {
        assert.strictEqual(room.onTick, battleTick);
        const safe = createPlace(10, emptyList, emptyList, [], emptyObstacles, 'grass', 0, 'x.mp3');
        assert.strictEqual(safe.onTick, safeTick);
    });

    it('a room with its own onTick has it called every frame, with the room', () => {
        let seen = [];
        room.onTick = (state) => seen.push(state);
        w.addPlayer(room, { x: 1, y: 1 });
        gameLoop([room]);
        gameLoop([room]);
        assert.deepStrictEqual(seen, [room, room]);
    });

    it('is not called for a room nobody is in', () => {
        let calls = 0;
        room.onTick = () => calls++;
        gameLoop([room]);
        assert.strictEqual(calls, 0);
        w.addPlayer(room, { x: 1, y: 1 });
        gameLoop([room]);
        assert.strictEqual(calls, 1);
    });

    it('runs after the shared steps: it sees this frame\'s players and projectiles already updated', () => {
        const { player } = w.addPlayer(room, { x: 1, y: 1 });
        const before = player.counter;
        let counterSeen = null;
        room.onTick = () => { counterSeen = player.counter; };
        player.speed = 5; // so the action counter visibly climbs each frame
        gameLoop([room]);
        assert.ok(counterSeen > before || counterSeen === player.speed, 'handlePlayers had already run');
        assert.strictEqual(room.goodGuys.length, 1, 'goodGuys was already built');
    });

    it('a room with no onTick at all still runs the shared steps', () => {
        room.onTick = null;
        const { player } = w.addPlayer(room, { x: 1, y: 1 });
        player.mana = 0;
        player.manaRecharge = 1;
        gameLoop([room]);
        assert.strictEqual(player.mana, 1, 'the shared player step ran (mana regenerated)');
    });

    it('the battle and safe behaviors still do their jobs', () => {
        const { player } = w.addPlayer(room, { x: 1, y: 1 });
        const { createSlowEffect, giveEffect } = require(path.join(__dirname, '..', 'server', 'effects.js'));
        giveEffect(player, createSlowEffect(player, 100, 5));
        assert.ok(Object.keys(player.effects).length > 0);
        gameLoop([room]);
        assert.ok(Object.keys(player.effects).length > 0, 'a battle room leaves effects running');
        room.onTick = safeTick;
        gameLoop([room]);
        assert.strictEqual(Object.keys(player.effects).length, 0, 'a safe room cleanses them');
    });
});
