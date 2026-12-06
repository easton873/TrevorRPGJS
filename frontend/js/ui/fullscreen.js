import { byId } from './dom.js';

const fullscreenBtn = byId('fullscreenBtn');

function isFullscreen() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
}

export function enterFullscreen() {
    const body = document.body;
    const request = body.requestFullscreen || body.webkitRequestFullscreen;
    if (!request) return;
    // Some browsers reject (e.g. no user gesture) - the game still works without it.
    Promise.resolve(request.call(body)).catch(() => {});
}

export function initFullscreen() {
    fullscreenBtn.addEventListener('click', enterFullscreen);
    const sync = () => { fullscreenBtn.hidden = isFullscreen(); };
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
}
