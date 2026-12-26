// What the hirer sells. One with `unlockedBy` is only for sale once that boss has been beaten (see progress.js).
const HIRES = {
    dog: {name: "dog", cost: 50, hp: 15, damage: 1, range: 10, speed: 3},
    // Fights like the dog but tougher and harder-hitting (sprites: frontend/res/ally/soldier_*.png)
    soldier: {name: "soldier", cost: 250, hp: 30, damage: 2, range: 10, speed: 3, unlockedBy: "secondBossBeaten"},
    // Doesn't fight: takes your gold to the bank when you tell him to (see runner.js for how he moves).
    runner: {name: "runner", cost: 50, hp: 30, damage: 0, range: 0, speed: 1, runner: true},
};
const { START_PARTY_CAP: PARTY_CAP } = require('./constants'); // what a new player can hire; the trainer raises it (player.partyCap)

module.exports = {
    createSummon,
    controlledScout,
    endScout,
    handleAllies,
    createSkeleton,
    createGhost,
    createLich,
    createMage,
    HIRES,
    hiresForSale,
    PARTY_CAP,
    hireMember,
    reviveMember,
    partyView,
    benchMember,
    equipMember,
    movePartyToRoom,
    dropParty,
    sendRunner,
    handleRunners,
}

const {GOOD, BAD, UP, RIGHT, DOWN, LEFT, SAFE_PLACE} = require('./constants');
const { createMagicBolt, createLichBolt, createHeal, createAll, xpBusiness } = require('./moves');
const { createProjectile, directionlessShot } = require('./projectile.js');
const { findTargetInLine } = require('./algorithm/projectile');
const { chaseTarget, targetInLine, seekTarget, findClosest, readyToMove, createPos, burnOut, inVicinity, move: stepForward, up, right, down, left, createStateBounds } = require('./algorithm/move');
const { getDistance } = require('./utils');
const { getSpeed } = require('./chain');
const { entitySingleCollision, makeEntity, doDamage } = require('./entity');
const { runnerMove } = require('./runner.js');
const { progress } = require('./progress.js');

function createSummon(state, player, move){
    switch(player.currentMove){
        case "summon mage":
            return createMage(player, move);
        case "summon turret":
            return createTurret(player, move);
        case "afterimage":
            return createAfterImage(player, move);
        case "decoy":
            return createDecoy(player, move, false);
        case "invincible decoy":
            return createDecoy(player, move, true);
        case "summon healer":
            return createHealer(player, move);
        case "summon scout":
            return createScout(player, move);
    }
}

function createAlly(pos, type, move, image, moveFunc, player){
    let ally = makeEntity(createPos(pos.x, pos.y, pos.direction), move.hp, move.mana, move.manaRecharge, 
    move.moves, move.currentMove, move.speed, player.team, player.targetTeam, entitySingleCollision, doDamage, 
    null, null, image, null);
    ally.type = type;
    ally.target = null;
    ally.totalDuration = move.duration;
    ally.duration = move.duration;
    ally.moveFunc = moveFunc;
    ally.summoner = player;
    return ally;
}

function createSkeleton(player, move, pos){
    function skeletonMove(state, ally){
        state.enemies.forEach(function(enemy){
            if (inVicinity(ally.pos, enemy.pos)){
                enemy.takeDamage(enemy, ally.damage);
                xpBusiness(ally.summoner.moves["summon skeleton"]);
            }
        });
        chaseTarget(ally, state.enemies, state.gridsize * 2, state);
    }
    let skeleton = createAlly(pos, "skeleton", move, "skeleton", skeletonMove, player);
    skeleton.damage = move.damage;
    return skeleton;
}

