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

/** A title card: the whole screen dark (or white, for one that follows a flash) with `text` big in the middle. */
export function drawTitle(text, onWhite) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = onWhite ? '#ffffff' : 'rgba(11, 8, 7, 0.96)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const fontPx = Math.max(24, Math.round(canvas.width / 10));
    ctx.font = 'bold ' + fontPx + 'px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = onWhite ? '#000000' : '#e8b64d';
    if (!onWhite) {
        ctx.shadowColor = 'rgba(217, 164, 65, .5)';
        ctx.shadowBlur = fontPx / 3;
    }
    ctx.fillText(text, canvas.width / 2, canvas.height / 2, canvas.width * 0.9);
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
