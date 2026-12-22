// Cut scene drawing: speech bubbles over characters. (The camera is moved in board.js's startFrame.)

import { ctx, size } from '../state.js';

const FONT_PX_PER_SQUARE = 0.42;  // text height compared with one square, so bubbles scale with the zoom
const MAX_WIDTH_SQUARES = 7;      // wider text wraps onto another line
const PAD_RATIO = 0.35;           // of the text height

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

/** A speech bubble above the square at (x, y) (room coordinates), with a little tail pointing down at them. */
export function drawBubble({ x, y, text }) {
    const fontPx = Math.max(10, Math.round(size * FONT_PX_PER_SQUARE));
    ctx.font = fontPx + 'px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const lines = wrap(text, size * MAX_WIDTH_SQUARES);
    const pad = fontPx * PAD_RATIO;
    const lineHeight = fontPx * 1.2;
    const textWidth = Math.max(...lines.map((line) => ctx.measureText(line).width));
    const w = textWidth + pad * 2;
    const h = lines.length * lineHeight + pad * 2;
    const tail = size * 0.25;
    const centerX = (x + 0.5) * size;
    const left = centerX - w / 2;
    const top = y * size - tail - h;

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    roundedRect(left, top, w, h, pad);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(centerX - tail * 0.6, top + h);
    ctx.lineTo(centerX, top + h + tail);
    ctx.lineTo(centerX + tail * 0.6, top + h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // cover the bubble's outline where the tail joins it
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(centerX - tail * 0.6 + 1, top + h - 1, tail * 1.2 - 2, 3);

    ctx.fillStyle = '#000000';
    lines.forEach((line, i) => ctx.fillText(line, left + pad, top + pad + i * lineHeight));
}
