import { RESPAWN_SECONDS } from '../config.js';
import { byId } from './dom.js';
import { showScreen } from './screens.js';

const countDown = byId('timerDisplay');
const respawnBtn = byId('respawnBtn');

let interval = null;

function respawn() {
    respawnBtn.hidden = true;
    showScreen('game');
}

export function initDeathScreen() {
    respawnBtn.addEventListener('click', respawn);
}

export function switchToRespawnScreen(waitTime = RESPAWN_SECONDS) {
    if (interval !== null) return; // countdown already running
    showScreen('death');
    respawnBtn.hidden = true;
    countDown.textContent = waitTime;
    let timer = waitTime;
    interval = setInterval(() => {
        if (timer > 1) {
            timer -= 1;
            countDown.textContent = timer;
        } else {
            respawnBtn.hidden = false;
            countDown.textContent = "";
            clearInterval(interval);
            interval = null;
        }
    }, 1000);
}
