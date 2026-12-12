// imports for the future
const { moveStraight, moveArea, moveAreaFromCenter, chainMove, instantMove, burnOut, moveAura, noMove,
findClosest, inFront, moveRandom, seekTarget, createPos, moveDirectionalWave, posEqual, seekerSeekTarget} = require('./algorithm/move.js');
const { findTargetInLine, findChainTargets } = require('./algorithm/projectile.js');
const { createSkeleton, createGhost, createLich } = require('./allies.js');
const {UP, LEFT, DOWN, RIGHT, EVERYONE, SAFE_PLACE, BATTLE_PLACE} = require('./constants.js');
const { createSlowEffect, createSpeedBoostEffect, createFreezeEffect, createInvincibleEffect, createRegenEffect, createFireWardEffect, createHealthBoostEffect, createManaBoostEffect, createManaRegenBoostEffect, giveEffect } = require('./effects.js');
const { lookUpObstacle, removeObstacle } = require('./obstacles.js');
const { directionOffset, awayFrom, pushEnemy, pushObstacle } = require('./push.js');
const {removeItem, returnTargets, getDistance, containsAttribute} = require("./utils");

module.exports = {
    createProjectile,
    createExplosion,
    directionlessShot,
}

// Magic orb. It rests every other frame (range is handed back so only moves use it up), but it
// fires a bolt every frame, turning clockwise: up first, then right, down and left.
const ORB_SHOT_DIRECTIONS = [UP, RIGHT, DOWN, LEFT];

function moveOrb(proj, state){
    proj.ticks += 1;
    if (proj.ticks % 2 == 0){
        proj.range += 1;
    }
    else {
        moveStraight(proj);
    }
    fireOrbBolt(proj, state);
}

function fireOrbBolt(orb, state){
    const direction = ORB_SHOT_DIRECTIONS[orb.shots % ORB_SHOT_DIRECTIONS.length];
    orb.shots += 1;
    let bolt = normalProj(orb.shooter, createPos(orb.pos.x, orb.pos.y, direction), orb.targetTeam,
        "magicbolt", moveStraight, checkSingleCollision, singleOnCollision);
    bolt.damage = orb.boltDamage;
    bolt.range = orb.boltRange;
    bolt.numUses = 1;
    bolt.xpName = "magicorb"; // its hits level up the orb spell, not magic bolt
    state.projectiles.push(bolt);
}

function returnTargetsProxy(state, proj){
    return returnTargets(state, proj.targetTeam);
}

function returnObstacles(state, proj){
    return state.obstacles.content;
}

// getTargets(state, proj)
// moveFunc(proj)
// checkCollision(proj, guy, state)
// onCollision(proj, guy, state)
function baseProj(shooter, pos, getTargets, type, moveFunc, checkCollision, onCollision){
    return {
        shooter: shooter,
        pos: pos,
        getTargets: getTargets,
        type: type,
        moveFunc: moveFunc,
        checkCollision: checkCollision,
        onCollision: onCollision
    };
}

function normalProj(shooter, pos, targetTeam, type, moveFunc, checkCollision, onCollision){
    let proj = baseProj(shooter, pos, returnTargetsProxy, type, moveFunc, checkCollision, onCollision);
    proj.targetTeam = targetTeam;
    return proj;
}

