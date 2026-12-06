import { KEY } from '../config.js';
import { sendKey } from '../net/socket.js';
import { canvas, size } from '../state.js';
import { byId } from './dom.js';

const interactBtn = byId('interactBtn');

function bind(id, keyCode) {
    byId(id).addEventListener('click', () => sendKey(keyCode));
}

export function initMobileControls() {
    bind('upBtn', KEY.UP);
    bind('leftBtn', KEY.LEFT);
    bind('rightBtn', KEY.RIGHT);
    bind('downBtn', KEY.DOWN);
    bind('shootingBtn', KEY.SHOOT);
    bind('toggleMoveBtn', KEY.TOGGLE_MOVE);
}

// The contextual "Tap to talk / travel" button floats above or below the
// player, whichever keeps it from covering them.
export function setupInteractBtn(message, keyCode, y) {
    const gridsize = canvas.width / size;
    const nearTop = y <= gridsize / 2;
    interactBtn.classList.toggle('interact-btn--bottom', nearTop);
    interactBtn.classList.toggle('interact-btn--top', !nearTop);
    interactBtn.hidden = false;
    if (interactBtn.textContent !== message) interactBtn.textContent = message;
    interactBtn.onclick = () => sendKey(keyCode);
}

export function resetInteractBtn() {
    interactBtn.hidden = true;
}
