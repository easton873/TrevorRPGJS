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

// A title's letters fly in one after another, each from just above, below, left or right of its place. When the title
// goes (a player pressed Continue), they blow away like sand, left to right.
const LETTER_DELAY_MS = 60;    // between one letter starting and the next
const LETTER_FLIGHT_MS = 350; // how long one letter takes to arrive
const LETTER_START_DISTANCE = 1.6; // in letter heights
const FLY_FROM = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // above, right, below, left
const BLOW_HOLD_MS = 1000;    // after Continue the title stays as it is for this long before it starts to go
const BLOW_DELAY_MS = 120;     // between one letter starting to blow away and the next
const BLOW_MS = 1600;          // how long a letter takes to be gone
const CARD_FADE_MS = 1200;     // once the last letter is gone, the card fades away over this long
const GRAIN = 3;              // pixels: a letter is blown away as grains this big
let titleShown = null; // {text, onWhite, since}: which title is up, and when it appeared
let blowing = null;    // {text, onWhite, start, layout, grains}: a title that is blowing away

function titleLayout(text) {
    let fontPx = Math.max(24, Math.round(canvas.width / 10));
    ctx.font = 'bold ' + fontPx + 'px serif';
    const letters = Array.from(text);
    const total = () => letters.reduce((sum, letter) => sum + ctx.measureText(letter).width, 0);
    const fit = (canvas.width * 0.9) / total();
    if (fit < 1) { // too long for one line: smaller letters
        fontPx = Math.floor(fontPx * fit);
        ctx.font = 'bold ' + fontPx + 'px serif';
    }
    let x = (canvas.width - total()) / 2;
    const places = letters.map((letter) => {
        const place = { letter: letter, x: x, width: ctx.measureText(letter).width };
        x += place.width;
        return place;
    });
    return { fontPx: fontPx, y: canvas.height / 2, places: places };
}

// Where the sand of one letter is: a small square for each bit of the letter, with its own random push from the wind.
function grainsOf(layout, place, index, color) {
    const pad = Math.ceil(layout.fontPx * 0.3);
    const w = Math.ceil(place.width) + pad * 2;
    const h = Math.ceil(layout.fontPx * 1.6);
    const scratch = document.createElement('canvas');
    scratch.width = w;
    scratch.height = h;
    const c = scratch.getContext('2d');
    c.font = 'bold ' + layout.fontPx + 'px serif';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillStyle = '#000';
    c.fillText(place.letter, pad, h / 2);
    const data = c.getImageData(0, 0, w, h).data;
    const grains = [];
    let seed = (index + 1) * 7919;
    const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let gy = 0; gy < h; gy += GRAIN) {
        for (let gx = 0; gx < w; gx += GRAIN) {
            if (data[(gy * w + gx) * 4 + 3] > 128) {
                grains.push({ x: place.x - pad + gx, y: layout.y - h / 2 + gy, speed: 0.5 + random() * 1.1, lift: random() - 0.65, wobble: random() * 6.28 });
            }
        }
    }
    return grains;
}

/** The title is gone (the scene moved on): it blows away. */
export function endTitle() {
    if (!titleShown) return;
    const layout = titleLayout(titleShown.text);
    blowing = {
        text: titleShown.text,
        onWhite: titleShown.onWhite,
        start: performance.now() + BLOW_HOLD_MS, // (until then `elapsed` is negative: the letters are whole and the card is solid)
        layout: layout,
        grains: layout.places.map((place, i) => grainsOf(layout, place, i)),
    };
    titleShown = null;
}

function blowingLettersLength(effect) {
    return (effect.layout.places.length - 1) * BLOW_DELAY_MS + BLOW_MS;
}

function blowingLength(effect) {
    return blowingLettersLength(effect) + CARD_FADE_MS;
}

/** Whether a title is still flying in or blowing away (the game repaints every frame, not just on the server's ticks, while it is). */
export function titleAnimating() {
    const now = performance.now();
    if (blowing && now - blowing.start >= blowingLength(blowing)) blowing = null;
    if (blowing) return true;
    return titleShown !== null && now - titleShown.since < Array.from(titleShown.text).length * LETTER_DELAY_MS + LETTER_FLIGHT_MS;
}

function easeOut(t) {
    return 1 - Math.pow(1 - t, 3);
}

function setTitleLook(onWhite, fontPx) {
    ctx.fillStyle = onWhite ? '#000000' : '#e8b64d';
    if (!onWhite) {
        ctx.shadowColor = 'rgba(217, 164, 65, .5)';
        ctx.shadowBlur = fontPx / 3;
    }
}

/** A title card: the whole screen dark (or white, for one that follows a flash) with `text` big in the middle. */
export function drawTitle(text, onWhite) {
    const now = performance.now();
    blowing = null; // a new title while one was blowing away
    if (!titleShown || titleShown.text !== text) titleShown = { text: text, onWhite: onWhite, since: now };
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = onWhite ? '#ffffff' : 'rgba(11, 8, 7, 0.96)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const layout = titleLayout(text);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    setTitleLook(onWhite, layout.fontPx);
    layout.places.forEach((place, i) => {
        const progress = Math.min(1, Math.max(0, (now - titleShown.since - i * LETTER_DELAY_MS) / LETTER_FLIGHT_MS));
        const left = 1 - easeOut(progress); // 1 at the start of its flight, 0 when it has landed
        const [dx, dy] = FLY_FROM[(i * 3 + 1) % FLY_FROM.length];
        ctx.globalAlpha = progress;
        ctx.fillText(place.letter, place.x + dx * left * layout.fontPx * LETTER_START_DISTANCE, layout.y + dy * left * layout.fontPx * LETTER_START_DISTANCE);
    });
    ctx.restore();
}

/** The title that is blowing away, over the room (which has come back under it): the card stays solid until the letters are gone, then fades. Call every frame. */
export function drawBlowingTitle() {
    if (!blowing) return;
    const elapsed = performance.now() - blowing.start;
    const length = blowingLength(blowing);
    if (elapsed >= length) {
        blowing = null;
        return;
    }
    const { layout, grains, onWhite } = blowing;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // the card stays as it was until the last grain is gone, and then it fades away (the room, which the camera has
    // already put back on you, shows through)
    const lettersLength = blowingLettersLength(blowing);
    const cardFade = elapsed <= lettersLength ? 1 : 1 - (elapsed - lettersLength) / CARD_FADE_MS;
    ctx.globalAlpha = (onWhite ? 1 : 0.96) * cardFade;
    ctx.fillStyle = onWhite ? '#ffffff' : '#0b0807';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    setTitleLook(onWhite, layout.fontPx);
    layout.places.forEach((place, i) => {
        const t = (elapsed - i * BLOW_DELAY_MS) / BLOW_MS;
        if (t <= 0) {
            setTitleLook(onWhite, layout.fontPx);
            ctx.fillText(place.letter, place.x, layout.y); // not touched by the wind yet
            return;
        }
        if (t >= 1) return;
        ctx.shadowBlur = 0;
        const color = ctx.fillStyle;
        ctx.globalAlpha = 1 - t;
        grains[i].forEach((grain) => {
            const wind = t * t * layout.fontPx * 3 * grain.speed; // to the right, picking up speed
            const rise = grain.lift * t * layout.fontPx * 1.2 + Math.sin(t * 9 + grain.wobble) * layout.fontPx * 0.06 * t;
            ctx.fillRect(grain.x + wind, grain.y + rise, GRAIN, GRAIN);
        });
        ctx.fillStyle = color;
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