function createProjectile(state, player, targets, startPos){
    let move = player.moves[player.currentMove];
    let shooter = player.id ? player : player.targetTeam * -1;
    let playersPosPos = createPos(player.pos.x, player.pos.y, player.pos.direction);
    if (startPos){
        playersPosPos = startPos;
    }

    function simpleProj(pos, targetTeam, numUses, moveFunc, checkCollision, onCollision){
        let proj = normalProj(shooter, pos, targetTeam, move.name, moveFunc, checkCollision, onCollision);
        proj.damage = move.damage;
        proj.range = move.range;
        proj.numUses = numUses;
        return proj;
    }

    function areaProj(pos, targetTeam, moveFunc, checkCollision, onCollision){
        let proj = normalProj(shooter, pos, targetTeam, move.name, moveFunc, checkCollision, onCollision);
        proj.area = [];
        proj.radius = 1;
        proj.range = move.range;
        proj.damage = move.damage;
        return proj;
    }

    // The rings that start on their center square: see moveAreaFromCenter.
    function fromCenter(proj){
        proj.radius = 0;
        proj.moveFunc = moveAreaFromCenter;
        return proj;
    }

    function auraProj(pos, targetTeam, moveFunc, collisionFunc, onCollision){
        let proj = normalProj(shooter, pos, targetTeam, move.name, moveFunc, collisionFunc, onCollision);
        proj.area = [];
        proj.radius = move.range;
        proj.range = move.duration;
        proj.damage = move.damage;
        return proj;
    }

    function effectProj(pos, targetTeam, numUses, moveFunc, checkCollision, onCollision){
        let proj = normalProj(shooter, pos, targetTeam, move.name, moveFunc, checkCollision, onCollision);
        proj.range = move.range;
        proj.numUses = numUses;
        proj.duration = move.duration;
        proj.magnitude = move.magnitude;
        return proj;
    }

    function targetedProj(pos, targetTeam, numUses, moveFunc, target, checkCollision, onCollision){
        let proj = simpleProj(pos, targetTeam, numUses, moveFunc, checkCollision, onCollision);
        proj.target = target;
        return proj;
    }

    function necroProj(pos, numUses, moveFunc, checkCollision, onCollision){
        let proj = baseProj(shooter, pos, returnObstacles, move.name, moveFunc, checkCollision, onCollision);
        proj.range = move.range;
        proj.numUses = numUses;
        return proj;
    }

    function areaNecroProj(pos, moveFunc, checkCollision, onCollision){
        let proj = necroProj(pos, null, moveFunc, checkCollision, onCollision);
        delete proj.numUses;
        proj.area = [];
        proj.radius = 1;
        return proj;
    }

    // A ring that starts beside the caster (not on them) and boosts the caster's side it passes over.
    function boostWave(createBoost){
        let proj = areaProj(playersPosPos, targets * -1, moveArea, checkAreaCollision, boostOnCollision);
        proj.duration = move.duration;
        proj.magnitude = move.magnitude;
        proj.createBoost = createBoost;
        return proj;
    }

    // Starts on the square in front of the caster and sees obstacles of every kind, so it flies through
    // walls to reach the one it destroys. `checkCollision` picks which obstacles count as a hit.
    function obstacleRemover(checkCollision){
        let remover = baseProj(shooter, inFront(player.pos, player.pos.direction), returnObstacles, move.name, moveStraight, checkCollision, removeObstacleOnCollision);
        remover.range = move.range;
        remover.numUses = 1;
        remover.passesThroughWalls = true;
        return remover;
    }

    // Shoves things: `getTargets` hands it the enemies and every obstacle, so one shot can hit either.
    function pusher(proj, getTargets){
        proj.getTargets = getTargets;
        proj.distance = move.distance;
        return proj;
    }

    switch(move.name){
        case "magicbolt":
            return simpleProj(playersPosPos, targets, 1, moveStraight, checkSingleCollision, singleOnCollision);
        case "magicorb":
            // Handled like the area spells: it hurts whatever it overlaps on every collision check and
            // is never used up (numUses stays 1).
            let orb = simpleProj(playersPosPos, targets, 1, moveOrb, checkSingleCollision, singleAreaOnCollision);
            orb.ticks = 0;          // frames since it was cast; it moves on every other one
            orb.shots = 0;          // bolts fired so far, which picks the next direction
            orb.boltDamage = move.boltDamage;
            orb.boltRange = move.boltRange;
            return orb;
        case "ghostbolt":
            let ghostbolt = simpleProj(playersPosPos, targets, 1, moveStraight, checkSingleCollision, singleOnCollision);
            ghostbolt.passesThroughWalls = true;
            return ghostbolt;
        case "fireball":
            return simpleProj(playersPosPos, targets, 1, moveStraight, checkSingleCollision, fireballOnCollision);
        case "push": {
            // starts in front of the caster and passes through walls, so it can reach a wall to push it
            let push = pusher(baseProj(shooter, inFront(player.pos, player.pos.direction), null, move.name, moveStraight, checkPushCollision, pushOnCollision), enemiesAndObstacles);
            push.targetTeam = targets;
            push.range = move.range;
            push.numUses = 1;
            push.passesThroughWalls = true;
            return push;
        }
        case "push wave": {
            let wave = areaProj(playersPosPos, targets, moveArea, checkPushAreaCollision, pushAreaOnCollision);
            wave.passesThroughWalls = true;
            return fromCenter(pusher(wave, enemiesAndObstacles));
        }
        case "remove wall":
            return obstacleRemover(checkWallCollision);
        case "remove obstacle":
            return obstacleRemover(checkAnyObstacleCollision);
        case "lichbolt":
            return simpleProj(playersPosPos, targets, 1, moveStraight, checkSingleCollision, lichboltOnCollision);
        case "shadowball":
            return simpleProj(playersPosPos, targets, move.numUses, moveStraight, checkSingleCollision, singleOnCollision);
        case "summon skeleton":
            return necroProj(playersPosPos, 1, moveStraight, checkCorpseCollision, skeletonCorpseOnCollision);
        case "summon ghost":
            return necroProj(playersPosPos, 1, moveStraight, checkCorpseCollision, ghostCorpseOnCollision);
        case "summon lich":
            return necroProj(playersPosPos, 1, moveStraight, checkCorpseCollision, lichCorpseOnCollision);
        case "skeleton wave":
            return fromCenter(areaNecroProj(playersPosPos, moveArea, checkCorpseAreaCollision, skeletonCorpseOnCollision));
        case "remove obstacle wave": {
            // a copy of the list, because every obstacle it destroys is taken out of the real one mid-pass
            let wave = areaNecroProj(playersPosPos, moveArea, checkObstacleAreaCollision, removeAreaObstacleOnCollision);
            wave.getTargets = (state) => state.obstacles.content.slice();
            return fromCenter(wave);
        }
        case "chaosbolt":
            return simpleProj(inFront(player.pos), targets, 1, moveRandom, checkSingleCollision, singleOnCollision);
        case "slow":
            return effectProj(playersPosPos, targets, 1, moveStraight, checkSingleCollision, slowOnCollision);
        case "speedboost":
            return effectProj(inFront(player.pos, player.pos.direction), targets * -1, 1, moveStraight, checkSingleCollision, speedBoostOnCollision);
        case "heal":
            return simpleProj(inFront(player.pos, player.pos.direction), targets * -1, 1, moveStraight, checkSingleCollision, singleOnCollision);
        case "freeze":
            return effectProj(playersPosPos, targets, 1, moveStraight, checkSingleCollision, freezeOnCollision);
        case "shockwave":
            return fromCenter(areaProj(playersPosPos, targets, moveArea, checkAreaCollision, singleAreaOnCollision));
        case "healwave":
            return areaProj(playersPosPos, targets * -1, moveArea, checkAreaCollision, singleAreaOnCollision);
        case "seeker":
            return targetedProj(playersPosPos, targets, 1, seekerSeekTarget,
            findClosest(player, state.enemies, state.gridsize * 2), checkSingleCollision, singleOnCollision);
        case "ghostseeker":
            let ghostseeker = targetedProj(playersPosPos, targets, 1, seekerSeekTarget,
            findClosest(player, state.enemies, state.gridsize * 2), checkSingleCollision, singleOnCollision);
            ghostseeker.passesThroughWalls = true;
            return ghostseeker;
        case "invincible":
            return effectProj(inFront(player.pos, player.pos.direction), targets * -1, 1, moveStraight, checkSingleCollision, invincibleOnCollision);
        case "regen":
            let regen = simpleProj(inFront(player.pos, player.pos.direction), targets * -1, 1, moveStraight, checkSingleCollision, regenOnCollision);
            regen.duration = move.duration;
            return regen;
        case "firewall":
            return auraProj(playersPosPos, targets, moveAura, checkAreaCollision, singleAreaOnCollision);
        case "landmine":
            let landmine = normalProj(shooter, playersPosPos, targets, move.name, noMove, mineCollision);
            landmine.range = 3;
            landmine.radius = 5;
            landmine.damage = move.damage;
            landmine.numUses = 1;
            return landmine;
        case "healbeam":
            return targetedProj(playersPosPos, targets * -1, 1, instantMove,
            findTargetInLine(player, returnTargets(state, targets * -1), 20), instantCollision);
        case "firewave":
            if (state.type == SAFE_PLACE){
                return createDud();
            }
            return areaProj(playersPosPos, EVERYONE, moveDirectionalWave, checkAreaCollision, singleAreaOnCollision);
        case "healaura":
            return auraProj(playersPosPos, targets * -1, moveAura, checkAuraCollision, auraOnCollision);
        case "healthboost":
            return effectProj(inFront(player.pos, player.pos.direction), targets * -1, 1, moveStraight, checkSingleCollision, healthBoostOnCollision);
        case "manaboost":
            return effectProj(inFront(player.pos, player.pos.direction), targets * -1, 1, moveStraight, checkSingleCollision, manaBoostOnCollision);
        case "boost health wave":
            return boostWave(createHealthBoostEffect);
        case "boost mana wave":
            return boostWave(createManaBoostEffect);
        case "boost mana regen wave":
            return boostWave(createManaRegenBoostEffect);
        case "fireaura":
            return auraProj(playersPosPos, EVERYONE, moveAura, checkAuraCollision, fireAuraOnCollision);
        case "damageaura":
            return createAuraProj(state, auraProj, playersPosPos, targets, move.projRange);
        case "lightning":
            let target = findTargetInLine(player, returnTargets(state, targets), move.range);
            if (state.type == SAFE_PLACE || !target){
                return createDud();
            }
            return targetedProj(playersPosPos, targets, 1, instantMove, target, instantCollision);
        case "chainlightning":
            if (state.type == SAFE_PLACE){
                return createDud();
            }
            return targetedProj(playersPosPos, targets, 1, chainMove,
            findChainTargets(player, returnTargets(state, targets), state.all, move.range), chainCollision);
        case "armageddon":
            if (state.type == BATTLE_PLACE){
                let proj = areaProj(playersPosPos, EVERYONE, moveArea, checkAreaCollision, singleAreaOnCollision);
                proj.range = state.gridsize;
                return proj;
            }
            else {
                return createDud();
            }
    }
}

