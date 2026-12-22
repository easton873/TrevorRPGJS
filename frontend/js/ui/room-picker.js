// Debug: the popup the "teleport room" spell opens. It lists the rooms of the tier you are in; picking one asks the
// server to put you at its entrance.

import { socket } from '../net/socket.js';
import { byId, el } from './dom.js';
import { showScreen } from './screens.js';

const list = byId('roomPickerList');

function close() {
    showScreen('game');
}

function pick(id) {
    socket.emit('teleportRoom', id);
    close();
}

export function initRoomPicker() {
    byId('roomPickerCancelBtn').addEventListener('click', close);
}

/** The server sent the rooms we can go to: [{id, name}]. */
export function openRoomPicker(rooms) {
    if (!Array.isArray(rooms) || rooms.length === 0) return; // nowhere to go (we are in a room of our own)
    list.replaceChildren(...rooms.map((room) => el('li', { class: 'shop-row' }, [
        el('span', { class: 'shop-row__name', text: room.name }),
        el('button', { class: 'btn btn--sm', type: 'button', text: 'Go', onclick: () => pick(room.id) }),
    ])));
    showScreen('roomPicker');
}
