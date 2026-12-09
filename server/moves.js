module.exports = {
    createAll,
    doMove,
    xpBusiness,
    createMagicBolt,
    createFireball,
    createAfterImage,
    createHeal,
    createSlow,
    createFreeze,
    createFireWave,
    createFireball,
    createSummonSkeleton,
    createShadowball,
    spellPrice,
}

// imports for the future
const {UP, LEFT, DOWN, RIGHT, MAGIC_BOLT_COST, FIRE_BALL_COST, 
    CHAOS_BOLT_COST, SHOCK_WAVE_COST, SEEKER_COST, LIGHTNING_COST, ARMAGEDDON_COST,
    CLASSIC_CLASS, HEAL_CLASS, EFFECT_CLASS, SUMMON_CLASS, NECRO_CLASS} = require('./constants.js');
const {createSummon} = require('./allies');
const { createProjectile } = require('./projectile.js');

const PROJ_TYPE = "projectile";
const SUM_TYPE = "summon";

function doMove(state, player, targets){
    let move = player.moves[player.currentMove];
    switch(move.type){
        case PROJ_TYPE:
            state.projectiles.push(createProjectile(state, player, targets));
            break;
        case SUM_TYPE:
            state.allies.push(createSummon(state, player, move));
            break;
    }
}

function basicXpFormula(lvl){
    return 10 * lvl + (lvl - 1) * (lvl - 1);
}

function xpBusiness(move){
    move.xp++;
    if (move.xp == move.nextLevel){
        move.level += 1;
        move.skillPoints += 1;
        move.nextLevel = move.nextLevel + basicXpFormula(move.level);
        move.last = move.xp;
    }
}

function createUpgrade(attribute, initialCost, increaseFunc, magnitude, direction){
    return {
        costInfo: {
            initial: initialCost,
            increaseFunc: increaseFunc,
            magnitude: magnitude
        },
        attribute: attribute,
        tier: 0,
        direction: direction
    };
}
//has a max
function createMaxUpgrade(attribute, initialCost, increaseFunc, magnitude, direction, max){
    let upgrade = createUpgrade(attribute, initialCost, increaseFunc, magnitude, direction);
    upgrade.max = max;
    return upgrade;
}
//has an amount increase
function createAmountUpgrade(attribute, initialCost, amount, increaseFunc, magnitude, direction){
    let upgrade = createUpgrade(attribute, initialCost, increaseFunc, magnitude, direction);
    upgrade.amount = amount;
    return upgrade;
}

function createMove(name, type, cost, price){
    return {name: name, type: type, cost: cost, price: price, xp: 0, level: 1, skillPoints: 0, nextLevel: basicXpFormula(1), last: 0};
}

function createOffensiveMove(name, cost, price, damage, range, upgrades){
    let move = createMove(name, PROJ_TYPE, cost, price);
    move.damage = damage;
    move.range = range;
    move.upgrades = upgrades;
    return move;
}

function createAuraMove(name, cost, price, damage, range, duration, upgrades){
    let move = createOffensiveMove(name, cost, price, damage, range, upgrades);
    move.duration = duration;
    return move;
}

function createSummonMove(name, cost, price, damage, range, speed, hp, duration, upgrades){
    let move = createMove(name, SUM_TYPE, cost, price);
    move.damage = damage;
    move.range = range;
    move.speed = speed;
    move.hp = hp;
    move.duration = duration;
    move.upgrades = upgrades;
    return move;
}

function createMagicBolt(damage, range){
    return createOffensiveMove("magicbolt", MAGIC_BOLT_COST, 0, damage, range,
    [createUpgrade("damage", 10, "linear", 2, UP),
    createUpgrade("range", 10, "linear", 2, UP)]);
}