// The proj a damage aura is cast with. It flies straight, hurts nothing, and blooms into the real
// aura (built by `makeAura`) the first time it hits an enemy, hits an obstacle or runs out of range.
function createAuraProj(state, makeAura, pos, targetTeam, projRange){
    let proj = normalProj(null, pos, targetTeam, "damageauraproj", moveStraight, checkSingleCollision, projOnCollision);
    proj.range = projRange;
    proj.numUses = 1;
    proj.bloom = function(at){
        const edge = state.gridsize - 1; // a proj that left the room blooms at the edge instead
        const aura = makeAura(createPos(Math.min(Math.max(at.x, 0), edge), Math.min(Math.max(at.y, 0), edge), at.direction), targetTeam, moveAura, checkAuraCollision, auraOnCollision);
        aura.type = "damageaura";
        aura.passesThroughWalls = true; // it may bloom on the wall it hit; only the room's edge ends it
        state.projectiles.push(aura);
    };
    proj.onFinish = projOnFinish;
    return proj;
}

function bloomProj(proj, at){
    if (!proj.bloomed){
        proj.bloomed = true;
        proj.bloom(at);
    }
}

function projOnCollision(proj, enemy, state){
    baseOnCollision(proj, enemy, state);
    bloomProj(proj, proj.pos);
}