function createGhost(player, move, pos){
    function ghostMove(state, ally){
        state.enemies.forEach(function(enemy){
            if (inVicinity(ally.pos, enemy.pos)){
                enemy.takeDamage(enemy, ally.damage);
                xpBusiness(ally.summoner.moves["summon ghost"]);
            }
        });
        chaseTarget(ally, state.enemies, state.gridsize * 2, state);
    }
    let ghost = createAlly(pos, "ghost", move, "ghost", ghostMove, player);
    ghost.passesThroughWalls = true;
    ghost.damage = move.damage;
    return ghost;
}

// The closest enemy lined up with the ally in any of the four directions (or standing on the same square), within `range`.
// Unlike findTargetInLine this does not depend on the way the ally happens to be facing.
function closestInLine(ally, enemies, range){
    let best = null;
    let bestDistance = range;
    enemies.forEach(function(enemy){
        if (enemy.pos.x != ally.pos.x && enemy.pos.y != ally.pos.y){
            return;
        }
        const distance = getDistance(ally.pos, enemy.pos);
        if (distance < bestDistance){
            best = enemy;
            bestDistance = distance;
        }
    });
    return best;
}

// A mage and a lich are the same ally: it walks toward enemies and shoots one it is facing and lined up with. If none is in
// front it can pivot on the spot to one lined up on another side (or on its own square) and shoot it in the same turn. The
// bolt starts on the ally's own square. They only differ in the bolt.
function createBoltCaster(player, move, pos, type, image, bolt, spellName){
    function casterMove(state, ally){
        const range = ally.moves[ally.currentMove].range;
        // As it always did, it shoots what it is facing. If that is nothing, it pivots on the spot (free, in the same turn)
        // to whichever enemy is lined up on another side and shoots that instead, rather than walking to get the facing right.
        const facing = findTargetInLine(ally, state.enemies, range);
        const target = facing || closestInLine(ally, state.enemies, range);
        if (target){
            if (!facing){
                ally.pos.direction = targetInLine(ally, target) || ally.pos.direction; // (on its square: keep facing)
            }
            let proj = createProjectile(state, ally, BAD);
            // its hits level up the summoner's spell, like a skeleton's hits do
            proj.xpOwner = ally.summoner;
            proj.xpName = spellName;
            state.projectiles.push(proj);
        }
        else{
            chaseTarget(ally, state.enemies, state.gridsize * 2, state);
        }
    }
    let caster = createAlly(pos, type, move, image, casterMove, player);
    caster.moves = {[bolt.name]: bolt};
    caster.currentMove = bolt.name;
    return caster;
}

function createMage(player, move){
    let mage = createBoltCaster(player, move, player.pos, "mage", "hero", createMagicBolt(move.damage, move.range), "summon mage");
    mage.color = MAGE_COLOR; // drawn as the wizard sprite in maroon
    return mage;
}

// Like a mage, but its bolts are green and it has its own sprite (res/ally/lich_*.png).
// It is raised from a corpse (summon lich), so it appears where the corpse was.
function createLich(player, move, pos){
    return createBoltCaster(player, move, pos, "lich", "lich", createLichBolt(move.damage, move.range), "summon lich");
}

function createTurret(player, move){
    function turretMove(state, ally){
        const first = state.projectiles.length;
        directionlessShot(state, ally);
        // its hits level up the summoner's spell, like a mage's do
        state.projectiles.slice(first).forEach(function(proj){
            proj.xpOwner = ally.summoner;
            proj.xpName = "summon turret";
        });
    }
    let turret = createAlly(player.pos, "turret", move, "hero", turretMove, player);
    turret.moves = {magicbolt: createMagicBolt(move.damage, move.range)};
    turret.currentMove = "magicbolt";
    return turret;
}

// ---- Party ----
// Hired helpers. A party member is an ally that belongs to a player (player.party) instead of to a
// room: it follows its owner everywhere, standing on the owner's square when they change rooms. It
// has no time limit. A member that dies stays on the owner's roster (player.roster, by hire name) and
// comes back when the owner pays the nurse to heal it (see npc.js). Each kind of hire has its own `range`: how
// far from its owner an enemy can be and still get chased and bitten.
const PARTY_LEASH = 2; // how far from its owner a member drifts while nothing is going on

