module.exports = {
    createAll,
    doMove,
    xpBusiness,
    xpNeeded,
    createOffensiveMove,
    createMagicBolt,
    createMagicOrb,
    createLightning,
    createLichBolt,
    createFireball,
    createAfterImage,
    createDecoy,
    createInvincibleDecoy,
    createSiphonHealth,
    createHeal,
    createSlow,
    createFreeze,
    createHealthBoostBolt,
    createManaBoostBolt,
    createFireWave,
    createSeeker,
    createShockwave,
    createEnergyStream,
    createGhostBolt,
    createWalledIn,
    createTeleport,
    createTeleportRoom,
    createSetTier,
    teleportPlayer,
    createFireball,
    createSummonSkeleton,
    createShadowball,
    createPlaceWall,
    createRemoveWall,
    createShield,
    createGiveShield,
    spellPrice,
}

// imports for the future
const {UP, LEFT, DOWN, RIGHT, MAGIC_BOLT_COST, FIRE_BALL_COST, 
    CHAOS_BOLT_COST, SHOCK_WAVE_COST, SEEKER_COST, LIGHTNING_COST, ARMAGEDDON_COST,
    CLASSIC_CLASS, HEAL_CLASS, EFFECT_CLASS, SUMMON_CLASS, NECRO_CLASS, DEFENSE_CLASS} = require('./constants.js');
const {createSummon} = require('./allies');
const { createProjectile, createWallWaveProjectile } = require('./projectile.js');
const { giveShield } = require('./shield.js');
const { createWallRing, createMoatRing, placeTemporaryWall } = require('./obstacles.js');
const { inFront, checkMove, createStateBounds } = require('./algorithm/move.js');

const PROJ_TYPE = "projectile";
const SUM_TYPE = "summon";
const WALL_TYPE = "wallup";
const PLACE_WALL_TYPE = "placewall";
const MOAT_TYPE = "moat";
const WALL_WAVE_TYPE = "wallwave";
const TELEPORT_TYPE = "teleport";
const TELEPORT_ROOM_TYPE = "teleport room";
const SET_TIER_TYPE = "set tier";
const SHIELD_TYPE = "shield";

const TELEPORT_DISTANCE = 5;
// How far each teleport turns from the way the player is facing: the directions run clockwise
// (UP, RIGHT, DOWN, LEFT), so a quarter turn is 1.
const TELEPORT_TURNS = {forward: 0, right: 1, back: 2, left: 3};

// Jumps the player `distance` squares, relative to the way they face (they keep facing it). Walls
// don't get in the way of the jump, but the landing square must be free: if it isn't (or it is off
// the board), the player lands on the furthest free square short of it.
function teleportPlayer(state, player, turn, distance){
    const direction = (player.pos.direction - 1 + turn) % 4 + 1;
    const bounds = createStateBounds(state);
    for (let d = distance; d > 0; --d){
        const spot = {x: player.pos.x, y: player.pos.y};
        switch(direction){
            case UP: spot.y -= d; break;
            case DOWN: spot.y += d; break;
            case LEFT: spot.x -= d; break;
            case RIGHT: spot.x += d; break;
        }
        if (checkMove(spot, bounds, state.obstacles)){
            player.pos.x = spot.x;
            player.pos.y = spot.y;
            return;
        }
    }
}

function doMove(state, player, targets){
    let move = player.moves[player.currentMove];
    switch(move.type){
        case PROJ_TYPE:
            state.projectiles.push(createProjectile(state, player, targets));
            break;
        case SUM_TYPE:
            state.allies.push(createSummon(state, player, move));
            break;
        case SHIELD_TYPE:
            giveShield(player, move.hp, move.range, move); // no xp for casting it: it levels as it blocks
            break;
        case WALL_TYPE:
            createWallRing(state, player.pos, move.duration, move.range);
            xpBusiness(move); // there's nothing to hit, so just casting it is what levels it up
            break;
        case WALL_WAVE_TYPE:
            state.projectiles.push(createWallWaveProjectile(player, move));
            xpBusiness(move); // it hits nothing, so casting it is what levels it up
            break;
        case MOAT_TYPE:
            createMoatRing(state, player.pos, move.duration, move.material, move.innerRadius, move.thickness);
            xpBusiness(move);
            break;
        case TELEPORT_TYPE:
            teleportPlayer(state, player, TELEPORT_TURNS[move.way], move.distance);
            xpBusiness(move); // it hits nothing, so casting it is what levels it up
            break;
        case TELEPORT_ROOM_TYPE:
            player.pickRoom = true; // the engine sees this and opens the room picker on that player's screen
            break;
        case SET_TIER_TYPE:
            player.pickTier = true; // the engine sees this and opens the tier picker on that player's screen
            break;
        case PLACE_WALL_TYPE: {
            const spot = inFront(player.pos, player.pos.direction);
            placeTemporaryWall(state, spot.x, spot.y, move.duration);
            xpBusiness(move);
            break;
        }
    }
}

