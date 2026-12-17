module.exports = {
    createSummon,
    handleAllies,
    createSkeleton,
    createGhost,
    createLich,
}

const {GOOD, BAD, UP, RIGHT, DOWN, LEFT} = require('./constants');
const { createMagicBolt, createLichBolt, createHeal, createAll, xpBusiness } = require('./moves');
const { createProjectile, directionlessShot } = require('./projectile.js');
const { findTargetInLine } = require('./algorithm/projectile');
const { chaseTarget, seekTarget, findClosest, readyToMove, createPos, burnOut, inVicinity, move: stepForward, up, right, down, left, createStateBounds } = require('./algorithm/move');
const { getDistance } = require('./utils');
const { entitySingleCollision, makeEntity, doDamage } = require('./entity');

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
        case "summon dog":
            return createDog(player, move);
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

// A mage and a lich are the same ally: it walks toward enemies and shoots when one is in line.
// They only differ in the bolt they shoot.
function createBoltCaster(player, move, pos, type, image, bolt, spellName){
    function casterMove(state, ally){
        // add a random move around for when there are no targets
        let proj = createProjectile(state, ally, BAD);
        if (findTargetInLine(ally, state.enemies, proj.range) != null){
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
    return createBoltCaster(player, move, player.pos, "mage", "hero", createMagicBolt(move.damage, move.range), "summon mage");
}

// Like a mage, but its bolts are green and it has its own sprite (res/ally/lich_*.png).
// It is raised from a corpse (summon lich), so it appears where the corpse was.
function createLich(player, move, pos){
    return createBoltCaster(player, move, pos, "lich", "lich", createLichBolt(move.damage, move.range), "summon lich");
}

function createTurret(player, move){
    let turret = createAlly(player.pos, "turret", move, "hero", directionlessShot, player);
    turret.moves = {magicbolt: createMagicBolt(move.damage, move.range)};
    turret.currentMove = "magicbolt";
    return turret;
}

// A dog stays close to its summoner and follows them around. When an enemy gets within `move.range`
// squares of the summoner it runs the enemy down and bites it (every hit levels up the spell).
function createDog(player, move){
    const LEASH = 2; // how far from the summoner it is allowed to drift while nothing is going on
    function dogMove(state, ally){
        const summoner = ally.summoner;
        const enemy = findClosest(summoner, state.enemies, move.range);
        if (enemy != null){
            ally.target = enemy;
            if (inVicinity(ally.pos, enemy.pos)){
                enemy.takeDamage(enemy, ally.damage);
                xpBusiness(summoner.moves["summon dog"]);
            }
            else {
                seekTarget(ally, state);
            }
        }
        else {
            ally.target = summoner;
            if (getDistance(ally.pos, summoner.pos) > LEASH){
                seekTarget(ally, state);
            }
        }
    }
    let dog = createAlly(player.pos, "dog", move, "dog", dogMove, player);
    dog.damage = move.damage;
    // no time limit: it stays until it dies or the room resets
    dog.duration = Infinity;
    dog.totalDuration = Infinity;
    return dog;
}

function createAfterImage(player, move){
    function afterImageMove(state, ally){
        ally.hp = 1;
    }
    let afterImage = createAlly(player.pos, "afterimage", move, player.color + "_hero", afterImageMove, player);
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
        stepForward(ally.pos, STEP_FUNCS[ally.pos.direction], createStateBounds(state.gridsize), state.obstacles);
    }
    const name = invincible ? "invincible decoy" : "decoy";
    let decoy = createAlly(player.pos, "decoy", move, player.color + "_hero", decoyMove, player);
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

function createHealer(player, move){
    function healerMove(state, ally){
        // make healer only heal those who don't have full health
        let proj = createProjectile(state, ally, BAD);
        if (findTargetInLine(ally, state.goodGuys, proj.range) != null){
            state.projectiles.push(proj);
        }
        else{
            chaseTarget(ally, state.goodGuys, state.gridsize * 2, state);
        }
    }
    let healer = createAlly(player.pos, "healer", move, "hero", healerMove, player);
    healer.moves = {heal: createHeal(move.damage, move.range)};
    healer.currentMove = "heal";
    return healer;
}

function moveAllies(state){
    state.allies.forEach(function(ally){
        ally.duration -= 1;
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
    moveAllies(state);
}