import { KEY } from '../config.js';
import { sendKey } from '../net/socket.js';
import { cameraY, viewSize } from '../state.js';
import { byId } from './dom.js';
import { initJoystick } from './joystick.js';
import { startRepeat } from './key-repeat.js';

const interactBtn = byId('interactBtn');

function bind(id, keyCode, { repeat = false } = {}) {
    const btn = byId(id);
    if (!repeat) {
        btn.addEventListener('click', () => sendKey(keyCode));
        return;
    }

    let held = null;
    const stop = () => {
        if (held) held.stop();
        held = null;
    };

    btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        stop();
        held = startRepeat(() => sendKey(keyCode));
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
        btn.addEventListener(type, stop);
    }
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
}

export function initMobileControls() {
    initJoystick();
    bind('shootingBtn', KEY.SHOOT, { repeat: true });
    bind('toggleMoveBtn', KEY.TOGGLE_MOVE);
    bind('endScoutBtn', KEY.END_SCOUT); // (on computers too)
    bind('skipSceneBtn', KEY.SKIP_SCENE);
    bind('continueSceneBtn', KEY.CONTINUE_SCENE);
}

// The contextual "Tap to talk / travel" button floats above or below the
// player, whichever keeps it from covering them.
export function setupInteractBtn(message, keyCode, y) {
    const nearTop = y - cameraY <= viewSize / 2;   // where the player is on the screen
    interactBtn.classList.toggle('interact-btn--bottom', nearTop);
    interactBtn.classList.toggle('interact-btn--top', !nearTop);
    interactBtn.hidden = false;
    if (interactBtn.textContent !== message) interactBtn.textContent = message;
    interactBtn.onclick = () => sendKey(keyCode);
}

export function resetInteractBtn() {
    interactBtn.hidden = true;
}
