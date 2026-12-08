// Pure helpers for the spell hotbar: an array of HOTBAR_SIZE slots, each a spell
// name or null. Slot 0 is key 1, ..., slot 8 is key 9 and slot 9 is key 0.
// Every function returns a new array and leaves its argument alone.

import { HOTBAR_SIZE } from '../config.js';

/** The key a slot is bound to: slots 0-8 are keys 1-9, slot 9 is key 0. */
export const keyLabel = (slot) => String((slot + 1) % 10);

export const firstEmptySlot = (hotbar) => hotbar.indexOf(null);

export const isFull = (hotbar) => firstEmptySlot(hotbar) < 0;

export const equippedCount = (hotbar) => hotbar.filter((name) => name !== null).length;

/** Put `spell` in `slot`. If it was already equipped elsewhere, the two slots swap. */
export function placeSpell(hotbar, spell, slot) {
    const next = hotbar.slice();
    const from = next.indexOf(spell);
    const displaced = next[slot];
    next[slot] = spell;
    if (from >= 0 && from !== slot) next[from] = displaced;
    return next;
}

export function swapSlots(hotbar, a, b) {
    const next = hotbar.slice();
    [next[a], next[b]] = [next[b], next[a]];
    return next;
}

/** Empty a slot, unless that would leave nothing equipped. */
export function clearSlot(hotbar, slot) {
    if (hotbar[slot] === null || equippedCount(hotbar) <= 1) return hotbar;
    const next = hotbar.slice();
    next[slot] = null;
    return next;
}

/** A hotbar from whatever the server sent, always HOTBAR_SIZE long. */
export function normalize(hotbar) {
    const next = Array.isArray(hotbar) ? hotbar.slice(0, HOTBAR_SIZE) : [];
    while (next.length < HOTBAR_SIZE) next.push(null);
    return next;
}