function createPartyMember(player, hire){
    function memberMove(state, ally){
        const owner = ally.summoner;
        const enemy = findClosest(owner, state.enemies, hire.range);
        if (enemy != null){
            ally.target = enemy;
            if (inVicinity(ally.pos, enemy.pos)){
                enemy.takeDamage(enemy, ally.damage);
            }
            else {
                seekTarget(ally, state);
            }
        }
        else {
            ally.target = owner;
            if (getDistance(ally.pos, owner.pos) > PARTY_LEASH){
                seekTarget(ally, state);
            }
        }
    }
    const stats = {hp: hire.hp, speed: hire.speed, duration: Infinity};
    let member = createAlly(player.pos, hire.name, stats, hire.name, hire.runner ? runnerMove : memberMove, player);
    member.damage = hire.damage;
    if (hire.runner) member.color = RUNNER_COLOR; // drawn as the wizard sprite in gold
    return member;
}

/** The names of the hires for sale, as far as the game has got. */
function hiresForSale(){
    return Object.keys(HIRES).filter((name) => !HIRES[name].unlockedBy || progress[HIRES[name].unlockedBy]);
}

// Everyone a player has hired is either in their party (player.roster, at most partyCap of them) or waiting in their
// pool (player.bench, as {name, hp}; no limit). Only the party follows them. They swap the two at the hirer.

/** Hires someone, into the party if there is room (standing in `state` where the player is), else into the pool. */
function hireMember(player, state, name){
    if (!Object.prototype.hasOwnProperty.call(HIRES, name)) return null;
    if (player.roster.length >= player.partyCap){
        const waiting = {name, hp: HIRES[name].hp};
        player.bench.push(waiting);
        return waiting;
    }
    player.roster.push(name);
    return addMember(player, state, name);
}

/** The party, in the order they joined it: the live member, or null for one that has fallen. */
function partyView(player){
    const alive = player.party.slice();
    return player.roster.map(function (name){
        const i = alive.findIndex((member) => member.type === name);
        return { name, member: i >= 0 ? alive.splice(i, 1)[0] : null };
    });
}

/** Sends the party member at `index` to the pool, keeping the health they have (0 if fallen). */
function benchMember(player, state, index){
    const entry = Number.isInteger(index) ? partyView(player)[index] : null;
    if (!entry) return false;
    const member = entry.member;
    if (member){
        player.party.splice(player.party.indexOf(member), 1);
        const i = state.allies.indexOf(member);
        if (i >= 0) state.allies.splice(i, 1);
    }
    player.roster.splice(index, 1);
    player.bench.push({name: entry.name, hp: member ? member.hp : 0});
    return true;
}

/** Brings the one at `index` in the pool into the party, if there is room. A fallen one is still fallen. */
function equipMember(player, state, index){
    const waiting = Number.isInteger(index) ? player.bench[index] : null;
    if (!waiting || player.roster.length >= player.partyCap) return false;
    player.bench.splice(index, 1);
    player.roster.push(waiting.name);
    if (waiting.hp > 0) reviveMember(player, state, waiting.name, waiting.hp);
    return true;
}

function addMember(player, state, name){
    const member = createPartyMember(player, HIRES[name]);
    player.party.push(member);
    state.allies.push(member);
    return member;
}

/** Brings a fallen member back, standing where the player is, with `hp` health. */
function reviveMember(player, state, name, hp){
    const member = addMember(player, state, name);
    member.hp = hp;
    return member;
}

/** The player went from room `from` to room `to`: the party goes too, onto the player's square. Call after the player's position is set. */
function movePartyToRoom(player, from, to){
    player.party.forEach(function(member){
        const i = from.allies.indexOf(member);
        if (i >= 0) from.allies.splice(i, 1);
        member.pos.x = player.pos.x;
        member.pos.y = player.pos.y;
        member.pos.direction = player.pos.direction;
        member.target = null;
        to.allies.push(member);
    });
}

