// Pure hotbar helpers used by the spell menu (frontend/js/ui/hotbar.js).
import { describe, it } from 'node:test';
import assert from 'node:assert';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const front = (file) => pathToFileURL(path.join(import.meta.dirname, '..', 'frontend', 'js', file)).href;
const { keyLabel, placeSpell, swapSlots, clearSlot, firstEmptySlot, isFull, normalize } = await import(front('ui/hotbar.js'));

const bar = (...names) => normalize(names);

describe('hotbar helpers', () => {
    it('labels slots 1-9 then 0', () => {
        assert.deepStrictEqual([0, 1, 8, 9].map(keyLabel), ['1', '2', '9', '0']);
    });

    it('placing an unequipped spell replaces the slot', () => {
        assert.deepStrictEqual(placeSpell(bar('a', 'b'), 'c', 1), bar('a', 'c'));
    });

    it('placing an equipped spell swaps it with whatever was in the target slot', () => {
        assert.deepStrictEqual(placeSpell(bar('a', 'b', null), 'a', 2), bar(null, 'b', 'a'));
        assert.deepStrictEqual(placeSpell(bar('a', 'b'), 'a', 1), bar('b', 'a'));
    });

    it('swaps two slots, including with an empty one', () => {
        assert.deepStrictEqual(swapSlots(bar('a', null), 0, 1), bar(null, 'a'));
    });

    it('never clears the last equipped spell', () => {
        assert.deepStrictEqual(clearSlot(bar('a', 'b'), 0), bar(null, 'b'));
        const one = bar('a');
        assert.strictEqual(clearSlot(one, 0), one);
    });

    it('does not mutate its input', () => {
        const original = bar('a', 'b');
        placeSpell(original, 'c', 0);
        swapSlots(original, 0, 1);
        clearSlot(original, 0);
        assert.deepStrictEqual(original, bar('a', 'b'));
    });

    it('knows when it is full', () => {
        assert.strictEqual(firstEmptySlot(bar('a', null)), 1);
        assert.strictEqual(isFull(normalize(Array(10).fill('x'))), true);
        assert.strictEqual(isFull(bar('a')), false);
    });
});
