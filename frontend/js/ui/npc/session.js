// State shared by every NPC screen: the newest copy of our player from the server and whether
// an NPC screen is open. Screens never change the player themselves: they ask the server for
// what they want with act(), and the server answers with the player as it really is.

import { socket } from '../../net/socket.js';
import { showScreen } from '../screens.js';

let currPlayer = null;
let active = false;
let onUpdate = null; // redraws whichever screen is open

export const getPlayer = () => currPlayer;
export const setPlayer = (player) => { currPlayer = player; };
export const isNpcScreenOpen = () => active;

/** The server sent a fresh copy of the player: show it on the open screen. */
export function updatePlayer(player) {
    currPlayer = player;
    if (active && onUpdate) onUpdate();
}

/** Ask the server to do something at the NPC: act('trainHealth'), act('deposit', 50)... */
export function act(action, arg, extra) {
    socket.emit('npc', action, arg, extra);
}

/** `redraw` is called whenever the player changes while the screen is open. */
export function openNpcScreen(name, redraw) {
    active = true;
    onUpdate = redraw;
    showScreen(name);
}

export function closeNpcScreen() {
    active = false;
    onUpdate = null;
    currPlayer = null;
    showScreen('game');
}
