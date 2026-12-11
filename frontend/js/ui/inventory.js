// The "Rearrange spells" view of the teacher screen: every spell you own, and the
// 10 hot keys they can be equipped to. Rearranging is click-based: click a hot key
// slot to select it, then click another slot to swap them, or a spell to put it there.

import { socket } from '../net/socket.js';
import { fetchStatic } from '../net/static-data.js';
import { byId, el } from './dom.js';
import {
    clearSlot, equippedCount, firstEmptySlot, keyLabel, normalize, placeSpell, swapSlots
} from './hotbar.js';
import { ALL, classFilterOptions, matchesClassFilter } from './class-filter.js';
import { showToast } from './toast.js';

const slotList = byId('inventorySlots');
const spellList = byId('inventorySpells');
const hint = byId('inventoryHint');
const classFilter = byId('inventoryClassFilter');

let player = null;        // newest copy of our player from the server
let pending = null;       // the hotbar we just asked for, until the server confirms it
let selectedSlot = null;
let renderedKey = '';
let active = false;
let classesByName = {}; // spell name -> its class tags, from the teacher's catalog (frames don't carry them)

const sameHotbar = (a, b) => a.length === b.length && a.every((name, i) => name === b[i]);
const currentHotbar = () => pending || normalize(player.hotbar);

function commit(next) {
    pending = next;
    socket.emit('hotbar', next);
    render();
}

function onSlotClick(slot) {
    const hotbar = currentHotbar();
    if (selectedSlot === null) {
        selectedSlot = slot;
        render();
    } else if (selectedSlot === slot) {
        selectedSlot = null;
        render();
    } else {
        const from = selectedSlot;
        selectedSlot = null;
        commit(swapSlots(hotbar, from, slot));
    }
}

function onSpellClick(name) {
    const hotbar = currentHotbar();
    if (selectedSlot !== null) {
        const slot = selectedSlot;
        selectedSlot = null;
        commit(placeSpell(hotbar, name, slot));
        return;
    }
    if (hotbar.includes(name)) {
        showToast("Select a hot key slot first to move " + name + ".");
        return;
    }
    const slot = firstEmptySlot(hotbar);
    if (slot < 0) {
        showToast("All 10 hot keys are in use. Select a slot to replace first.");
        return;
    }
    commit(placeSpell(hotbar, name, slot));
}

function onClear() {
    const next = clearSlot(currentHotbar(), selectedSlot);
    selectedSlot = null;
    if (next === currentHotbar()) {
        showToast("At least one spell must stay equipped.");
        render();
        return;
    }
    commit(next);
}

function render() {
    const hotbar = currentHotbar();
    const names = Object.keys(player.moves);

    slotList.replaceChildren(...hotbar.map((name, slot) => el('li', {}, [
        el('button', {
            type: 'button',
            class: 'hotkey' + (name ? ' is-filled' : '') + (slot === selectedSlot ? ' is-selected' : ''),
            onclick: () => onSlotClick(slot),
            'aria-pressed': String(slot === selectedSlot),
        }, [
            el('span', { class: 'hotkey__key', text: keyLabel(slot) }),
            el('span', { class: 'hotkey__name', text: name || 'Empty' }),
        ]),
    ])));

    spellList.replaceChildren(...names.filter((name) => matchesClassFilter({ classes: classesByName[name] }, classFilter.value)).map((name) => {
        const slot = hotbar.indexOf(name);
        const move = player.moves[name];
        return el('li', { class: 'shop-row' }, [
            el('span', { class: 'shop-row__name', text: name }),
            el('span', { class: 'shop-row__cost', text: "Lv " + move.level }),
            el('button', {
                type: 'button',
                class: 'btn btn--sm',
                onclick: () => onSpellClick(name),
                text: slot >= 0 ? "On key " + keyLabel(slot) : (selectedSlot !== null ? "Use here" : "Equip"),
            }),
        ]);
    }));

    byId('inventoryClearBtn').disabled = selectedSlot === null || hotbar[selectedSlot] === null;
    const full = firstEmptySlot(hotbar) < 0;
    hint.textContent = selectedSlot !== null
        ? "Slot " + keyLabel(selectedSlot) + " selected: click another slot to swap, or a spell to put it here."
        : full
            ? "All 10 hot keys are in use. Select a slot, then pick the spell that should go there."
            : equippedCount(hotbar) + " of 10 hot keys in use. Select a slot to rearrange.";
    renderedKey = JSON.stringify([names, hotbar, selectedSlot, classFilter.value]);
}

/** Called with every new frame: keeps the open view in step with the server. */
export function refreshInventory(latest) {
    player = latest;
    if (!active) return;
    if (pending && sameHotbar(pending, normalize(player.hotbar))) pending = null;
    const key = JSON.stringify([Object.keys(player.moves), currentHotbar(), selectedSlot, classFilter.value]);
    if (key !== renderedKey) render();
}

/** Start showing the view (the caller reveals its container). */
export function startRearranging() {
    if (!player) return false;
    active = true;
    pending = null;
    selectedSlot = null;
    classFilter.value = ALL;
    render();
    // the class of each spell, so the list can be filtered (until it arrives, spells count as misc)
    fetchStatic('teacherMoves').then((moves) => {
        classesByName = {};
        for (const key in moves) classesByName[moves[key].name] = moves[key].classes || [];
        if (active) render();
    }).catch(() => {});
    return true;
}

export function stopRearranging() {
    active = false;
    pending = null;
    selectedSlot = null;
}

export function initInventory() {
    byId('inventoryClearBtn').addEventListener('click', onClear);
    classFilter.replaceChildren(...classFilterOptions().map(([value, text]) => el('option', { value, text })));
    classFilter.value = ALL;
    classFilter.addEventListener('change', () => { if (active) render(); });
}