function basicXpFormula(lvl){
    return 10 * lvl + (lvl - 1) * (lvl - 1);
}

// How much experience a move needs to go from `level` to the next one. Every move levels by the
// default curve (10, then 21 more, then 34 more...) unless it is made with an `xp` option:
//   { type: "linear",      start: 5, increase: 5 }   5, then 10, then 15 more...   (each level adds `increase`)
//   { type: "exponential", start: 5, increase: 2 }   5, then 10, then 20 more...   (each level is `increase` times the last)
//   { multiplier: 100 }                              any of these, scaled up (or down) by a factor
// `start` is what level 1 -> 2 costs. Whatever the curve, the result is a whole number of at least 1.
function xpNeeded(curve, level){
    const multiplier = (curve && curve.multiplier) || 1;
    let needed;
    switch (curve && curve.type){
        case "linear":
            needed = curve.start + (curve.increase === undefined ? curve.start : curve.increase) * (level - 1);
            break;
        case "exponential":
            needed = curve.start * Math.pow(curve.increase === undefined ? 2 : curve.increase, level - 1);
            break;
        default:
            needed = basicXpFormula(level);
    }
    return Math.max(1, Math.round(needed * multiplier));
}

function xpBusiness(move){
    move.xp++;
    if (move.xp == move.nextLevel){
        move.level += 1;
        move.skillPoints += 1;
        move.nextLevel = move.nextLevel + xpNeeded(move.xpCurve, move.level);
        move.last = move.xp;
    }
}

// An upgrade a player can spend a skill point on: each one moves `attribute` one step UP or DOWN.
function createUpgrade(attribute, direction){
    return {
        attribute: attribute,
        tier: 0,
        direction: direction
    };
}
// has a max: the attribute stops changing once it reaches `max`
function createMaxUpgrade(attribute, direction, max){
    let upgrade = createUpgrade(attribute, direction);
    upgrade.max = max;
    return upgrade;
}
// has an amount: each step changes the attribute by `amount` instead of 1
function createAmountUpgrade(attribute, amount, direction){
    let upgrade = createUpgrade(attribute, direction);
    upgrade.amount = amount;
    return upgrade;
}

// Which player classes a spell belongs to (a player of that class buys it at half price). A spell
// that is never tagged keeps classes = [] and is "misc": nobody gets a discount on it.
function tagClasses(move, ...classes){
    move.classes = classes;
    return move;
}

// Every move maker takes an optional `options` object as its last argument:
//   prerequisite: the name of a spell a player must already own before the teacher sells them this one
//   xp:           how much experience it takes to level up (see xpNeeded), instead of the default curve
// e.g. createOffensiveMove("skeleton wave", 15, 1000, 0, WAVE_RANGE, upgrades, {prerequisite: "summon skeleton"})
// Defense spells level up faster than the others: each level takes half the experience it would by
// the default curve (a cast of a wall spell, or each thing a remove spell destroys, is one point).
const DEFENSE_XP = {multiplier: 0.5};

// Marks a spell as a defense spell: sold at half price to Defense players, and quicker to level.
function tagDefense(move){
    move.xpCurve = DEFENSE_XP;
    move.nextLevel = xpNeeded(DEFENSE_XP, 1);
    return tagClasses(move, DEFENSE_CLASS);
}

function createMove(name, type, cost, price, options = {}){
    let move = {name: name, type: type, cost: cost, price: price, classes: [], xp: 0, level: 1, skillPoints: 0, nextLevel: xpNeeded(options.xp, 1), last: 0};
    if (options.prerequisite){
        move.prerequisite = options.prerequisite;
    }
    if (options.xp){
        move.xpCurve = options.xp;
    }
    return move;
}

function createOffensiveMove(name, cost, price, damage, range, upgrades, options){
    let move = createMove(name, PROJ_TYPE, cost, price, options);
    move.damage = damage;
    move.range = range;
    move.upgrades = upgrades;
    return move;
}

function createAuraMove(name, cost, price, damage, range, duration, upgrades, options){
    let move = createOffensiveMove(name, cost, price, damage, range, upgrades, options);
    move.duration = duration;
    return move;
}

function createSummonMove(name, cost, price, damage, range, speed, hp, duration, upgrades, options){
    let move = createMove(name, SUM_TYPE, cost, price, options);
    move.damage = damage;
    move.range = range;
    move.speed = speed;
    move.hp = hp;
    move.duration = duration;
    move.upgrades = upgrades;
    return move;
}

function createMagicBolt(damage, range){
    return tagClasses(createOffensiveMove("magicbolt", MAGIC_BOLT_COST, 0, damage, range,
    [createUpgrade("damage", UP),
    createUpgrade("range", UP)]), CLASSIC_CLASS);
}