// Out of range, or stopped by a wall: it blooms right where it stopped (on the wall, if it hit one).
function projOnFinish(proj, state){
    bloomProj(proj, proj.pos);
}

function createDud(){
    return {
        pos: createPos(-1,-1),
        getTargets: () => [], // never hits anything, but the game loop still asks
        moveFunc: burnOut,
        range: 0
    }
}

// An expanding ring that starts on its center square and hurts whatever it touches. By default it hurts everyone and is drawn red
// (type "explosion"); `type` picks another look and `targetTeam` limits who it hurts. A bigger
// range makes a bigger blast: each tick the ring grows by one cell.
function createExplosion(x, y, damage, range, { type = "explosion", targetTeam = EVERYONE } = {}){
    return {
        pos: createPos(x, y),
        targetTeam: targetTeam,
        getTargets: returnTargetsProxy,
        area: [],
        radius: 0, // explosions start on their center square
        type: type,
        range: range,
        damage: damage,
        moveFunc: moveAreaFromCenter,
        checkCollision: checkAreaCollision,
        onCollision: singleAreaOnCollision
    }
}

function fireProjectileInLine(state, shooter, dist){
    let proj = createProjectile(state, shooter, shooter.targetTeam);
    if (Math.abs(dist) < proj.range){
        state.projectiles.push(proj);
    }
}