/** The player left the game: their party goes with them. */
function dropParty(player, state){
    player.party.forEach(function(member){
        const i = state.allies.indexOf(member);
        if (i >= 0) state.allies.splice(i, 1);
    });
    player.party.length = 0;
    player.roster.length = 0;
    player.bench.length = 0;
    player.away.length = 0;
}

// ---- The bank runner ----

const TALKING_DISTANCE = 1.5; // next to you, corners included
const SENDING_DISTANCE = 3;   // he may have dodged a step or two while you were reading

// However many of their runners are around, a player deals with one at a time: the nearest (the first hired, if
// two are as near as each other). Null if none is within `range`.
function nearestRunner(player, state, range){
    let nearest = null;
    for (const member of player.party){
        if (!HIRES[member.type] || !HIRES[member.type].runner || !state.allies.includes(member)) continue;
        const distance = getDistance(member.pos, player.pos);
        if (distance <= range && (!nearest || distance < getDistance(nearest.pos, player.pos))) nearest = member;
    }
    return nearest;
}

/**
 * The player's runner takes all their gold to the bank. Out in a battle room he is then gone (he keeps his
 * place in the party) until the player is back in a safe place. Returns true if he went.
 */
function sendRunner(player, state){
    const runner = nearestRunner(player, state, SENDING_DISTANCE);
    if (player.hp <= 0 || !runner || !(player.gold > 0)) return false;
    player.savings += player.gold;
    player.gold = 0;
    if (state.type != SAFE_PLACE){
        player.away.push({name: runner.type, hp: runner.hp});
        player.party.splice(player.party.indexOf(runner), 1);
        state.allies.splice(state.allies.indexOf(runner), 1);
        player.npc = null;
    }
    return true;
}

/** Brings runners back to players who are in a safe place, and lets the others talk to the one beside them. */
function handleRunners(state){
    for (const id in state.players){
        const player = state.players[id];
        if (state.type == SAFE_PLACE){
            player.away.splice(0).forEach(function(gone){
                reviveMember(player, state, gone.name, gone.hp);
            });
        }
        if (player.npc && player.npc.type === "runner") player.npc = null;
        const runner = nearestRunner(player, state, TALKING_DISTANCE);
        if (runner && !player.npc){
            player.npc = {type: "runner", pos: runner.pos};
        }
    }
}

// Members that died (checkAllies already took them out of the room) are gone from the party too.
function pruneParties(state){
    for (const id in state.players){
        const player = state.players[id];
        if (player.party){
            player.party = player.party.filter((member) => state.allies.includes(member));
        }
    }
}

function createAfterImage(player, move){
    function afterImageMove(state, ally){
        ally.hp = 1;
    }
    let afterImage = createAlly(player.pos, "afterimage", move, "hero", afterImageMove, player);
    afterImage.color = player.color; // drawn as a copy of the caster's wizard
    afterImage.transparent = true;
    return afterImage;
}

const STEP_FUNCS = {[UP]: up, [RIGHT]: right, [DOWN]: down, [LEFT]: left};

// Looks like the caster (like an after image) but isn't transparent: enemies go for it. It runs in a
// straight line the way the caster was facing, and stops against a wall or the edge of the room. Every
// hit it takes levels up the spell. An invincible one takes no damage at all and only goes away when
// its duration runs out; a plain one has `move.hp` health and dies when it is spent.
function createDecoy(player, move, invincible){
    function decoyMove(state, ally){
        stepForward(ally.pos, STEP_FUNCS[ally.pos.direction], createStateBounds(state), state.obstacles);
    }
    const name = invincible ? "invincible decoy" : "decoy";
    let decoy = createAlly(player.pos, "decoy", move, "hero", decoyMove, player);
    decoy.color = player.color; // drawn as a copy of the caster's wizard
    const takeHit = decoy.takeDamage;
    decoy.takeDamage = function(entity, damage){
        if (damage > 0 && decoy.summoner.moves[name]){
            xpBusiness(decoy.summoner.moves[name]);
        }
        if (invincible && damage > 0){
            return;
        }
        return takeHit(entity, damage);
    };
    return decoy;
}

