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

const PLAYER_COLORS = ["red", "blue", "green", "yellow", "orange", "gray", "white", "black", "maroon"];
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
    if (!PLAYER_COLORS.includes(color)) return null;
    if (!PLAYER_CLASSES.includes(playerClass)) return null;
    return { color, name: cleanName(name), playerClass };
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

/**
 * Returns the room id, or null if a player can't respawn there. `canRespawnIn(id)` says whether the id is
 * a room a player may be sent to (the engine allows only permanent rooms, never a temporary one).
 */
function validateDeathDestination(destination, canRespawnIn) {
    return Number.isInteger(destination) && canRespawnIn(destination) ? destination : null;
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
