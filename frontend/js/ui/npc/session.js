// State shared by every NPC screen: the player object we're editing locally
// and whether an NPC screen is open. Changes are sent to the server in one
// 'upgrade' message when the player leaves the NPC.

import { socket } from '../../net/socket.js';
import { showScreen } from '../screens.js';

let currPlayer = null;
let active = false;

export const getPlayer = () => currPlayer;
export const setPlayer = (player) => { currPlayer = player; };
export const isNpcScreenOpen = () => active;

export function openNpcScreen(name) {
    active = true;
    showScreen(name);
}

/** Send local changes to the server and drop our copy. */
export function commitPlayer() {
    socket.emit('upgrade', currPlayer);
    currPlayer = null;
}

export function closeNpcScreen() {
    active = false;
    showScreen('game');
    commitPlayer();
}