// A slow glowing orb that fires a magic bolt every time it moves, turning clockwise: up, right,
// down, left, and around again. The orb hurts what it touches but keeps going. Both the orb and
// its bolts can be upgraded (damage/range are the orb's, boltDamage/boltRange the bolts').
function createMagicOrb(damage, range, boltDamage, boltRange){
    let move = createOffensiveMove("magicorb", 5, 500, damage, range,
    [createUpgrade("damage", 10, "linear", 2, UP),
    createUpgrade("range", 10, "linear", 2, UP),
    createUpgrade("boltDamage", 10, "linear", 2, UP),
    createUpgrade("boltRange", 10, "linear", 2, UP),
    createMaxUpgrade("cost", 10, "exponential", 2, DOWN, 1)]);
    move.boltDamage = boltDamage;
    move.boltRange = boltRange;
    return move;
}

// A magic bolt that flies through walls (it still stops at the edge of the room).
function createGhostBolt(damage, range){
    return createOffensiveMove("ghostbolt", 2, 200, damage, range,
    [createUpgrade("damage", 10, "linear", 2, UP),
    createUpgrade("range", 10, "linear", 2, UP)]);
}

function createFireball(damage, range){
    return createOffensiveMove("fireball", FIRE_BALL_COST, 130, damage, range,
    [createUpgrade("damage", 10, "linear", 2, UP),
    createUpgrade("range", 10, "linear", 2, UP),
    createMaxUpgrade("cost", 10, "exponential", 2, DOWN, 1)]);
}

function createShadowball(damage, range){
    let move = createOffensiveMove("shadowball", 2, 150, damage, range, 
    [createUpgrade("damage", 10, "linear", 2, UP),
    createUpgrade("numUses", 10, "linear", 2, UP),
    createUpgrade("range", 10, "linear", 2, UP),
    createMaxUpgrade("cost", 10, "exponential", 2, DOWN, 1)]);
    move.numUses = 2;
    return move;
}

function createSummonSkeleton(){
    let move = createSummonMove("summon skeleton", 5, 200, 1, 8, 4, 5, 150,
    [createUpgrade("damage", 10, "linear", 2, UP),
    createMaxUpgrade("cost", 10, "exponential", 2, DOWN, 1),
    createMaxUpgrade("speed", 10, "exponential", 2, DOWN, 1),
    createUpgrade("hp", 10, "linear", 2, UP),
    createAmountUpgrade("duration", 10, 50, "static", 2, UP)]);
    move.type = PROJ_TYPE;
    return move;
}

function createSummonGhost(){
    let move = createSummonMove("summon ghost", 7, 400, 2, 15, 2, 3, 250,
    [createUpgrade("damage", 10, "linear", 2, UP),
    createMaxUpgrade("cost", 10, "exponential", 2, DOWN, 1),
    createMaxUpgrade("speed", 10, "exponential", 2, DOWN, 1),
    createUpgrade("hp", 10, "linear", 2, UP),
    createAmountUpgrade("duration", 10, 50, "static", 2, UP)]);
    move.type = PROJ_TYPE;
    return move;
}

function createSkeletonWave(){
    let move =  createOffensiveMove("skeleton wave", 15, 1000, 0, 3,
    [createUpgrade("range", 10, "exponential", 2, UP),
    createMaxUpgrade("cost", 10, "exponential", 2, DOWN, 1)]);
    move.type = PROJ_TYPE;
    return move;
}

function createChaosbolt(damage, range){
    return createOffensiveMove("chaosbolt", CHAOS_BOLT_COST, 15, damage, range, 
    [createUpgrade("damage", 10, "linear", 2, UP),
    createUpgrade("range", 10, "linear", 2, UP),
    createMaxUpgrade("cost", 10, "exponential", 2, DOWN, 1)]);
}

// Cast at allies. `magnitude` ticks off the wait between their actions (they act faster); it
// also overrides a slow that was hit at the same priority. It can't make players faster.
function createSpeedBoost(range, duration, magnitude){
    let move = createMove("speedboost", PROJ_TYPE, 3, 160);
    move.range = range;
    move.duration = duration;
    move.magnitude = magnitude;
    move.upgrades = [createUpgrade("range", 10, "linear", 2, UP),
    createAmountUpgrade("duration", 10, 10, "linear", 2, UP),
    createUpgrade("magnitude", 10, "linear", 2, UP),
    createMaxUpgrade("cost", 10, "exponential", 2, DOWN, 1)];
    return move;
}