// A slow glowing orb that fires a magic bolt every time it moves, turning clockwise: up, right,
// down, left, and around again. The orb hurts what it touches but keeps going. Both the orb and
// its bolts can be upgraded (damage/range are the orb's, boltDamage/boltRange the bolts').
function createMagicOrb(damage, range, boltDamage, boltRange){
    let move = createOffensiveMove("magicorb", 5, 500, damage, range,
    [createUpgrade("damage", UP),
    createUpgrade("range", UP),
    createUpgrade("boltDamage", UP),
    createUpgrade("boltRange", UP),
    createMaxUpgrade("cost", DOWN, 1)]);
    move.boltDamage = boltDamage;
    move.boltRange = boltRange;
    return tagClasses(move, CLASSIC_CLASS);
}

// A magic bolt that flies through walls (it still stops at the edge of the room).
function createGhostBolt(damage, range){
    return tagClasses(createOffensiveMove("ghostbolt", 2, 200, damage, range,
    [createUpgrade("damage", UP),
    createUpgrade("range", UP)]), NECRO_CLASS);
}

function createFireball(damage, range){
    return tagClasses(createOffensiveMove("fireball", FIRE_BALL_COST, 130, damage, range,
    [createUpgrade("damage", UP),
    createUpgrade("range", UP),
    createMaxUpgrade("cost", DOWN, 1)]), CLASSIC_CLASS);
}

function createShadowball(damage, range){
    let move = createOffensiveMove("shadowball", 2, 150, damage, range, 
    [createUpgrade("damage", UP),
    createUpgrade("numUses", UP),
    createUpgrade("range", UP),
    createMaxUpgrade("cost", DOWN, 1)]);
    move.numUses = 2;
    return tagClasses(move, NECRO_CLASS);
}

function createSummonSkeleton(){
    let move = createSummonMove("summon skeleton", 5, 200, 1, 8, 4, 5, 150,
    [createUpgrade("damage", UP),
    createMaxUpgrade("cost", DOWN, 1),
    createMaxUpgrade("speed", DOWN, 1),
    createUpgrade("hp", UP),
    createAmountUpgrade("duration", 50, UP)]);
    move.type = PROJ_TYPE;
    return tagClasses(move, NECRO_CLASS);
}

function createSummonGhost(){
    let move = createSummonMove("summon ghost", 7, 400, 2, 15, 2, 3, 250,
    [createUpgrade("damage", UP),
    createMaxUpgrade("cost", DOWN, 1),
    createMaxUpgrade("speed", DOWN, 1),
    createUpgrade("hp", UP),
    createAmountUpgrade("duration", 50, UP)]);
    move.type = PROJ_TYPE;
    return tagClasses(move, NECRO_CLASS);
}

// Raises a ring of walls around the caster (a 3x3 clear space inside) that crumbles after `duration`
// ticks. A defense spell. It levels up every time it is cast.
function createRingOfWalls(duration){
    let move = createMove("ring of walls", WALL_TYPE, 3, 150);
    move.duration = duration;
    move.range = 2; // how far out the walls stand (the ring's radius): 2 leaves a 3x3 clear space
    move.upgrades = [createAmountUpgrade("duration", 10, UP),
    createUpgrade("range", UP),
    createMaxUpgrade("cost", DOWN, 1)];
    return tagDefense(move);
}

// A ring of yellow squares around the caster that moves with them and has `hp` of its own. It stops the
// single shots aimed at the caster (a shot with several uses left only loses one per tick it overlaps, so
// it can get through), while waves only damage it. Enemies walk through it. `range` is how far out the ring
// stands: 1 is the 8 squares around the caster, and each point makes it a bigger ring. Every hit on the
// shield levels the spell. A new cast brings it back to full health.
function createShield(hp, range){
    let move = createMove("shield", SHIELD_TYPE, 10, 600);
    move.hp = hp;
    move.range = range;
    move.upgrades = [createAmountUpgrade("hp", 5, UP),
    createUpgrade("range", UP),
    createMaxUpgrade("cost", DOWN, 1)];
    return tagDefense(move);
}

// Flies up to `range` squares (it starts on the caster's square but can't hit the caster) and gives the
// first ally it hits a shield, like the shield spell's. `hp` and `shieldRange` are the shield's health and
// distance out. Every hit on one of those shields levels this spell.
function createGiveShield(range, hp, shieldRange){
    let move = createMove("give shield", PROJ_TYPE, 8, 500);
    move.range = range;
    move.hp = hp;
    move.shieldRange = shieldRange;
    move.upgrades = [createUpgrade("range", UP),
    createAmountUpgrade("hp", 5, UP),
    createUpgrade("shieldRange", UP),
    createMaxUpgrade("cost", DOWN, 1)];
    return tagDefense(move);
}

