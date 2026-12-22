// Debug: the popup the "teleport room" and "set tier" spells open. The first lists the rooms of the tier you are in;
// picking one asks the server to put you at its entrance. The second lists the tiers; picking one sets the game's tier.

import { socket } from '../net/socket.js';
import { byId, el } from './dom.js';
import { showScreen } from './screens.js';

const list = byId('roomPickerList');
const title = byId('roomPickerTitle');
const hint = byId('roomPickerHint');

function close() {
    showScreen('game');
}

function pick(id) {
    socket.emit('teleportRoom', id);
    close();
}

function pickTier(tier) {
    socket.emit('setTier', tier);
    close();
}

export function initRoomPicker() {
    byId('roomPickerCancelBtn').addEventListener('click', close);
}

/** The server sent the rooms we can go to: [{id, name}]. */
export function openRoomPicker(rooms) {
    if (!Array.isArray(rooms) || rooms.length === 0) return; // nowhere to go (we are in a room of our own)
    title.textContent = 'Teleport to a room';
    hint.hidden = true;
    list.replaceChildren(...rooms.map((room) => el('li', { class: 'shop-row' }, [
        el('span', { class: 'shop-row__name', text: room.name }),
        el('button', { class: 'btn btn--sm', type: 'button', text: 'Go', onclick: () => pick(room.id) }),
    ])));
    showScreen('roomPicker');
}

/** The server sent the tiers we can set: {tiers: [1, 2], current}. */
export function openTierPicker(info) {
    if (!info || !Array.isArray(info.tiers)) return;
    title.textContent = 'Set the tier';
    hint.textContent = 'The map changes once everyone is back in the safe place (right away if that is where you are).';
    hint.hidden = false;
    list.replaceChildren(...info.tiers.map((tier) => el('li', { class: 'shop-row' }, [
        el('span', { class: 'shop-row__name', text: 'Tier ' + tier + (tier === info.current ? ' (current)' : '') }),
        el('button', { class: 'btn btn--sm', type: 'button', text: 'Set', onclick: () => pickTier(tier) }),
    ])));
    showScreen('roomPicker');
}
