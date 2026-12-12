// The class filter and the upgrader's spell list (pure helpers in frontend/js/ui).
import { describe, it } from 'node:test';
import assert from 'node:assert';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const front = (file) => pathToFileURL(path.join(import.meta.dirname, '..', 'frontend', 'js', file)).href;
const { classFilterOptions, matchesClassFilter, ALL, MISC } = await import(front('ui/class-filter.js'));
const { upgradableMoves } = await import(front('ui/npc/upgrade-order.js'));

describe('class filter', () => {
    it('offers all, every class, and misc', () => {
        const values = classFilterOptions().map(([value]) => value);
        assert.deepStrictEqual(values, [ALL, '0', '1', '2', '3', '4', '5', MISC]);
    });

    it('matches spells by class tag', () => {
        const heal = { classes: [1] };
        const plain = { classes: [] };
        assert.ok(matchesClassFilter(heal, ALL) && matchesClassFilter(plain, ALL));
        assert.ok(matchesClassFilter(heal, '1') && !matchesClassFilter(heal, '0'));
        assert.ok(matchesClassFilter(plain, MISC) && !matchesClassFilter(heal, MISC));
        assert.ok(matchesClassFilter({}, MISC), 'no tags at all is misc');
    });
});

describe('upgrader list', () => {
    const move = (name, skillPoints) => ({ name, skillPoints });
    const player = {
        moves: { a: move('a', 0), b: move('b', 2), c: move('c', 1), d: move('d', 5) },
        hotbar: ['a', 'b', null, 'c'],
    };

    it('shows only hot key spells, those with skill points first', () => {
        assert.deepStrictEqual(upgradableMoves(player).map((m) => m.name), ['b', 'c', 'a']);
    });

    it('keeps hot key order within each group and copes with a missing hotbar', () => {
        assert.deepStrictEqual(upgradableMoves({ moves: player.moves, hotbar: ['c', 'b'] }).map((m) => m.name), ['c', 'b']);
        assert.deepStrictEqual(upgradableMoves({ moves: player.moves }), []);
    });
});
