// Cut scene drawing: speech bubbles over characters. (The camera is moved in board.js's startFrame.)

import { ctx, size, canvas } from '../state.js';

const FONT_PX_PER_SQUARE = 0.5;   // text height compared with one square, so bubbles scale with the zoom
const MAX_WIDTH_SQUARES = 7;      // wider text wraps onto another line
const PAD_RATIO = 0.6;            // of the text height

function wrap(text, maxWidth) {
    const lines = [];
    let line = '';
    for (const word of text.split(/\s+/)) {
        const tryLine = line ? line + ' ' + word : word;
        if (line && ctx.measureText(tryLine).width > maxWidth) {
            lines.push(line);
            line = word;
        } else {
            line = tryLine;
        }
    }
    if (line) lines.push(line);
    return lines;
}

function roundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

// Like the toasts (components.css): dark brown with a gold edge, but with plain white lettering so long lines are easy to read.
const BUBBLE_FILL = 'rgba(11, 8, 7, 0.97)';
const BUBBLE_BORDER = '#a9792f';
const BUBBLE_TEXT = '#ffffff';
const BUBBLE_FONT = 'sans-serif'; // plain and easy to read (the display font is hard to read in long lines)
const GAP_RATIO = 0.15; // of a square, between the bubble and the head

/** A speech bubble above the square at (x, y) (room coordinates): a rounded rectangle, centered over them. */
export function drawBubble({ x, y, text }) {
    const fontPx = Math.max(12, Math.round(size * FONT_PX_PER_SQUARE));
    ctx.font = fontPx + 'px ' + BUBBLE_FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const lines = wrap(text, size * MAX_WIDTH_SQUARES);
    const pad = fontPx * PAD_RATIO;
    const lineHeight = fontPx * 1.2;
    const textWidth = Math.max(...lines.map((line) => ctx.measureText(line).width));
    const w = textWidth + pad * 2;
    const h = lines.length * lineHeight + pad * 2;
    const left = (x + 0.5) * size - w / 2;
    const top = y * size - size * GAP_RATIO - h;

    ctx.fillStyle = BUBBLE_FILL;
    ctx.strokeStyle = BUBBLE_BORDER;
    ctx.lineWidth = 2;
    roundedRect(left, top, w, h, Math.min(pad * 1.5, h / 2));
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = BUBBLE_TEXT;
    lines.forEach((line, i) => ctx.fillText(line, left + pad, top + pad + i * lineHeight));
}

// A title's letters fly in one after another, each from just above, below, left or right of its place.
const LETTER_DELAY_MS = 60;   // between one letter starting and the next
const LETTER_FLIGHT_MS = 350; // how long one letter takes to arrive
const LETTER_START_DISTANCE = 1.6; // in letter heights
const FLY_FROM = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // above, right, below, left
let titleShown = null; // {text, since}: which title is up, and when it appeared

/** Call when no title is up, so the next one starts its animation from the beginning. */
export function endTitle() {
    titleShown = null;
}

/** Whether the letters of the title that is up are still flying in (the game repaints every frame, not just on the server's ticks, while they are). */
export function titleAnimating() {
    return titleShown !== null && performance.now() - titleShown.since < Array.from(titleShown.text).length * LETTER_DELAY_MS + LETTER_FLIGHT_MS;
}

function easeOut(t) {
    return 1 - Math.pow(1 - t, 3);
}

/** A title card: the whole screen dark (or white, for one that follows a flash) with `text` big in the middle. */
export function drawTitle(text, onWhite) {
    const now = performance.now();
    if (!titleShown || titleShown.text !== text) titleShown = { text: text, since: now };
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = onWhite ? '#ffffff' : 'rgba(11, 8, 7, 0.96)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    let fontPx = Math.max(24, Math.round(canvas.width / 10));
    ctx.font = 'bold ' + fontPx + 'px serif';
    const widthOf = () => Array.from(text).reduce((sum, letter) => sum + ctx.measureText(letter).width, 0);
    const fit = (canvas.width * 0.9) / widthOf();
    if (fit < 1) { // too long for one line: smaller letters
        fontPx = Math.floor(fontPx * fit);
        ctx.font = 'bold ' + fontPx + 'px serif';
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = onWhite ? '#000000' : '#e8b64d';
    if (!onWhite) {
        ctx.shadowColor = 'rgba(217, 164, 65, .5)';
        ctx.shadowBlur = fontPx / 3;
    }
    let x = (canvas.width - widthOf()) / 2;
    const y = canvas.height / 2;
    Array.from(text).forEach((letter, i) => {
        const progress = Math.min(1, Math.max(0, (now - titleShown.since - i * LETTER_DELAY_MS) / LETTER_FLIGHT_MS));
        const left = 1 - easeOut(progress); // 1 at the start of its flight, 0 when it has landed
        const [dx, dy] = FLY_FROM[(i * 3 + 1) % FLY_FROM.length];
        ctx.globalAlpha = progress;
        ctx.fillText(letter, x + dx * left * fontPx * LETTER_START_DISTANCE, y + dy * left * fontPx * LETTER_START_DISTANCE);
        x += ctx.measureText(letter).width;
    });
    ctx.restore();
}

/** The whole screen washed white: `alpha` is 1 for solid white down to 0 for nothing. */
export function drawFlash(alpha) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = Math.min(1, Math.max(0, alpha));
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
}
