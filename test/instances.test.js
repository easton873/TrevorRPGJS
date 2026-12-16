'use strict';
// The instance machinery is open for extension: a new kind of instance room is one registered type, and
// the engine needs no change (see server/instances.js).
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const w = require('./helpers/world.js');
const path = require('path');
const { registerInstanceType } = require(path.join(__dirname, '..', 'server', 'instances.js'));
const { findRoom } = require(path.join(__dirname, '..', 'server', 'rooms.js'));

const KEY_TRAVEL = 84; // 't'

describe('a new instance type', () => {
    let engine, client, battle, calls;

    beforeEach(() => {
        calls = { start: 0, tick: 0, empty: 0 };
        registerInstanceType('vault', {
            start(world, room, request, origin) {
                calls.start++;
                const vault = w.db.createRestRoom(room); // any room will do for this test
                return { room: vault, travelers: [{ player: request.player, x: 1, y: 2 }], data: { secret: 42, origin2: origin } };
            },
            onTick() { calls.tick++; },
            onEmpty() { calls.empty++; },
        });
        w.rooms.forEach(w.resetRoom);
        engine = w.createEngine();
        client = w.connect(engine, 'hero');
        client.handle('joinGame', 'red', 'Hero', 0);
        w.rooms[w.SAFE_ROOM].players.hero.pos = { x: 14, y: 1, direction: 1 };
        engine.tick();
        client.handle('keydown', KEY_TRAVEL);
        battle = w.rooms[w.BATTLE_ROOM];
    });

    const ask = () => battle.transfers.push({ kind: 'vault', player: battle.players.hero });

    it('is started, ticked and told when it is empty, with no engine changes', () => {
        ask();
        engine.tick();
        const [key] = Object.keys(engine.instances());
        assert.ok(key.startsWith('vault'));
        const vault = engine.instances()[key];
        assert.strictEqual(vault.instance.secret, 42, 'the type\'s data is kept on the instance');
        assert.strictEqual(vault.instance.kind, 'vault');
        assert.strictEqual(vault.instance.origin, w.BATTLE_ROOM);
        assert.deepStrictEqual([vault.players.hero.pos.x, vault.players.hero.pos.y], [1, 2]);
        assert.strictEqual(vault.allowsInstances, false, 'no instances inside an instance');
        assert.strictEqual(findRoom({ states: w.rooms, instances: engine.instances() }, key), vault);
        engine.tick();
        assert.ok(calls.tick >= 1);
        assert.strictEqual(calls.empty, 0);
        client.connection.disconnect();
        assert.strictEqual(calls.empty, 1);
        assert.deepStrictEqual(Object.keys(engine.instances()), []);
    });

    it('a type that declines (returns null) changes nothing', () => {
        registerInstanceType('vault', { start() { return null; } });
        ask();
        engine.tick();
        assert.deepStrictEqual(Object.keys(engine.instances()), []);
        assert.ok(battle.players.hero, 'still where they were');
    });

    it('an unknown kind is ignored, and the world keeps running', () => {
        battle.transfers.push({ kind: 'nonsense', player: battle.players.hero });
        engine.tick();
        assert.deepStrictEqual(Object.keys(engine.instances()), []);
        assert.ok(battle.players.hero);
    });

    it('normal rooms allow instances, the town does not', () => {
        assert.strictEqual(battle.allowsInstances, true);
        assert.strictEqual(w.rooms[w.SAFE_ROOM].allowsInstances, false);
    });
});