// Flies up to `range` squares; the enemy it hits gets a ring of walls (a ring of walls with a 3x3 clear space,
// the enemy in the middle) that crumbles after `duration` ticks. A defense spell.
function createWalledIn(range, duration){
    let move = createMove("walled in", PROJ_TYPE, 4, 400);
    move.range = range;
    move.duration = duration;
    move.upgrades = [createAmountUpgrade("duration", 10, UP),
    createMaxUpgrade("cost", DOWN, 1)];
    return tagDefense(move);
}

// A square of `material` (water or hole) around the caster with an open space inside: the
// first row of it is `innerRadius` squares out (2 leaves a 3x3 open). Defense spell.
function createMoveMoat(name, cost, price, material, innerRadius, thickness, duration, upgrades){
    let move = createMove(name, MOAT_TYPE, cost, price);
    move.material = material;
    move.innerRadius = innerRadius;
    move.thickness = thickness;
    move.duration = duration;
    move.upgrades = upgrades;
    return tagDefense(move);
}

const moatUpgrades = () => [createAmountUpgrade("duration", 20, UP), createMaxUpgrade("cost", DOWN, 1)];

// Water around the caster, `thickness` squares thick, with a 3x3 open space inside. Walking through
// water slows you down. Thickness, duration and mana cost can all be upgraded.
function createMoat(thickness, duration){
    return createMoveMoat("moat", 15, 800, "water", 2, thickness, duration,
        [createUpgrade("thickness", UP)].concat(moatUpgrades()));
}

// A ring of holes, only one thick (so it can't be thickened), around a bigger open space: a 5x5, so it
// ends up as wide across as a normal moat. Whoever is on a hole dies.
function createHoleMoat(duration){
    return createMoveMoat("hole moat", 30, 2000, "hole", 3, 1, duration, moatUpgrades());
}

// One wall on the square the caster is facing, gone after `duration` ticks. Defense spell.
function createPlaceWall(duration){
    let move = createMove("place wall", PLACE_WALL_TYPE, 2, 100);
    move.duration = duration;
    move.upgrades = [createAmountUpgrade("duration", 10, UP),
    createMaxUpgrade("cost", DOWN, 1)];
    return tagDefense(move);
}

// Flies up to `range` squares and destroys the first wall (impassable obstacle) it meets; lava, holes
// and corpses are left alone.
// Defense spell. It levels up each time it destroys something.
function createRemoveWall(range){
    let move = createMove("remove wall", PROJ_TYPE, 3, 200);
    move.range = range;
    move.upgrades = [createUpgrade("range", UP),
    createMaxUpgrade("cost", DOWN, 1)];
    return tagDefense(move);
}

// How far the necromancer's skeleton wave (and the remove wall wave) spreads to begin with.
const WAVE_RANGE = 3;

// A ring that spreads out from the caster and destroys every wall it passes over; lava, holes, water
// and corpses are left alone. Defense spell.
function createRemoveWallWave(range){
    let move = createMove("remove wall wave", PROJ_TYPE, 25, 1000);
    move.range = range;
    move.upgrades = [createUpgrade("range", UP),
    createMaxUpgrade("cost", DOWN, 1)];
    return tagDefense(move);
}

// Sends out rows of walls in the way the caster faces, one row (5 across) a tick, each a square further
// out, until `range` rows are up. Squares that already have an obstacle or someone on them are skipped,
// so an enemy it passes over ends up walled in. The walls crumble after `duration` ticks. Defense spell.
function createWallWave(range, duration){
    let move = createMove("wall wave", WALL_WAVE_TYPE, 8, 500);
    move.range = range;
    move.duration = duration;
    move.upgrades = [createUpgrade("range", UP),
    createAmountUpgrade("duration", 10, UP),
    createMaxUpgrade("cost", DOWN, 1)];
    return tagDefense(move);
}

function createSkeletonWave(){
    // the skeletons it raises are built from your summon skeleton spell, so you need that first
    let move =  createOffensiveMove("skeleton wave", 15, 1000, 0, WAVE_RANGE,
    [createUpgrade("range", UP),
    createMaxUpgrade("cost", DOWN, 1)], {prerequisite: "summon skeleton", xp: {multiplier: 2}});
    move.type = PROJ_TYPE;
    return tagClasses(move, NECRO_CLASS);
}

function createChaosbolt(damage, range){
    return createOffensiveMove("chaosbolt", CHAOS_BOLT_COST, 15, damage, range, 
    [createUpgrade("damage", UP),
    createUpgrade("range", UP),
    createMaxUpgrade("cost", DOWN, 1)]);
}

// Cast at allies. `magnitude` ticks off the wait between their actions (they act faster); it
// also overrides a slow that was hit at the same priority. It can't make players faster.
function createSpeedBoost(range, duration, magnitude){
    let move = createMove("speedboost", PROJ_TYPE, 3, 160);
    move.range = range;
    move.duration = duration;
    move.magnitude = magnitude;
    move.upgrades = [createUpgrade("range", UP),
    createAmountUpgrade("duration", 10, UP),
    createUpgrade("magnitude", UP),
    createMaxUpgrade("cost", DOWN, 1)];
    return tagClasses(move, EFFECT_CLASS);
}

