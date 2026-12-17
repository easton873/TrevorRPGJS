// Everything an NPC can do for a player, decided by the server. A client only says what it
// wants ("buy 1 health", "deposit 50"); the server checks the player is at the right NPC and can
// afford it, and changes the real player. Each function returns true if it did something.

const { UP, DOWN } = require('./constants.js');
const { spellPrice } = require('./moves.js');
const { HIRES, hireMember } = require('./allies.js');

module.exports = {
    npcAction,
    nurseHeal,
};

const HEALTH_COST = 10;
const MANA_COST = 10;
const REGEN_COST = 50;

const RESERVED_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_NUMBER = 1e12;

const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const isSafeNumber = (value) => typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= MAX_NUMBER;
const isAmount = (value) => Number.isInteger(value) && value > 0 && value <= MAX_NUMBER;
const isAt = (player, type) => !!player.npc && player.npc.type === type;

/** Does what `action` asks of whichever NPC the player is standing at. */
function npcAction(player, action, arg, extra, catalog, state) {
    switch (action) {
        case "buySpell": return purchaseSpell(player, arg, catalog);
        case "trainHealth": return train(player, HEALTH_COST, () => { player.totalHp += 1; player.hp += 1; });
        case "trainMana": return train(player, MANA_COST, () => { player.totalMana += 1; player.mana += 1; });
        case "trainRegen": return train(player, REGEN_COST, () => {
            player.manaRecharge = Math.round((player.manaRecharge + .1) * 10) / 10;
        });
        case "deposit": return isAmount(arg) && transfer(player, "gold", "savings", arg);
        case "withdraw": return isAmount(arg) && transfer(player, "savings", "gold", arg);
        case "depositAll": return transfer(player, "gold", "savings", player.gold);
        case "withdrawAll": return transfer(player, "savings", "gold", player.savings);
        case "upgradeMove": return upgradeMove(player, arg, extra);
        case "respecMove": return respecMove(player, arg);
        case "hire": return hire(player, arg, state);
    }
    return false;
}

/** Hiring: the player has to be at the hirer, have room in their party and afford the hire. */
function hire(player, name, state) {
    if (typeof name !== "string" || RESERVED_KEYS.has(name) || !state) return false;
    if (!isAt(player, "hirer") || !hasOwn(HIRES, name)) return false;
    const cost = HIRES[name].cost;
    if (!isSafeNumber(player.gold) || player.gold < cost) return false;
    if (!hireMember(player, state, name)) return false;
    player.gold -= cost;
    return true;
}

function train(player, cost, apply) {
    if (!isAt(player, "trainer") || player.gold < cost) return false;
    player.gold -= cost;
    apply();
    return true;
}

function transfer(player, from, to, amount) {
    if (!isAt(player, "banker")) return false;
    if (!isSafeNumber(player[from]) || amount <= 0 || player[from] < amount) return false;
    player[from] -= amount;
    player[to] += amount;
    return true;
}

/**
 * A spell purchase: the player has to be at a teacher, the spell has to be in the teacher's
 * catalog and not already owned, they have to own its prerequisite spell (if it has one), and they
 * have to afford the price for their class.
 */
function purchaseSpell(player, name, catalog) {
    if (typeof name !== "string" || RESERVED_KEYS.has(name)) return false;
    if (!isAt(player, "teacher")) return false;
    if (!hasOwn(catalog, name) || hasOwn(player.moves, name)) return false;
    const forSale = catalog[name];
    if (forSale.prerequisite && !hasOwn(player.moves, forSale.prerequisite)) return false;
    const price = spellPrice(forSale, player.playerClass);
    if (!isSafeNumber(player.gold) || player.gold < price) return false;
    player.gold -= price;
    player.moves[name] = JSON.parse(JSON.stringify(forSale));
    equipIfRoom(player, name);
    return true;
}

// A newly bought spell takes the first empty hot key. With all of them taken it
// stays in the inventory until the player rearranges their spells.
function equipIfRoom(player, name) {
    if (!Array.isArray(player.hotbar) || player.hotbar.includes(name)) return;
    const slot = player.hotbar.indexOf(null);
    if (slot >= 0) player.hotbar[slot] = name;
}

/** How far an upgrade may go, and how much each purchase changes it. */
function limits(upgrade) {
    let max = 10000; // default if there is no max
    if (upgrade.direction == DOWN) max *= -1;
    let amount = 1;
    if (upgrade.max) max = upgrade.max;
    if (upgrade.amount) amount = upgrade.amount;
    return { max, amount };
}

function canUpgrade(move, upgrade) {
    if (!(move.skillPoints > 0)) return false;
    const { max } = limits(upgrade);
    if (upgrade.direction == UP) return move[upgrade.attribute] < max;
    if (upgrade.direction == DOWN) return move[upgrade.attribute] > max;
    return false;
}

/** Spend one of a spell's skill points on one of its upgrades (by position in move.upgrades). */
function upgradeMove(player, name, index) {
    if (typeof name !== "string" || RESERVED_KEYS.has(name)) return false;
    if (!isAt(player, "upgrader")) return false;
    if (!hasOwn(player.moves, name)) return false;
    const move = player.moves[name];
    if (!Array.isArray(move.upgrades) || !Number.isInteger(index)) return false;
    const upgrade = move.upgrades[index];
    if (!upgrade || RESERVED_KEYS.has(upgrade.attribute) || !canUpgrade(move, upgrade)) return false;
    const { amount } = limits(upgrade);
    move[upgrade.attribute] += upgrade.direction == UP ? amount : -amount;
    // rounded only to clear float noise (0.15000000000000002); small steps like 0.05 and 0.01 must survive
    move[upgrade.attribute] = Math.round(move[upgrade.attribute] * 1000) / 1000;
    move.skillPoints -= 1;
    upgrade.tier += 1;
    return true;
}

/**
 * Take back every upgrade made to one spell: each attribute goes back the way it came and the skill
 * points spent come back to be spent again. Free; false if the spell has nothing to take back.
 */
function respecMove(player, name) {
    if (typeof name !== "string" || RESERVED_KEYS.has(name)) return false;
    if (!isAt(player, "upgrader")) return false;
    if (!hasOwn(player.moves, name)) return false;
    const move = player.moves[name];
    if (!Array.isArray(move.upgrades)) return false;
    let refunded = 0;
    for (const upgrade of move.upgrades) {
        if (!(upgrade.tier > 0) || RESERVED_KEYS.has(upgrade.attribute)) continue;
        const { amount } = limits(upgrade);
        move[upgrade.attribute] -= (upgrade.direction == UP ? amount : -amount) * upgrade.tier;
        move[upgrade.attribute] = Math.round(move[upgrade.attribute] * 1000) / 1000;
        refunded += upgrade.tier;
        upgrade.tier = 0;
    }
    move.skillPoints += refunded;
    return refunded > 0;
}

function nurseCost(player) {
    return Math.floor(Math.sqrt(player.totalHp - player.hp));
}

/** Pressing 'h' next to a nurse: a full heal if you can pay, otherwise as much as your gold buys. */
function nurseHeal(player) {
    if (!isAt(player, "nurse") || player.hp <= 0) return false;
    const cost = nurseCost(player);
    if (player.gold >= cost) {
        player.hp = player.totalHp;
        player.gold -= cost;
    } else {
        player.hp += Math.pow(player.gold, 2);
        player.gold = 0;
    }
    return true;
}
