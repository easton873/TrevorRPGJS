import { byId } from '../dom.js';
import { act, closeNpcScreen, getPlayer, openNpcScreen } from './session.js';

const goldView = byId('runnerGold');
const savingsView = byId('runnerSavings');
const sendBtn = byId('runnerSendBtn');

function refresh() {
    const player = getPlayer();
    goldView.textContent = player.gold;
    savingsView.textContent = player.savings;
    sendBtn.disabled = !(player.gold > 0);
}

export function initRunner() {
    byId('runnerDoneBtn').addEventListener('click', closeNpcScreen);
    sendBtn.addEventListener('click', () => {
        act('sendRunner');
        closeNpcScreen(); // he's off
    });
}

export function openRunner() {
    openNpcScreen('runner', refresh);
    refresh();
}