function directionlessShot(state, shooter){
    returnTargets(state, shooter.targetTeam).forEach(function(guy){
        if (guy.pos.y == shooter.pos.y){
            let dist = shooter.pos.x - guy.pos.x;
            if (dist < 0){
                shooter.pos.direction = RIGHT;
            }
            else {
                shooter.pos.direction = LEFT;
            }
            fireProjectileInLine(state, shooter, dist);
        }
        else if (guy.pos.x == shooter.pos.x){
            let dist = shooter.pos.y - guy.pos.y;
            if (dist > 0){
                shooter.pos.direction = UP;
            }
            else {
                shooter.pos.direction = DOWN;
            }
            fireProjectileInLine(state, shooter, dist);
        }
    });    
}

// Collision Methods

function valifyHealth(guy){
    if (guy.hp < 0){
        guy.hp = 0;
    }
    else if (guy.hp > guy.totalHp) {
        guy.hp = guy.totalHp;
    }
    guy.hp = Math.round(guy.hp * 10) / 10;
}

function checkSingleCollision(proj, enemy, state){
    if (proj.numUses > 0){
        return enemy.collisionFunc(enemy, proj.pos);
    }
}

function checkCorpseCollision(proj, obstacle, state){
    if(obstacle.dead && proj.numUses > 0 && posEqual(obstacle.pos, proj.pos)){
        return obstacle;
    }
    return null;
}

function obstacleCoversProj(proj, obstacle){
    return proj.pos.x >= obstacle.pos.x && proj.pos.x < obstacle.pos.x + obstacle.dimensions.x &&
        proj.pos.y >= obstacle.pos.y && proj.pos.y < obstacle.pos.y + obstacle.dimensions.y;
}

// An impassable obstacle (a wall) covering the square the proj is on. Lava, holes and corpses are ignored.
function checkWallCollision(proj, obstacle, state){
    return proj.numUses > 0 && obstacle.unpassable && obstacleCoversProj(proj, obstacle) ? obstacle : null;
}

// Any obstacle (wall, lava, hole, corpse) covering the square the proj is on.
function checkAnyObstacleCollision(proj, obstacle, state){
    return proj.numUses > 0 && obstacleCoversProj(proj, obstacle) ? obstacle : null;
}

// Any obstacle that one of the squares of the proj's ring is on.
function checkObstacleAreaCollision(proj, obstacle, state){
    return proj.area.some((pos) => obstacleCoversProj({pos: pos}, obstacle)) ? obstacle : null;
}

// A wave isn't used up by what it destroys: it keeps spreading until its range runs out.
function removeAreaObstacleOnCollision(proj, obstacle, state){
    removeObstacle(state, obstacle);
}

// ---- push and push wave ----

function enemiesAndObstacles(state, proj){
    return returnTargets(state, proj.targetTeam).concat(state.obstacles.content);
}

// Obstacles are told apart from enemies by being in the room's obstacle list (a segmented boss's body
// parts have `dimensions` too, so that can't be used).
function isObstacle(state, guy){
    return state.obstacles.content.includes(guy);
}

// What a push shot is standing on: an enemy on its square, or any obstacle covering its square.
function checkPushCollision(proj, guy, state){
    if (proj.numUses <= 0) return null;
    return isObstacle(state, guy) ? checkAnyObstacleCollision(proj, guy, state) : guy.collisionFunc(guy, proj.pos);
}