function createSlow(range, duration, magnitude){
    let move = createMove("slow", PROJ_TYPE, 2, 30);
    move.range = range;
    move.duration = duration;
    move.magnitude = magnitude;
    move.upgrades = [createUpgrade("range", 10, "linear", 2, UP),
    createAmountUpgrade("duration", 10, 10, "linear", 2, UP),
    createUpgrade("magnitude", 10, "linear", 2, UP),
    createMaxUpgrade("cost", 10, "exponential", 2, DOWN, 1)];
    return move;
}

function createAfterImage(duration){
    return createSummonMove("afterimage", 5, 70, null, null, 1, 1, duration,
    [createUpgrade("duration", 10, "exponential", 2, UP),
    createMaxUpgrade("cost", 10, "exponential", 2, DOWN, 1)]);
}

function createFireWall(damage, range, duration){
    return createAuraMove("firewall", 10, 200, damage, range, duration,
    [createAmountUpgrade("damage", 10, .1, "linear", 2, UP),
    createMaxUpgrade("range", 10, "exponential", 2, UP, 6),
    createMaxUpgrade("cost", 10, "exponential", 2, DOWN, 1),
    createAmountUpgrade("duration", 10, 10, "exponential", 2, UP)]);
}

function createLandmine(damage){
    return createOffensiveMove("landmine", 3, 80, damage, null,
    [createUpgrade("damage", 10, "linear", 2, UP),
    createMaxUpgrade("cost", 10, "exponential", 2, DOWN, 1)]);
}

function createHeal(damage, range){
    return createOffensiveMove("heal", 5, 150, damage, range, 
    [createUpgrade("damage", 10, "linear", 2, DOWN),
    createUpgrade("range", 10, "linear", 2, UP),
    createMaxUpgrade("cost", 10, "exponential", 2, DOWN, 1)]);
}

function createFreeze(range, duration){
    let move = createMove("freeze", PROJ_TYPE, 4, 200);
    move.range = range;
    move.duration = duration;
    move.upgrades = [createUpgrade("range", 10, "linear", 2, UP),
    createAmountUpgrade("duration", 10, 10, "linear", 2, UP),
    createMaxUpgrade("cost", 10, "exponential", 2, DOWN, 1)];
    return move;
}

function createShockwave(damage, range){
    return createOffensiveMove("shockwave", SHOCK_WAVE_COST, 130, damage, range,
    [createUpgrade("damage", 10, "linear", 2, UP),
    createUpgrade("range", 10, "exponential", 2, UP),
    createMaxUpgrade("cost", 10, "exponential", 2, DOWN, 1)]);
}

function createHealwave(damage, range){
    return createOffensiveMove("healwave", 11, 250, damage, range,
    [createUpgrade("damage", 10, "linear", 2, DOWN),
    createUpgrade("range", 10, "exponential", 2, UP),
    createMaxUpgrade("cost", 10, "exponential", 2, DOWN, 1)]);
}

function createSummonTurret(damage, range, speed, hp, duration){
    return createSummonMove("summon turret", 8, 250, damage, range, speed, hp, duration,
    [createUpgrade("damage", 10, "linear", 2, UP),
    createUpgrade("range", 10, "exponential", 2, UP),
    createMaxUpgrade("cost", 10, "exponential", 2, DOWN, 1),
    createMaxUpgrade("speed", 10, "exponential", 2, DOWN, 1),
    createUpgrade("hp", 10, "linear", 2, UP),
    createAmountUpgrade("duration", 10, 10, "static", 2, UP)]);
}

function createSeeker(damage, range){
    return createOffensiveMove("seeker", SEEKER_COST, 200, damage, range,
    [createUpgrade("damage", 10, "linear", 2, UP),
    createUpgrade("range", 10, "exponential", 2, UP),
    createMaxUpgrade("cost", 10, "exponential", 2, DOWN, 1)]);
}

// A seeker that flies through walls (it still stops at the edge of the room).
function createGhostSeeker(damage, range){
    return createOffensiveMove("ghostseeker", SEEKER_COST + 1, 400, damage, range,
    [createUpgrade("damage", 10, "linear", 2, UP),
    createUpgrade("range", 10, "exponential", 2, UP),
    createMaxUpgrade("cost", 10, "exponential", 2, DOWN, 1)]);
}

