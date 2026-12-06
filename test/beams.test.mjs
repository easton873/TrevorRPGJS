// How the client draws lightning-style beams (frontend/js/render/projectiles.js).
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const front = (file) => pathToFileURL(path.join(import.meta.dirname, '..', 'frontend', 'js', file)).href;

const calls = [];
const ctx = new Proxy({}, {
    get: (t, k) => (k in t ? t[k] : (...args) => { calls.push([k, ...args]); }),
    set: (t, k, v) => { t[k] = v; return true; },
});
globalThis.document = { createElement: () => ({}) }; // images are only created, never loaded

const state = await import(front('state.js'));
state.setCanvas({ getContext: () => ctx, width: 600, height: 600 });
state.setSize(20);
state.setClientId('me');
const { paintProjectiles } = await import(front('render/projectiles.js'));

const pos = (x, y, direction = 2) => ({ x, y, direction });
const filled = () => calls.filter((c) => c[0] === 'fillRect');

describe('beams', () => {
    beforeEach(() => { calls.length = 0; });

    it('draw a lightning bolt from the caster to its target', () => {
        paintProjectiles({ type: 'lightning', pos: pos(3, 3), targetPos: pos(8, 3), shooter: 'me' });
        assert.strictEqual(filled().length, 1);
        // one cell tall, from just past the caster (cell 3 + 1) to the target 5 cells away
        assert.deepStrictEqual(filled()[0].slice(1), [80, 60, 100, 20]);
    });

    it('draw an upward bolt', () => {
        paintProjectiles({ type: 'lightning', pos: pos(3, 8, 1), targetPos: pos(3, 2), shooter: 'me' });
        assert.strictEqual(filled().length, 1);
    });

    it('draw a heal beam the same way', () => {
        paintProjectiles({ type: 'healbeam', pos: pos(3, 3), targetPos: pos(7, 3), shooter: 'me' });
        assert.strictEqual(filled().length, 1);
    });

    for (const type of ['lightning', 'healbeam']) {
        it('skip a ' + type + ' that has no end point instead of throwing', () => {
            assert.doesNotThrow(() => paintProjectiles({ type, pos: pos(3, 3), shooter: 'me' }));
            assert.strictEqual(filled().length, 0);
        });
    }

    it('draw a chain lightning path and an empty placeholder without throwing', () => {
        assert.doesNotThrow(() => paintProjectiles({ type: 'chainlightning', pos: pos(5, 3), area: [{ x: 4, y: 3 }, { x: 5, y: 3 }], shooter: 'me' }));
        assert.doesNotThrow(() => paintProjectiles({ pos: pos(-1, -1), shooter: null }));
    });
});
