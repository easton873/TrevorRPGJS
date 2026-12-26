// Everything an NPC can do for a player, decided by the server. A client only says what it
// wants ("buy 1 health", "deposit 50"); the server checks the player is at the right NPC and can
// afford it, and changes the real player. Each function returns true if it did something.

const { UP, DOWN, MAX_PARTY_CAP } = require('./constants.js');
const { spellPrice } = require('./moves.js');
const { HIRES, hiresForSale, hireMember, reviveMember, partyView, benchMember, equipMember, sendRunner } = require('./allies.js');
const { trainingFor } = require('./training.js');

module.exports = {
    npcAction,
    nurseOffer,
    partyOffer,
};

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
        case "trainHealth": return train(player, "health", (gain) => { player.totalHp += gain.health; player.hp += gain.health; });
        case "trainMana": return train(player, "mana", (gain) => { player.totalMana += gain.mana; player.mana += gain.mana; });
        case "trainRegen": return train(player, "regen", (gain) => {
            player.manaRecharge = Math.round((player.manaRecharge + gain.regen) * 10) / 10;
        });
        case "trainParty": return trainPartyCap(player);
        case "respecTraining": return respecTraining(player, state);
        case "deposit": return isAmount(arg) && transfer(player, "gold", "savings", arg);
        case "withdraw": return isAmount(arg) && transfer(player, "savings", "gold", arg);
        case "depositAll": return transfer(player, "gold", "savings", player.gold);
        case "withdrawAll": return transfer(player, "savings", "gold", player.savings);
        case "upgradeMove": return upgradeMove(player, arg, extra);
        case "respecMove": return respecMove(player, arg);
        case "hire": return hire(player, arg, state);
        case "benchMember": return !!state && isAt(player, "hirer") && benchMember(player, state, arg);
        case "equipMember": return !!state && isAt(player, "hirer") && equipMember(player, state, arg);
        case "sendRunner": return !!state && sendRunner(player, state); // your own runner, so no NPC to be at
        case "heal": return nurseHeal(player, arg, state);
        case "healAll": return nurseHealAll(player, state);
    }
    return false;
}

/** Hiring: the player has to be at the hirer and afford the hire. */
function hire(player, name, state) {
    if (typeof name !== "string" || RESERVED_KEYS.has(name) || !state) return false;
    if (!isAt(player, "hirer") || !hiresForSale().includes(name)) return false;
    const cost = HIRES[name].cost;
    if (!isSafeNumber(funds(player)) || funds(player) < cost) return false;
    if (!hireMember(player, state, name)) return false;
    pay(player, cost);
    return true;
}

/** Training costs one skill point; how much it adds depends on the player's class (see training.js). */
function train(player, stat, apply) {
    if (!isAt(player, "trainer") || !(player.skillPoints >= 1)) return false;
    player.skillPoints -= 1;
    apply(trainingFor(player));
    player.trained[stat] += 1;
    return true;
}

/** The trainer raises how many people the player can hire, up to MAX_PARTY_CAP. */
function trainPartyCap(player) {
    if (!isAt(player, "trainer") || player.partyCap >= MAX_PARTY_CAP) return false;
    return train(player, "party", (gain) => { player.partyCap = Math.min(MAX_PARTY_CAP, player.partyCap + gain.party); });
}

/**
 * Take back everything bought at the trainer: each stat goes back down and the skill points come back. Free; false if
 * there is nothing to take back. Anyone the party no longer has room for goes to the pool.
 */
function respecTraining(player, state) {
    if (!isAt(player, "trainer") || !state) return false;
    const gain = trainingFor(player);
    const { health, mana, regen, party } = player.trained;
    if (health + mana + regen + party <= 0) return false;

    player.totalHp -= health * gain.health;
    // taken off what you have now too (so training and respeccing can't be used to heal), but it can't kill you
    player.hp = Math.round(Math.max(player.hp - health * gain.health, Math.min(player.hp, 1)) * 10) / 10;
    player.totalMana -= mana * gain.mana;
    player.mana = Math.max(0, player.mana - mana * gain.mana);
    player.manaRecharge = Math.round((player.manaRecharge - regen * gain.regen) * 10) / 10;
    player.partyCap -= party * gain.party;
    while (player.roster.length > player.partyCap) {
        benchMember(player, state, player.roster.length - 1); // the latest to join go first
    }

    player.skillPoints += health + mana + regen + party;
    player.trained.health = player.trained.mana = player.trained.regen = player.trained.party = 0;
    return true;
}