// Shot like heal: whichever ally or player it hits can't take damage for `duration` ticks (they can
// still be healed).
function createInvincible(range, duration){
    let move = createMove("invincible", PROJ_TYPE, 10, 300);
    move.range = range;
    move.duration = duration;
    move.upgrades = [createAmountUpgrade("duration", 10, 10, "linear", 2, UP),
    createMaxUpgrade("cost", 10, "exponential", 2, DOWN, 1)];
    return move;
}

// Shot like heal: whichever ally or player it hits regains `damage` health every tick for
// `duration` ticks.
function createRegen(range, duration, damage){
    let move = createMove("regen", PROJ_TYPE, 10, 200);
    move.range = range;
    move.duration = duration;
    move.damage = damage;
    move.upgrades = [createUpgrade("range", 10, "linear", 2, UP),
    createAmountUpgrade("damage", 10, .1, "linear", 2, UP),
    createAmountUpgrade("duration", 10, 10, "linear", 2, UP),
    createMaxUpgrade("cost", 10, "exponential", 2, DOWN, 1)];
    return move;
}

function createFireWave(damage, range){
    return createOffensiveMove("firewave", 10, 300, damage, range,
    [createUpgrade("damage", 10, "exponential", 2, UP),
    createUpgrade("range", 10, "exponential", 2, UP),
    createMaxUpgrade("cost", 10, "exponential", 2, DOWN, 1)]);
}

function createHealAura(damage, range, duration){
    return createAuraMove("healaura", 30, 1400, damage, range, duration,
    [createAmountUpgrade("damage", 10, .1, "exponential", 2, DOWN),
    createUpgrade("range", 10, "exponential", 2, UP),
    createMaxUpgrade("cost", 10, "exponential", 2, DOWN, 1),
    createAmountUpgrade("duration", 10, 10, "exponential", 2, UP)]);
}

function createHealbeam(damage, range){
    return createOffensiveMove("healbeam", 20, 450, damage, range,
    [createUpgrade("damage", 10, "linear", 2, UP),
    createUpgrade("range", 10, "linear", 2, UP),
    createMaxUpgrade("cost", 10, "exponential", 2, DOWN, 1)]);
}

function createLightning(damage, range){
    return createOffensiveMove("lightning", LIGHTNING_COST, 400, damage, range,
    [createUpgrade("damage", 10, "linear", 2, UP),
    createUpgrade("range", 10, "linear", 2, UP),
    createMaxUpgrade("cost", 10, "exponential", 2, DOWN, 1)]);
}

function createChainLightning(damage, range){
    return createOffensiveMove("chainlightning", 20, 950, damage, range,
    [createUpgrade("damage", 10, "linear", 2, UP),
    createUpgrade("range", 10, "linear", 2, UP),
    createMaxUpgrade("cost", 10, "exponential", 2, DOWN, 1)]);
}

function createSummonMage(damage, range, speed, hp, duration){
    return createSummonMove("summon mage", 20, 700, damage, range, speed, hp, duration,
    [createUpgrade("damage", 10, "linear", 2, UP),
    createUpgrade("range", 10, "linear", 2, UP),
    createMaxUpgrade("cost", 10, "exponential", 2, DOWN, 1),
    createMaxUpgrade("speed", 10, "exponential", 2, DOWN, 1),
    createUpgrade("hp", 10, "linear", 2, UP),
    createAmountUpgrade("duration", 10, 10, "static", 2, UP)]);
}

function createSummonHealer(damage, range, speed, hp, duration){
    return createSummonMove("summon healer", 25, 900, damage, range, speed, hp, duration,
    [createUpgrade("damage", 10, "linear", 2, DOWN),
    createUpgrade("range", 10, "linear", 2, UP),
    createMaxUpgrade("cost", 10, "exponential", 2, DOWN, 1),
    createMaxUpgrade("speed", 10, "exponential", 2, DOWN, 1),
    createUpgrade("hp", 10, "linear", 2, UP),
    createAmountUpgrade("duration", 10, 10, "static", 2, UP)]);
}

