// Validation for everything a client can send. Clients are not trusted: a
// guest's browser (or a socket.io client) may send anything at all, so the
// engine only ever uses what comes out of these functions.

const { spellPrice } = require('./moves.js');
const { CLASSIC_CLASS, HEAL_CLASS, EFFECT_CLASS, SUMMON_CLASS, NECRO_CLASS, HOTBAR_SIZE } = require('./constants.js');

module.exports = {
    createRateLimiter,
    validateJoin,
    validateKeyCode,
    validateDeathDestination,
    validateHotbar,
    applyUpgrade,
    purchaseSpell,
};

const PLAYER_COLORS = ["red", "blue", "green", "yellow", "orange", "gray", "white", "black", "maroon"];
const PLAYER_CLASSES = [CLASSIC_CLASS, HEAL_CLASS, EFFECT_CLASS, SUMMON_CLASS, NECRO_CLASS];
const MAX_NAME_LENGTH = 20;
// C0/C1 controls, zero-width and bidi-override characters, line/paragraph separators, BOM.
const INVISIBLE_CHARS = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g;

const RESERVED_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_MOVES = 50;
const MAX_NUMBER = 1e12;

// Player fields a client may change when it leaves an NPC (trainer, banker, nurse...).
const UPGRADE_NUMBER_FIELDS = ["gold", "savings", "hp", "totalHp", "mana", "totalMana", "manaRecharge"];

function isPlainObject(value) {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
    const proto = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
}

function isSafeNumber(value) {
    return typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= MAX_NUMBER;
}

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

// A newly bought spell takes the first empty hot key. With all of them taken it
// stays in the inventory until the player rearranges their spells.
function equipIfRoom(player, name) {
    if (!Array.isArray(player.hotbar) || player.hotbar.includes(name)) return;
    const slot = player.hotbar.indexOf(null);
    if (slot >= 0) player.hotbar[slot] = name;
}

/**
 * A spell purchase, decided entirely by the server: the player has to be standing at a teacher,
 * the spell has to be in the teacher's catalog and not already owned, and they have to be able to
 * afford the price for their class. Returns true if the purchase went through.
 */
function purchaseSpell(player, name, catalog) {
    if (typeof name !== "string" || RESERVED_KEYS.has(name)) return false;
    if (!player.npc || player.npc.type !== "teacher") return false;
    if (!Object.prototype.hasOwnProperty.call(catalog, name)) return false;
    if (Object.prototype.hasOwnProperty.call(player.moves, name)) return false;
    const forSale = catalog[name];
    const price = spellPrice(forSale, player.playerClass);
    if (!isSafeNumber(player.gold) || player.gold < price) return false;
    player.gold -= price;
    player.moves[name] = JSON.parse(JSON.stringify(forSale));
    equipIfRoom(player, name);
    return true;
}

/**
 * Applies what a client sends when it leaves an NPC to the real player.
 * Only whitelisted numeric fields are copied, and moves are merged rather than
 * replaced: new moves are ignored (spells are bought with 'buySpell'), and existing moves only take their upgradable values.
 *
 * `catalog` is { moveName: move } built from the teachers in the game.
 */
function applyUpgrade(player, incoming, catalog) {
    if (!isPlainObject(incoming)) return;

    for (const field of UPGRADE_NUMBER_FIELDS) {
        if (isSafeNumber(incoming[field]) && incoming[field] >= 0) {
            player[field] = incoming[field];
        }
    }

    if (isPlainObject(incoming.moves)) {
        mergeMoves(player, incoming.moves, catalog);
    }
}

function mergeMoves(player, incomingMoves, catalog) {
    const names = Object.keys(incomingMoves).slice(0, MAX_MOVES);
    for (const name of names) {
        if (RESERVED_KEYS.has(name)) continue;
        const incoming = incomingMoves[name];
        if (!isPlainObject(incoming)) continue;

        // New spells are never added here: they are bought with 'buySpell' (purchaseSpell).
        const existing = Object.prototype.hasOwnProperty.call(player.moves, name) ? player.moves[name] : null;
        if (!existing) continue;

        // An upgrade: only the values the upgrader is allowed to change.
        if (isSafeNumber(incoming.skillPoints) && incoming.skillPoints >= 0) {
            existing.skillPoints = incoming.skillPoints;
        }
        if (Array.isArray(existing.upgrades)) {
            existing.upgrades.forEach((upgrade, i) => {
                const attribute = upgrade.attribute;
                if (typeof attribute === "string" && !RESERVED_KEYS.has(attribute) && isSafeNumber(incoming[attribute])) {
                    existing[attribute] = incoming[attribute];
                }
                const incomingUpgrade = Array.isArray(incoming.upgrades) ? incoming.upgrades[i] : null;
                if (isPlainObject(incomingUpgrade) && isSafeNumber(incomingUpgrade.tier)) {
                    upgrade.tier = incomingUpgrade.tier;
                }
            });
        }
    }
}