// ---- Money ----
// The teacher, the nurse and the hirer can be paid out of your savings too: what you carry goes first.

const funds = (player) => player.gold + player.savings;

function pay(player, cost) {
    const carried = Math.min(player.gold, cost);
    player.gold -= carried;
    player.savings -= cost - carried;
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
    if (!isSafeNumber(funds(player)) || funds(player) < price) return false;
    pay(player, price);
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

// ---- The nurse ----
// She heals you and each of your party members the same way: a full heal costs sqrt(missing health)
// gold, and if you can't pay that, your money buys as much as it can (gold squared, in health). A
// fallen party member has no health at all, so healing one brings it back.

function nurseCost(hp, totalHp) {
    return Math.floor(Math.sqrt(Math.max(0, totalHp - hp)));
}

/** Pays for healing someone at `hp`/`totalHp`; returns their new health, or null if nothing can be done. */
function payToHeal(player, hp, totalHp) {
    if (hp >= totalHp) return null;
    const cost = nurseCost(hp, totalHp);
    if (funds(player) >= cost) {
        pay(player, cost);
        return totalHp;
    }
    const gain = Math.pow(funds(player), 2);
    if (!(gain > 0)) return null;
    pay(player, funds(player));
    return Math.min(totalHp, hp + gain);
}

function memberHealth(entry) {
    return entry.member
        ? { hp: entry.member.hp, totalHp: entry.member.totalHp }
        : { hp: 0, totalHp: HIRES[entry.name].hp };
}

/** What the hirer's manage screen shows: who is in the party and who is waiting, with their health. */
function partyOffer(player) {
    return {
        party: partyView(player).map((entry) => Object.assign({ name: entry.name }, memberHealth(entry))),
        bench: player.bench.map(({ name, hp }) => ({ name, hp, totalHp: HIRES[name].hp })),
    };
}

/** What the nurse screen shows: you and each party member with their health and what healing them costs. */
function nurseOffer(player) {
    const self = { hp: player.hp, totalHp: player.totalHp, cost: nurseCost(player.hp, player.totalHp) };
    const members = partyView(player).map(function (entry) {
        const { hp, totalHp } = memberHealth(entry);
        return { name: entry.name, hp, totalHp, fallen: !entry.member, cost: nurseCost(hp, totalHp) };
    });
    const all = members.reduce((sum, member) => sum + member.cost, self.cost);
    return { self, members, all };
}

function healSelf(player) {
    const hp = payToHeal(player, player.hp, player.totalHp);
    if (hp === null) return false;
    player.hp = hp;
    return true;
}

function healMember(player, state, entry) {
    const { hp, totalHp } = memberHealth(entry);
    const healed = payToHeal(player, hp, totalHp);
    if (healed === null) return false;
    if (entry.member) entry.member.hp = healed;
    else reviveMember(player, state, entry.name, healed);
    return true;
}

/** `who` is "self", or a position in the party list the nurse screen shows. */
function nurseHeal(player, who, state) {
    if (!isAt(player, "nurse") || player.hp <= 0) return false;
    if (who === "self") return healSelf(player);
    const entry = Number.isInteger(who) ? partyView(player)[who] : null;
    return !!entry && !!state && healMember(player, state, entry);
}

/** You first, then the party in order, each healed the usual way until the gold runs out. */
function nurseHealAll(player, state) {
    if (!isAt(player, "nurse") || player.hp <= 0 || !state) return false;
    let healed = healSelf(player);
    partyView(player).forEach(function (entry) {
        healed = healMember(player, state, entry) || healed;
    });
    return healed;
}