function createArmageddon(damage){
    return createOffensiveMove("armageddon", 35, 4000, damage, null,
    [createUpgrade("damage", "linear", 2, 100, UP),
    createMaxUpgrade("cost", 100, "linear", 2, DOWN, 1)])
}

// Which player classes a spell belongs to. A player of one of these classes buys it at half
// price. A spell not listed here has no class tags: it is "misc" and nobody gets a discount.
const SPELL_CLASSES = {
    magicbolt: [CLASSIC_CLASS],
    fireball: [CLASSIC_CLASS],
    firewall: [CLASSIC_CLASS],
    firewave: [CLASSIC_CLASS],
    shockwave: [CLASSIC_CLASS],
    lightning: [CLASSIC_CLASS],
    chainlightning: [CLASSIC_CLASS],
    armageddon: [CLASSIC_CLASS],
    magicorb: [CLASSIC_CLASS],
    seeker: [CLASSIC_CLASS],
    heal: [HEAL_CLASS],
    healwave: [HEAL_CLASS],
    healbeam: [HEAL_CLASS],
    healaura: [HEAL_CLASS],
    regen: [HEAL_CLASS],
    "summon healer": [SUMMON_CLASS],
    invincible: [EFFECT_CLASS],
    afterimage: [SUMMON_CLASS],
    "summon turret": [SUMMON_CLASS],
    "summon mage": [SUMMON_CLASS],
    landmine: [SUMMON_CLASS],
    slow: [EFFECT_CLASS],
    freeze: [EFFECT_CLASS],
    speedboost: [EFFECT_CLASS],
    shadowball: [NECRO_CLASS],
    "summon skeleton": [NECRO_CLASS],
    "summon ghost": [NECRO_CLASS],
    "skeleton wave": [NECRO_CLASS],
    ghostbolt: [NECRO_CLASS],
    ghostseeker: [NECRO_CLASS],
};

// What a player of this class pays for a spell: half (rounded up) if the spell carries their
// class tag, the full price otherwise. Misc spells (no tags) are never discounted.
function spellPrice(move, playerClass){
    const tags = move.classes || [];
    return tags.includes(playerClass) ? Math.ceil(move.price / 2) : move.price;
}

function createAll(){
    const moves = createEveryMove();
    for (const name in moves){
        moves[name].classes = (SPELL_CLASSES[name] || []).slice();
    }
    return moves;
}

function createEveryMove(){
    return {
        magicbolt: createMagicBolt(1, 20),
        ghostbolt: createGhostBolt(1, 20),
        magicorb: createMagicOrb(1, 10, 1, 6),
        fireball: createFireball(2, 10),
        shadowball: createShadowball(1, 5),
        "summon skeleton": createSummonSkeleton(),
        "summon ghost": createSummonGhost(),
        "skeleton wave": createSkeletonWave(),
        chaosbolt: createChaosbolt(2, 15),
        slow: createSlow(20, 30, 10),
        speedboost: createSpeedBoost(20, 30, 2),
        afterimage: createAfterImage(10),
        firewall: createFireWall(.2, 2, 50),
        landmine: createLandmine(10),
        heal: createHeal(-3, 15),
        freeze: createFreeze(15, 30),
        shockwave: createShockwave(8, 4),
        healwave: createHealwave(-5, 4),
        "summon turret": createSummonTurret(1, 20, 6, 10, 300),
        seeker: createSeeker(1, 14),
        ghostseeker: createGhostSeeker(1, 14),
        invincible: createInvincible(15, 30),
        regen: createRegen(15, 30, .1),
        healbeam: createHealbeam(-8, 20),
        firewave: createFireWave(1, 8),
        healaura: createHealAura(-.1, 1, 100),
        lightning: createLightning(15, 20),
        "summon mage": createSummonMage(1, 15, 6, 10, 300),
        "summon healer": createSummonHealer(-3, 15, 6, 10, 300),
        chainlightning: createChainLightning(10, 45),
        armageddon: createArmageddon(50)
    };
}

