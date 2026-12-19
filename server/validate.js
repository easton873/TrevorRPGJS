// Validation for everything a client can send. Clients are not trusted: a
// guest's browser (or a socket.io client) may send anything at all, so the
// engine only ever uses what comes out of these functions.

const { CLASSIC_CLASS, HEAL_CLASS, EFFECT_CLASS, SUMMON_CLASS, NECRO_CLASS, DEFENSE_CLASS, HOTBAR_SIZE } = require('./constants.js');

module.exports = {
    createRateLimiter,
    validateJoin,
    validateKeyCode,
    validateDeathDestination,
    validateHotbar,
};

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
// Keep robes readable: not so dark they vanish into the black outline, nor so pale the shading is lost.
const MIN_LIGHTNESS = 0.25;
const MAX_LIGHTNESS = 0.85;
const PLAYER_CLASSES = [CLASSIC_CLASS, HEAL_CLASS, EFFECT_CLASS, SUMMON_CLASS, NECRO_CLASS, DEFENSE_CLASS];
const MAX_NAME_LENGTH = 20;
// C0/C1 controls, zero-width and bidi-override characters, line/paragraph separators, BOM.
const INVISIBLE_CHARS = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g;

const RESERVED_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Token bucket: allows short bursts but caps the sustained message rate.
 * Normal play (holding a key, mashing buttons) is far below the limit.
 */
function createRateLimiter(perSecond = 120, burst = 240) {
    let tokens = burst;
    let last = Date.now();
    return function take() {
        const now = Date.now();
        tokens = Math.min(burst, tokens + ((now - last) / 1000) * perSecond);
        last = now;
        if (tokens < 1) return false;
        tokens -= 1;
        return true;
    };
}

/** Returns { color, name, playerClass } or null if the request is malformed. */
function validateJoin(color, name, playerClass) {
    if (typeof color !== "string" || !HEX_COLOR.test(color)) return null;
    if (!PLAYER_CLASSES.includes(playerClass)) return null;
    return { color: clampColor(color), name: cleanName(name), playerClass };
}

/** "#rrggbb" with its HSL lightness limited to a readable range; always lowercase. */
function clampColor(hex) {
    const r = parseInt(hex.slice(1, 3), 16) / 255;
    const g = parseInt(hex.slice(3, 5), 16) / 255;
    const b = parseInt(hex.slice(5, 7), 16) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const l = (max + min) / 2;
    const clamped = Math.min(MAX_LIGHTNESS, Math.max(MIN_LIGHTNESS, l));
    if (clamped === l) return hex.toLowerCase();
    const d = max - min;
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    let h = 0;
    if (d !== 0) {
        if (max === r) h = ((g - b) / d) % 6;
        else if (max === g) h = (b - r) / d + 2;
        else h = (r - g) / d + 4;
    }
    const c = (1 - Math.abs(2 * clamped - 1)) * s;
    const x = c * (1 - Math.abs((h % 2 + 2) % 2 - 1));
    const m = clamped - c / 2;
    const [r1, g1, b1] = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][((Math.floor(h) % 6) + 6) % 6];
    const hexByte = (v) => Math.round((v + m) * 255).toString(16).padStart(2, "0");
    return "#" + hexByte(r1) + hexByte(g1) + hexByte(b1);
}

function cleanName(name) {
    if (typeof name !== "string") return "Player";
    // Drop control characters, zero-width/bidi tricks and line breaks.
    const cleaned = Array.from(name.replace(INVISIBLE_CHARS, ""))
        .slice(0, MAX_NAME_LENGTH)
        .join("");
    return cleaned.trim() === "" ? "Player" : cleaned;
}

/** Returns the key code, or null if it isn't an integer 0-255. */
function validateKeyCode(keyCode) {
    return Number.isInteger(keyCode) && keyCode >= 0 && keyCode <= 255 ? keyCode : null;
}

/** Returns the room index, or null if it isn't a real room. */
function validateDeathDestination(destination, roomCount) {
    return Number.isInteger(destination) && destination >= 0 && destination < roomCount ? destination : null;
}

/**
 * Returns the hotbar a client asked for, or null if it isn't valid: exactly
 * HOTBAR_SIZE slots, each empty (null) or the name of a spell the player owns,
 * no spell twice, and at least one spell equipped.
 */
function validateHotbar(incoming, player) {
    if (!Array.isArray(incoming) || incoming.length !== HOTBAR_SIZE) return null;
    const seen = new Set();
    for (const name of incoming) {
        if (name === null) continue;
        if (typeof name !== "string" || RESERVED_KEYS.has(name) || seen.has(name)) return null;
        if (!Object.prototype.hasOwnProperty.call(player.moves, name)) return null;
        seen.add(name);
    }
    return seen.size > 0 ? incoming.slice() : null;
}
