// The "Show: all / Classic / Heal / ... / Misc" dropdown the teacher uses on both of his screens.

import { PLAYER_CLASSES } from '../config.js';

export const ALL = 'all';
export const MISC = 'misc';

/** [value, label] pairs for the dropdown's options. */
export function classFilterOptions() {
    return [[ALL, "All spells"], ...PLAYER_CLASSES.map((c) => [String(c.id), c.label]), [MISC, "Misc"]];
}

/** Whether a spell (anything with a `classes` list) passes the dropdown's current choice. */
export function matchesClassFilter(move, choice) {
    if (choice === ALL) return true;
    const tags = move.classes || [];
    return choice === MISC ? tags.length === 0 : tags.includes(parseInt(choice));
}