function createSlow(range, duration, magnitude){
    let move = createMove("slow", PROJ_TYPE, 2, 30);
    move.range = range;
    move.duration = duration;
    move.magnitude = magnitude;
    move.upgrades = [createUpgrade("range", UP),
    createAmountUpgrade("duration", 10, UP),
    createUpgrade("magnitude", UP),
    createMaxUpgrade("cost", DOWN, 1)];
    return tagClasses(move, EFFECT_CLASS);
}

function createAfterImage(duration){
    return tagClasses(createSummonMove("afterimage", 5, 70, null, null, 1, 1, duration,
    [createUpgrade("duration", UP),
    createMaxUpgrade("cost", DOWN, 1)]), SUMMON_CLASS);
}

// A copy of the caster that runs off in the way they face, drawing enemies to it. It has `hp` health
// and dies when it is spent.
function createDecoy(hp, duration){
    return tagClasses(createSummonMove("decoy", 3, 90, null, null, 1, hp, duration,
    [createAmountUpgrade("hp", 5, UP),
    createAmountUpgrade("duration", 10, UP),
    createMaxUpgrade("cost", DOWN, 1)]), SUMMON_CLASS);
}

// The same, but nothing hurts it: it only goes when its time is up.
function createInvincibleDecoy(duration){
    return tagClasses(createSummonMove("invincible decoy", 8, 200, null, null, 1, 1, duration,
    [createAmountUpgrade("duration", 10, UP),
    createMaxUpgrade("cost", DOWN, 1)]), SUMMON_CLASS);
}

// A ring of fire around the caster, like ring of walls: its first row is `range` squares out and it is
// `thickness` squares thick (each extra row a square further out). A defense spell, but it levels like
// the normal spells do.
// Ring of fire levels far slower than an aura: 200 xp for the first level, then 7 times the last.
const RING_OF_FIRE_XP = {type: "exponential", start: 200, increase: 7};

function createRingOfFire(damage, range, duration, thickness){
    let move = createAuraMove("ring of fire", 10, 200, damage, range, duration,
    [createAmountUpgrade("damage", .1, UP),
    createUpgrade("thickness", UP),
    createMaxUpgrade("cost", DOWN, 1),
    createAmountUpgrade("duration", 10, UP)], {xp: RING_OF_FIRE_XP});
    move.thickness = thickness;
    return tagClasses(move, DEFENSE_CLASS);
}

// A wall of fire right in front of the caster, in whatever direction they face: always `range` squares
// out, `width` squares across and `thickness` rows thick (extra rows go further away from the caster).
// Cheaper than ring of fire. Thickness, width, damage, duration and mana cost can be upgraded, but not
// range. A defense spell that levels like the normal spells do.
function createFireWall(damage, range, duration, thickness, width){
    let move = createAuraMove("firewall", 5, 100, damage, range, duration,
    [createAmountUpgrade("damage", .1, UP),
    createUpgrade("thickness", UP),
    createAmountUpgrade("width", 2, UP),
    createMaxUpgrade("cost", DOWN, 1),
    createAmountUpgrade("duration", 10, UP)], {xp: AURA_XP});
    move.thickness = thickness;
    move.width = width;
    return tagClasses(move, DEFENSE_CLASS);
}

function createLandmine(damage){
    return tagClasses(createOffensiveMove("landmine", 3, 80, damage, null,
    [createUpgrade("damage", UP),
    createMaxUpgrade("cost", DOWN, 1)]), SUMMON_CLASS);
}

function createHeal(damage, range){
    return tagClasses(createOffensiveMove("heal", 5, 150, damage, range, 
    [createUpgrade("damage", DOWN),
    createUpgrade("range", UP),
    createMaxUpgrade("cost", DOWN, 1)]), HEAL_CLASS);
}

function createFreeze(range, duration){
    let move = createMove("freeze", PROJ_TYPE, 4, 200);
    move.range = range;
    move.duration = duration;
    move.upgrades = [createUpgrade("range", UP),
    createAmountUpgrade("duration", 10, UP),
    createMaxUpgrade("cost", DOWN, 1)];
    return tagClasses(move, EFFECT_CLASS);
}

function createShockwave(damage, range){
    // dear (600), and slow to level: each level takes twice the experience of the default curve
    return tagClasses(createOffensiveMove("shockwave", SHOCK_WAVE_COST, 600, damage, range,
    [createUpgrade("damage", UP),
    createUpgrade("range", UP),
    createMaxUpgrade("cost", DOWN, 1)], {xp: {multiplier: 2}}), CLASSIC_CLASS);
}

function createEnergyStream(damage, range){
    // not tagged with a class, so it is misc
    return createOffensiveMove("energystream", 4, 130, damage, range,
    [createUpgrade("damage", UP),
    createUpgrade("range", UP),
    createMaxUpgrade("cost", DOWN, 1)]);
}