// What a hit does to `guy`: obstacles slide. An enemy is shoved only if it really is one of the room's
// enemies; a segmented boss (or one of its body parts, which is what a hit on it reports) stays put.
function shove(state, guy, step, distance){
    if (!step) return;
    if (isObstacle(state, guy)){
        pushObstacle(state, guy, step.dx, step.dy, distance);
    }
    else if (state.enemies.includes(guy)){
        pushEnemy(state, guy, step.dx, step.dy, distance);
    }
}

// Pushed the way the shot was flying, as far as its `distance`.
function pushOnCollision(proj, guy, state){
    baseOnCollision(proj, guy, state);
    shove(state, guy, directionOffset(proj.pos.direction), proj.distance);
}

// The square of the wave's ring that is on this enemy or obstacle (not the wave's own center).
function ringCellOn(proj, guy, state){
    return proj.area.find((cell) => !posEqual(cell, proj.pos) &&
        (isObstacle(state, guy) ? obstacleCoversProj({pos: cell}, guy) : guy.collisionFunc(guy, cell)));
}

function checkPushAreaCollision(proj, guy, state){
    return ringCellOn(proj, guy, state) ? guy : null;
}

// One square straight away from the wave's center, each time the ring touches it. The ring grows a
// square a tick too, so a thing it has pushed is caught up with and pushed again, carried along.
function pushAreaOnCollision(proj, guy, state){
    const cell = ringCellOn(proj, guy, state);
    if (cell){
        shove(state, guy, awayFrom(proj.pos, cell), 1);
    }
}

function removeObstacleOnCollision(proj, obstacle, state){
    baseOnCollision(proj, obstacle, state);
    removeObstacle(state, obstacle);
}

function baseOnCollision(proj, enemy, state){
    proj.numUses -= 1;
    if (proj.numUses <= 0){
        proj.range = 0;
    }
}

function normalOnCollision(proj, enemy, state){
    baseOnCollision(proj, enemy, state);
    valifyHealth(enemy);
}

function singleOnCollision(proj, enemy, state){
    normalOnCollision(proj, enemy, state);
    enemy.takeDamage(enemy, proj.damage);
}

function necroOnCollision(proj, corpse, state, summonFunc, summonName){
    baseOnCollision(proj, corpse, state);
    let player = proj.shooter;
    state.allies.push(summonFunc(player, player.moves[summonName], corpse.pos));
    removeObstacle(state, corpse);
}

function skeletonCorpseOnCollision(proj, corpse, state){
    necroOnCollision(proj, corpse, state, createSkeleton, "summon skeleton");
}

function lichCorpseOnCollision(proj, corpse, state){
    necroOnCollision(proj, corpse, state, createLich, "summon lich");
}

function ghostCorpseOnCollision(proj, corpse, state){
    necroOnCollision(proj, corpse, state, createGhost, "summon ghost");
}

// A projectile that hurts what it hits, sets off `explosion` right there and is used up.
function burstOnCollision(proj, enemy, state, explosion){
    enemy.takeDamage(enemy, proj.damage);
    state.projectiles.push(explosion);
    proj.range = 1;
}

function fireballOnCollision(proj, enemy, state){
    burstOnCollision(proj, enemy, state, createExplosion(proj.pos.x, proj.pos.y, proj.damage / 2, 4));
}

// The lichbolt's blast is a fireball's blast, just smaller (range 2 = one ring, 3 cells across),
// green, and it only hurts the bolt's targets.
function lichboltOnCollision(proj, enemy, state){
    burstOnCollision(proj, enemy, state,
        createExplosion(proj.pos.x, proj.pos.y, proj.damage / 2, 2, { type: "lichblast", targetTeam: proj.targetTeam }));
}

// Every hit is its own effect with its own timer; see effects.js for how they combine.
function addEffect(proj, enemy, effect){
    giveEffect(enemy, effect);
}

function slowOnCollision(proj, enemy, state){
    normalOnCollision(proj, enemy, state);
    addEffect(proj, enemy, createSlowEffect(enemy, proj.duration, proj.magnitude));
}

function speedBoostOnCollision(proj, ally, state){
    normalOnCollision(proj, ally, state);
    addEffect(proj, ally, createSpeedBoostEffect(ally, proj.duration, proj.magnitude));
}

