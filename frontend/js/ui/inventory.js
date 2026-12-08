// The spell menu (press I): every spell you own, and the 10 hot keys they can be
// equipped to. Rearranging is click-based: click a hot key slot to select it, then
// click another slot to swap them, or a spell to put it there.

import { socket } from '../net/socket.js';
import { byId, el } from './dom.js';
import {
    clearSlot, equippedCount, firstEmptySlot, keyLabel, normalize, placeSpell, swapSlots
} from './hotbar.js';
import { showScreen } from './screens.js';
import { showToast } from './toast.js';

const screen = byId('inventoryScreen');
const slotList = byId('inventorySlots');
const spellList = byId('inventorySpells');
const hint = byId('inventoryHint');

let player = null;        // newest copy of our player from the server
let pending = null;       // the hotbar we just asked for, until the server confirms it
let selectedSlot = null;
let renderedKey = '';

export const isInventoryOpen = () => !screen.hidden;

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

    spellList.replaceChildren(...names.map((name) => {
        const slot = hotbar.indexOf(name);
        const move = player.moves[name];
        return el('li', { class: 'shop-row' }, [
            el('span', { class: 'shop-row__name', text: name }),
            el('span', { class: 'shop-row__cost', text: "Lv " + move.level }),
            el('button', {
                type: 'button',
                class: 'btn btn--sm',
                onclick: () => onSpellClick(name),
                text: slot >= 0 ? "Key " + keyLabel(slot) : (selectedSlot !== null ? "Use here" : "Equip"),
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
    renderedKey = JSON.stringify([names, hotbar, selectedSlot]);
}

/** Called with every new frame: keeps an open menu in step with the server. */
export function refreshInventory(latest) {
    player = latest;
    if (!isInventoryOpen()) return;
    if (pending && sameHotbar(pending, normalize(player.hotbar))) pending = null;
    const key = JSON.stringify([Object.keys(player.moves), currentHotbar(), selectedSlot]);
    if (key !== renderedKey) render();
}

export function openInventory() {
    if (!player) return;
    pending = null;
    selectedSlot = null;
    showScreen('inventory');
    render();
}

export function closeInventory() {
    if (!isInventoryOpen()) return;
    pending = null;
    selectedSlot = null;
    showScreen('game');
}

export function toggleInventory() {
    if (isInventoryOpen()) closeInventory();
    else openInventory();
}

export function initInventory() {
    byId('inventoryBtn').addEventListener('click', openInventory);
    byId('inventoryDoneBtn').addEventListener('click', closeInventory);
    byId('inventoryClearBtn').addEventListener('click', onClear);
}