// "teleport forward", "teleport right", "teleport left" and "teleport back".
function createTeleport(way, distance){
    let move = createMove("teleport " + way, TELEPORT_TYPE, 3, 200);
    move.way = way;
    move.distance = distance;
    move.upgrades = [createUpgrade("distance", UP),
    createMaxUpgrade("cost", DOWN, 1)];
    return move; // not tagged with a class, so it is misc
}

// A debug spell (only the test character gets it, see makeDebugPlayer): free, and instead of doing anything in the
// room it asks the engine to show the player a list of the rooms they can jump to (see engine.js).
function createTeleportRoom(){
    return createMove("teleport room", TELEPORT_ROOM_TYPE, 0, 0); // not tagged with a class, so it is misc
}

// A debug spell like teleport room: free, and it asks the engine to show the player the tiers the game can be set to.
function createSetTier(){
    return createMove("set tier", SET_TIER_TYPE, 0, 0); // not tagged with a class, so it is misc
}

// A bolt that hurts an enemy and gives you back as much health as it took from them (what it really
// took: it can't steal more than the enemy had left, and you can't go past your full health).
function createSiphonHealth(damage, range){
    return createOffensiveMove("siphon health", 4, 250, damage, range,
    [createUpgrade("damage", UP),
    createUpgrade("range", UP),
    createMaxUpgrade("cost", DOWN, 1)]); // not tagged with a class, so it is misc
}

function createHealwave(damage, range){
    return tagClasses(createOffensiveMove("healwave", 11, 250, damage, range,
    [createUpgrade("damage", DOWN),
    createUpgrade("range", UP),
    createMaxUpgrade("cost", DOWN, 1)]), HEAL_CLASS);
}

function createSummonTurret(damage, range, speed, hp, duration){
    return tagClasses(createSummonMove("summon turret", 8, 250, damage, range, speed, hp, duration,
    [createUpgrade("damage", UP),
    createUpgrade("range", UP),
    createMaxUpgrade("cost", DOWN, 1),
    createMaxUpgrade("speed", DOWN, 1),
    createUpgrade("hp", UP),
    createAmountUpgrade("duration", 10, UP)]), SUMMON_CLASS);
}

function createSeeker(damage, range){
    return tagClasses(createOffensiveMove("seeker", SEEKER_COST, 400, damage, range,
    [createUpgrade("damage", UP),
    createUpgrade("range", UP),
    createMaxUpgrade("cost", DOWN, 1)]), CLASSIC_CLASS);
}

// A seeker that flies through walls (it still stops at the edge of the room).
function createGhostSeeker(damage, range){
    return tagClasses(createOffensiveMove("ghostseeker", SEEKER_COST + 2, 800, damage, range,
    [createUpgrade("damage", UP),
    createUpgrade("range", UP),
    createMaxUpgrade("cost", DOWN, 1)]), NECRO_CLASS);
}

// Shot like heal: whichever ally or player it hits can't take damage for `duration` ticks (they can
// still be healed).
function createInvincible(range, duration){
    let move = createMove("invincible", PROJ_TYPE, 10, 300);
    move.range = range;
    move.duration = duration;
    move.upgrades = [createAmountUpgrade("duration", 10, UP),
    createMaxUpgrade("cost", DOWN, 1)];
    return tagClasses(move, EFFECT_CLASS);
}

// Shot like heal: whichever ally or player it hits regains `damage` health every tick for
// `duration` ticks.
function createRegen(range, duration, damage){
    let move = createMove("regen", PROJ_TYPE, 10, 200);
    move.range = range;
    move.duration = duration;
    move.damage = damage;
    move.upgrades = [createUpgrade("range", UP),
    createAmountUpgrade("damage", .1, UP),
    createAmountUpgrade("duration", 10, UP),
    createMaxUpgrade("cost", DOWN, 1)];
    return tagClasses(move, HEAL_CLASS);
}

function createFireWave(damage, range){
    return tagClasses(createOffensiveMove("firewave", 10, 300, damage, range,
    [createUpgrade("damage", UP),
    createUpgrade("range", UP),
    createMaxUpgrade("cost", DOWN, 1)]), CLASSIC_CLASS);
}

// Every aura (heal, damage, fire and firewall) gives experience per target per tick, so they all level
// on the same curve: 100, then 500, 2500... (each level takes 5 times the last).
const AURA_XP = {type: "exponential", start: 100, increase: 5};

function createHealAura(damage, range, duration){
    return tagClasses(createAuraMove("healaura", 30, 1400, damage, range, duration,
    [createAmountUpgrade("damage", .1, DOWN),
    createUpgrade("range", UP),
    createMaxUpgrade("cost", DOWN, 1),
    createAmountUpgrade("duration", 10, UP)], {xp: AURA_XP}), HEAL_CLASS);
}