function healthBoostOnCollision(proj, ally, state){
    normalOnCollision(proj, ally, state);
    addEffect(proj, ally, createHealthBoostEffect(ally, proj.duration, proj.magnitude));
}

function manaBoostOnCollision(proj, ally, state){
    normalOnCollision(proj, ally, state);
    addEffect(proj, ally, createManaBoostEffect(ally, proj.duration, proj.magnitude));
}

function freezeOnCollision(proj, enemy, state){
    normalOnCollision(proj, enemy, state);
    addEffect(proj, enemy, createFreezeEffect(enemy, proj.duration));
}

function invincibleOnCollision(proj, guy, state){
    normalOnCollision(proj, guy, state);
    addEffect(proj, guy, createInvincibleEffect(guy, proj.duration));
}

function regenOnCollision(proj, enemy, state){
    normalOnCollision(proj, enemy, state);
    addEffect(proj, enemy, createRegenEffect(enemy, proj.duration, proj.damage));
}

function checkSingleAreaCollision(pos, enemy){
    return enemy.collisionFunc(enemy, pos);
}

function checkCorpseAreaCollision(proj, obstacle, state){
    if (!obstacle.dead){
        return false;
    }
    for (let i = 0; i < proj.area.length; ++i){
        if (posEqual(proj.area[i], obstacle.pos)){
            return obstacle;
        }
    }
    return false;
}

function checkAreaCollision(proj, enemy, state){
    for (let i = 0; i < proj.area.length; ++i){
        let collided = checkSingleAreaCollision(proj.area[i], enemy)
        if (collided){
            return collided;
        }
    }
    return null;
}

function singleAreaOnCollision(proj, enemy, state){
    enemy.takeDamage(enemy, proj.damage);
}

function inAura(proj, enemy){
    let startX = proj.pos.x - proj.radius;
    let startY = proj.pos.y - proj.radius;
    let endX = startX + proj.radius * 2;
    let endY = startY + proj.radius * 2;
    for (let y = startY; y < endY; ++y){
        for (let x = startX; x < endX; ++x){
            let collided = enemy.collisionFunc(enemy, createPos(x, y))
            if (collided){
                return collided;
            }
        }
    }
    return null;
}

// Every tick, each target standing in the aura counts as a hit (so the spell earns experience for
// it), and the aura's effect is applied to it.
function checkAuraCollision(proj, enemy, state){
    //make less-than-or-equal-to if you want drawn area to count as healing as well
    return inAura(proj, enemy) ? enemy : null;
    // tried to fix a bug here by making the valify health round instead of floor,
    // keep an eye on that if it breaks again
}

function auraOnCollision(proj, enemy, state){
    enemy.takeDamage(enemy, proj.damage);
}

function boostOnCollision(proj, guy, state){
    giveEffect(guy, proj.createBoost(guy, proj.duration, proj.magnitude));
}

// Fire aura: enemies in it take a little damage; the caster's side gets a short fire ward instead.
const FIRE_WARD_DURATION = 2;

function fireAuraOnCollision(proj, guy, state){
    if (state.goodGuys.includes(guy)){
        giveEffect(guy, createFireWardEffect(guy, FIRE_WARD_DURATION));
    }
    else {
        guy.takeDamage(guy, proj.damage);
    }
}

function instantCollision(proj, enemy, state){
    if (proj.target == null){
        removeItem(proj, state.projectiles);
    }
}

function chainCollision(proj, enemy, state){
    if (proj.delete){
        removeItem(proj, state.projectiles);
    }
}

function inRange(proj, enemy){
    let position = proj.pos;
    for (let y = position.y - proj.range; y < position.y + proj.range; ++y){
        for (let x = position.x - proj.range; x < position.x + proj.range; ++x){
            let collided = enemy.collisionFunc(enemy, createPos(x, y));
            if (collided){
                return collided;
            }
        }
    }
    return null;
}

function mineCollision(proj, enemy, state){
    let position = proj.pos;
    if (inRange(proj, enemy)){
        state.projectiles.push(createExplosion(position.x, position.y, proj.damage, proj.radius));
        proj.range = -1;
    }
}