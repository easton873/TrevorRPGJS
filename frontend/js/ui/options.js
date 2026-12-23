// The options gear (computers only) and its menu. For now the one option is the view size: how many squares the
// camera shows across and down. VIEW_SIZE is the most zoomed in; the slider lets a player zoom out from there.
// The choice is remembered in the browser.

import { MAX_VIEW_SIZE, VIEW_SIZE } from '../config.js';
import { canvas, setSize, setViewSize } from '../state.js';
import { isMobile } from '../util/device.js';
import { byId } from './dom.js';

const STORAGE_KEY = 'viewSize';
const STEP = 2;

const gear = byId('optionsBtn');
const menu = byId('optionsMenu');
const slider = byId('viewSizeSlider');
const valueText = byId('viewSizeValue');

function clamp(value) {
    const number = Math.round(Number(value));
    if (!Number.isFinite(number)) return VIEW_SIZE;
    return Math.min(MAX_VIEW_SIZE, Math.max(VIEW_SIZE, number));
}

function saved() {
    try {
        return clamp(localStorage.getItem(STORAGE_KEY) ?? VIEW_SIZE);
    } catch (e) {
        return VIEW_SIZE; // storage can be switched off
    }
}

/** Zoom to `squares` across and down, and redraw at that size from the next frame. */
export function applyViewSize(squares) {
    const value = clamp(squares);
    setViewSize(value);
    if (canvas) setSize(canvas.width / value); // before the game starts the canvas does not exist; joining uses the view size
    slider.value = value;
    valueText.textContent = value + ' x ' + value;
    try {
        localStorage.setItem(STORAGE_KEY, String(value));
    } catch (e) { /* not remembered */ }
}

function toggle(open) {
    menu.hidden = !open;
    gear.setAttribute('aria-expanded', String(open));
}

export function initOptions() {
    if (isMobile) return; // phones keep the one view size
    slider.min = VIEW_SIZE;
    slider.max = MAX_VIEW_SIZE;
    slider.step = STEP;
    applyViewSize(saved());
    gear.hidden = false;
    gear.addEventListener('click', () => {
        toggle(menu.hidden);
        gear.blur(); // so that Space (cast) and Enter do not press it again
    });
    byId('optionsCloseBtn').addEventListener('click', () => toggle(false));
    slider.addEventListener('input', () => applyViewSize(slider.value));
    slider.addEventListener('change', () => slider.blur()); // so the arrow keys go back to walking
}
