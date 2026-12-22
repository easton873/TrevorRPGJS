import { KEY, VIEW_SIZE } from '../config.js';
import { sendKey } from '../net/socket.js';
import { cameraY } from '../state.js';
import { byId } from './dom.js';

const interactBtn = byId('interactBtn');

// Mimic keyboard auto-repeat: fire once on press, then after a short delay
// keep firing at a steady rate until the button is released.
const REPEAT_DELAY_MS = 400;
const REPEAT_INTERVAL_MS = 100;

function bind(id, keyCode, { repeat = false } = {}) {
    const btn = byId(id);
    if (!repeat) {
        btn.addEventListener('click', () => sendKey(keyCode));
        return;
    }

    let delayTimer = null;
    let repeatTimer = null;

    const stop = () => {
        clearTimeout(delayTimer);
        clearInterval(repeatTimer);
        delayTimer = repeatTimer = null;
    };

    btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        stop();
        sendKey(keyCode);
        delayTimer = setTimeout(() => {
            repeatTimer = setInterval(() => sendKey(keyCode), REPEAT_INTERVAL_MS);
        }, REPEAT_DELAY_MS);
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
        btn.addEventListener(type, stop);
    }
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
}

export function initMobileControls() {
    bind('upBtn', KEY.UP, { repeat: true });
    bind('leftBtn', KEY.LEFT, { repeat: true });
    bind('rightBtn', KEY.RIGHT, { repeat: true });
    bind('downBtn', KEY.DOWN, { repeat: true });
    bind('shootingBtn', KEY.SHOOT, { repeat: true });
    bind('toggleMoveBtn', KEY.TOGGLE_MOVE);
    bind('skipSceneBtn', KEY.SKIP_SCENE);
    bind('continueSceneBtn', KEY.CONTINUE_SCENE);
}

// The contextual "Tap to talk / travel" button floats above or below the
// player, whichever keeps it from covering them.
export function setupInteractBtn(message, keyCode, y) {
    const nearTop = y - cameraY <= VIEW_SIZE / 2;   // where the player is on the screen
    interactBtn.classList.toggle('interact-btn--bottom', nearTop);
    interactBtn.classList.toggle('interact-btn--top', !nearTop);
    interactBtn.hidden = false;
    if (interactBtn.textContent !== message) interactBtn.textContent = message;
    interactBtn.onclick = () => sendKey(keyCode);
}

export function resetInteractBtn() {
    interactBtn.hidden = true;
}
