// Cut scene drawing: speech bubbles over characters. (The camera is moved in board.js's startFrame.)

import { ctx, size } from '../state.js';

const FONT_PX_PER_SQUARE = 0.42;  // text height compared with one square, so bubbles scale with the zoom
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

// Like the toasts (components.css): dark brown, a gold edge and gold lettering, with the lettering a little brighter and the brown a little more solid so it reads over any floor.
const BUBBLE_FILL = 'rgba(11, 8, 7, 0.97)';
const BUBBLE_BORDER = '#a9792f';
const BUBBLE_TEXT = '#ffe58f';
const BUBBLE_FONT = "'Cinzel', 'Trajan Pro', Georgia, 'Times New Roman', serif";
const GAP_RATIO = 0.15; // of a square, between the bubble and the head

/** A speech bubble above the square at (x, y) (room coordinates): a rounded rectangle, centered over them. */
export function drawBubble({ x, y, text }) {
    const fontPx = Math.max(10, Math.round(size * FONT_PX_PER_SQUARE));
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