// A damage aura is cast as a proj that flies up to DAMAGE_AURA_PROJ_RANGE blocks (not upgradable) and
// blooms into an aura where it hits an enemy, hits an obstacle, or runs out of range. The proj does no
// damage. `range` is the aura's radius. Auras earn experience per target hit per tick, so it levels on
// its own, on the shared AURA_XP curve.
const DAMAGE_AURA_PROJ_RANGE = 10;

function createDamageAura(damage, range, duration){
    let move = createAuraMove("damageaura", 10, 800, damage, range, duration,
    [createAmountUpgrade("damage", .05, UP),
    createUpgrade("range", UP),
    createMaxUpgrade("cost", DOWN, 1),
    createAmountUpgrade("duration", 10, UP)], {xp: AURA_XP});
    move.projRange = DAMAGE_AURA_PROJ_RANGE;
    return tagClasses(move, CLASSIC_CLASS);
}

// Cast on the spot, like heal aura. It hurts enemies a little, and everyone on the caster's side
// inside it can't be frozen (and is thawed on entering). `range` is its radius.
function createFireAura(damage, range, duration){
    return tagClasses(createAuraMove("fireaura", 5, 300, damage, range, duration,
    [createAmountUpgrade("damage", .01, UP),
    createUpgrade("range", UP),
    createMaxUpgrade("cost", DOWN, 1),
    createAmountUpgrade("duration", 10, UP)], {xp: AURA_XP}), EFFECT_CLASS);
}

// The boost spells: a ring that spreads out from the caster (like skeleton wave) and boosts
// whoever on the caster's side it passes over, the caster included. `magnitude` is the boost size.
function createBoostWave(name, price, magnitude, amountStep, range, duration){
    let move = createMove(name, PROJ_TYPE, 10, price);
    move.range = range;
    move.duration = duration;
    move.magnitude = magnitude;
    move.upgrades = [createAmountUpgrade("magnitude", amountStep, UP),
    createUpgrade("range", UP),
    createAmountUpgrade("duration", 10, UP),
    createMaxUpgrade("cost", DOWN, 1)];
    return tagClasses(move, EFFECT_CLASS);
}

function createBoostHealth(magnitude, range, duration){
    return createBoostWave("boost health wave", 200, magnitude, 5, range, duration);
}

function createBoostMana(magnitude, range, duration){
    return createBoostWave("boost mana wave", 200, magnitude, 5, range, duration);
}

function createBoostManaRegen(magnitude, range, duration){
    return createBoostWave("boost mana regen wave", 250, magnitude, .5, range, duration);
}

// Shot like speedboost (one ally in a straight line, not the caster): the single-target cousins of
// the boost waves, and the same boost. `magnitude` is how much it adds.
function createBoostBolt(name, magnitude, range, duration){
    let move = createMove(name, PROJ_TYPE, 2, 100);
    move.range = range;
    move.duration = duration;
    move.magnitude = magnitude;
    move.upgrades = [createAmountUpgrade("magnitude", 5, UP),
    createUpgrade("range", UP),
    createAmountUpgrade("duration", 10, UP),
    createMaxUpgrade("cost", DOWN, 1)];
    return tagClasses(move, EFFECT_CLASS);
}

function createHealthBoostBolt(magnitude, range, duration){
    return createBoostBolt("healthboost", magnitude, range, duration);
}

function createManaBoostBolt(magnitude, range, duration){
    return createBoostBolt("manaboost", magnitude, range, duration);
}

function createHealbeam(damage, range){
    return tagClasses(createOffensiveMove("healbeam", 20, 450, damage, range,
    [createUpgrade("damage", UP),
    createUpgrade("range", UP),
    createMaxUpgrade("cost", DOWN, 1)]), HEAL_CLASS);
}

function createLightning(damage, range){
    return tagClasses(createOffensiveMove("lightning", LIGHTNING_COST, 400, damage, range,
    [createUpgrade("damage", UP),
    createUpgrade("range", UP),
    createMaxUpgrade("cost", DOWN, 1)]), CLASSIC_CLASS);
}

function createChainLightning(damage, range){
    return tagClasses(createOffensiveMove("chainlightning", 20, 950, damage, range,
    [createUpgrade("damage", UP),
    createUpgrade("range", UP),
    createMaxUpgrade("cost", DOWN, 1)]), CLASSIC_CLASS);
}

function createSummonMage(damage, range, speed, hp, duration){
    return tagClasses(createSummonMove("summon mage", 20, 700, damage, range, speed, hp, duration,
    [createUpgrade("damage", UP),
    createUpgrade("range", UP),
    createMaxUpgrade("cost", DOWN, 1),
    createMaxUpgrade("speed", DOWN, 1),
    createUpgrade("hp", UP),
    createAmountUpgrade("duration", 10, UP)]), SUMMON_CLASS);
}