// ---- The scout ----
// An ally with no mind of its own: while its summoner has one (player.scout), their movement keys steer it instead of
// them (see engine.js). Their own body stays where it was, and can still be hurt.

function createScout(player, move){
    // it walks at the same speed as its summoner
    const stats = {hp: move.hp, speed: player.speed, duration: move.duration};
    let scout = createAlly(player.pos, "scout", stats, "hero", null, player);
    scout.color = SCOUT_COLOR; // drawn as the wizard sprite in green
    player.scout = scout;
    return scout;
}

/** Takes the scout `player` is steering (if any) out of `state`, and gives them their own body back. */
function endScout(player, state){
    const i = state.allies.indexOf(player.scout);
    if (i >= 0) state.allies.splice(i, 1);
    player.scout = null;
}

/**
 * The scout `player` is steering in `state`, or null. One that is gone (dead, out of time, left behind in another
 * room, or its summoner is dead) stops being theirs here.
 */
function controlledScout(player, state){
    const scout = player.scout;
    if (!scout) return null;
    if (player.hp > 0 && !checkDead(scout) && !checkDuration(scout) && state.allies.includes(scout)) return scout;
    endScout(player, state);
    return null;
}

// A scout nobody is steering any more (its summoner died or left the room) goes away. So do any whose time is up.
function checkScouts(state){
    for (const id in state.players){
        controlledScout(state.players[id], state);
    }
    const steered = (scout) => Object.values(state.players).some((player) => player.scout === scout);
    state.allies = state.allies.filter((ally) => ally.type !== "scout" || steered(ally));
}

const SCOUT_COLOR = "#3c9a5f";
const HEALER_COLOR = "#f2f2f2";
const MAGE_COLOR = "#8a2a2a";
const RUNNER_COLOR = "#d4af37";

function createHealer(player, move){
    function healerMove(state, ally){
        // make healer only heal those who don't have full health
        let proj = createProjectile(state, ally, BAD);
        if (findTargetInLine(ally, state.goodGuys, proj.range) != null){
            // health it gives back levels up the summoner's spell
            proj.xpOwner = ally.summoner;
            proj.xpName = "summon healer";
            state.projectiles.push(proj);
        }
        else{
            chaseTarget(ally, state.goodGuys, state.gridsize * 2, state);
        }
    }
    let healer = createAlly(player.pos, "healer", move, "hero", healerMove, player);
    healer.color = HEALER_COLOR; // drawn as the wizard sprite in white
    healer.moves = {heal: createHeal(move.damage, move.range)};
    healer.currentMove = "heal";
    return healer;
}

function moveAllies(state){
    state.allies.forEach(function(ally){
        ally.duration -= 1;
        // a scout is moved by key presses, so like a player it only counts up to its next step
        if (ally.type === "scout" && ally.counter < getSpeed(ally)){
            ally.counter++;
        }
        if (ally.moveFunc != null){
            if (readyToMove(ally)){
                ally.moveFunc(state, ally);
            }
        }
    });
}

function checkDead(ally){
    return ally.hp <= 0;
}

function checkDuration(ally){
    return ally.duration <= 0; 
}

function checkAllies(state){
    let allies = state.allies;
    for (let i = 0; i < allies.length; ++i){
        if (checkDead(allies[i]) || checkDuration(allies[i])){
            allies.splice(i, 1);
            --i;
        }
    }
}

function handleAllies(state){
    // checkEnemies(state);
    // spawnEnemies(state);
    // moveEnemies(state);
    checkAllies(state);
    checkScouts(state);
    pruneParties(state);
    moveAllies(state);
}