// A bolt that bursts into a small green explosion where it hits (see lichbolt in projectile.js).
// Players can learn it, and the summoned lich shoots it too.
function createLichBolt(damage, range){
    return tagClasses(createOffensiveMove("lichbolt", 3, 300, damage, range,
    [createUpgrade("damage", UP),
    createUpgrade("range", UP),
    createMaxUpgrade("cost", DOWN, 1)]), NECRO_CLASS);
}

// Raises a lich from a corpse, like summon skeleton and summon ghost do: the spell is a shot that
// has to hit a corpse. The lich is just like a summon mage, but it shoots lichbolts.
function createSummonLich(damage, range, speed, hp, duration){
    let move = createSummonMove("summon lich", 20, 700, damage, range, speed, hp, duration,
    [createUpgrade("damage", UP),
    createUpgrade("range", UP),
    createMaxUpgrade("cost", DOWN, 1),
    createMaxUpgrade("speed", DOWN, 1),
    createUpgrade("hp", UP),
    createAmountUpgrade("duration", 10, UP)]);
    move.type = PROJ_TYPE;
    return tagClasses(move, NECRO_CLASS);
}

function createSummonHealer(damage, range, speed, hp, duration){
    return tagClasses(createSummonMove("summon healer", 25, 900, damage, range, speed, hp, duration,
    [createUpgrade("damage", DOWN),
    createUpgrade("range", UP),
    createMaxUpgrade("cost", DOWN, 1),
    createMaxUpgrade("speed", DOWN, 1),
    createUpgrade("hp", UP),
    createAmountUpgrade("duration", 10, UP)]), SUMMON_CLASS);
}

function createArmageddon(damage){
    // not tagged with a class, so it is misc
    return createOffensiveMove("armageddon", 35, 50000, damage, null,
    [createUpgrade("damage", UP),
    createMaxUpgrade("cost", DOWN, 1)])
}

// What a player of this class pays for a spell: half (rounded up) if the spell carries their
// class tag, the full price otherwise. Misc spells (no tags) are never discounted.
function spellPrice(move, playerClass){
    const tags = move.classes || [];
    return tags.includes(playerClass) ? Math.ceil(move.price / 2) : move.price;
}

function createAll(){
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
        lichbolt: createLichBolt(2, 10),
        slow: createSlow(20, 30, 10),
        speedboost: createSpeedBoost(20, 30, 2),
        afterimage: createAfterImage(10),
        decoy: createDecoy(20, 10),
        "invincible decoy": createInvincibleDecoy(10),
        "ring of fire": createRingOfFire(.2, 2, 50, 2),
        firewall: createFireWall(.2, 2, 50, 1, 5),
        landmine: createLandmine(10),
        "ring of walls": createRingOfWalls(100),
        "place wall": createPlaceWall(100),
        "walled in": createWalledIn(15, 100),
        moat: createMoat(2, 200),
        "hole moat": createHoleMoat(200),
        "remove wall": createRemoveWall(15),
        shield: createShield(10, 1),
        "give shield": createGiveShield(20, 10, 1),
        "remove wall wave": createRemoveWallWave(WAVE_RANGE),
        "wall wave": createWallWave(6, 100),
        heal: createHeal(-3, 15),
        freeze: createFreeze(15, 30),
        shockwave: createShockwave(1, 4),
        energystream: createEnergyStream(8, 7),
        "teleport forward": createTeleport("forward", TELEPORT_DISTANCE),
        "teleport right": createTeleport("right", TELEPORT_DISTANCE),
        "teleport left": createTeleport("left", TELEPORT_DISTANCE),
        "teleport back": createTeleport("back", TELEPORT_DISTANCE),
        healwave: createHealwave(-5, 4),
        "siphon health": createSiphonHealth(2, 15),
        "summon turret": createSummonTurret(1, 20, 6, 10, 300),
        seeker: createSeeker(1, 14),
        ghostseeker: createGhostSeeker(1, 14),
        invincible: createInvincible(15, 30),
        regen: createRegen(15, 30, .1),
        healbeam: createHealbeam(-8, 20),
        firewave: createFireWave(1, 8),
        healaura: createHealAura(-.1, 1, 100),
        healthboost: createHealthBoostBolt(5, 20, 100),
        manaboost: createManaBoostBolt(5, 20, 100),
        "boost health wave": createBoostHealth(5, 3, 100),
        "boost mana wave": createBoostMana(5, 3, 100),
        "boost mana regen wave": createBoostManaRegen(.5, 3, 100),
        fireaura: createFireAura(.01, 3, 150),
        damageaura: createDamageAura(.05, 3, 100),
        lightning: createLightning(15, 20),
        "summon mage": createSummonMage(1, 15, 6, 10, 300),
        "summon lich": createSummonLich(1, 15, 6, 10, 300),
        "summon healer": createSummonHealer(-3, 15, 6, 10, 300),
        chainlightning: createChainLightning(10, 45),
        armageddon: createArmageddon(50)
    };
}

