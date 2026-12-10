// imports for the future
const { moveStraight, moveArea, chainMove, instantMove, burnOut, moveAura, noMove,
findClosest, inFront, moveRandom, seekTarget, createPos, moveDirectionalWave, posEqual, seekerSeekTarget} = require('./algorithm/move.js');
const { findTargetInLine, findChainTargets } = require('./algorithm/projectile.js');
const { createSkeleton, createGhost, createLich } = require('./allies.js');
const {UP, LEFT, DOWN, RIGHT, EVERYONE, SAFE_PLACE, BATTLE_PLACE} = require('./constants.js');
const { createSlowEffect, createSpeedBoostEffect, createFreezeEffect, createInvincibleEffect, createRegenEffect, giveEffect } = require('./effects.js');
const { lookUpObstacle, removeObstacle } = require('./obstacles.js');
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
            return areaNecroProj(playersPosPos, moveArea, checkCorpseAreaCollision, skeletonCorpseOnCollision);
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
            return areaProj(playersPosPos, targets, moveArea, checkAreaCollision, singleAreaOnCollision);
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
            return auraProj(playersPosPos, targets * -1, moveAura, checkAuraCollision);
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

function createDud(){
    return {
        pos: createPos(-1,-1),
        getTargets: () => [], // never hits anything, but the game loop still asks
        moveFunc: burnOut,
        range: 0
    }
}

function createExplosion(x, y, damage, range){
    return {
        pos: createPos(x, y),
        targetTeam: EVERYONE,
        getTargets: returnTargetsProxy,
        area: [],
        radius: 1,
        type: "explosion",
        range: range,
        damage: damage,
        moveFunc: moveArea,
        checkCollision: checkAreaCollision,
        onCollision: singleAreaOnCollision
    }
}

// The green blast a lichbolt leaves: one cell on the spot it hit, then a 3x3 square around it, then
// gone. It only hurts the bolt's targets (unlike a fireball's blast, it never hurts the caster's side).
const LICH_BLAST_STAGES = 2;
const LICH_BLAST_RANGE = LICH_BLAST_STAGES + 1; // the game loop removes it on the move after the last stage

function moveLichBlast(proj){
    proj.stage += 1;
    const reach = proj.stage - 1; // 0 = just the centre cell, 1 = the 3x3 square
    proj.area = [];
    for (let y = proj.pos.y - reach; y <= proj.pos.y + reach; ++y){
        for (let x = proj.pos.x - reach; x <= proj.pos.x + reach; ++x){
            proj.area.push(createPos(x, y));
        }
    }
}

function createLichBlast(x, y, damage, targetTeam){
    return {
        pos: createPos(x, y),
        targetTeam: targetTeam,
        getTargets: returnTargetsProxy,
        area: [], // filled in by moveLichBlast, which runs on the first move after it is made
        stage: 0,
        type: "lichblast",
        range: LICH_BLAST_RANGE,
        damage: damage,
        moveFunc: moveLichBlast,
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

function fireballOnCollision(proj, enemy, state){
    let pos = proj.pos
    enemy.takeDamage(enemy, proj.damage);
    state.projectiles.push(createExplosion(pos.x, pos.y, proj.damage / 2, 4));
    proj.range = 1;
}

function lichboltOnCollision(proj, enemy, state){
    enemy.takeDamage(enemy, proj.damage);
    state.projectiles.push(createLichBlast(proj.pos.x, proj.pos.y, proj.damage / 2, proj.targetTeam));
    proj.range = 1;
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

function checkAuraCollision(proj, enemy, state){
    if (inAura(proj, enemy)){ 
        //make less-than-or-equal-to if you want drawn area to count as healing as well
        enemy.takeDamage(enemy, proj.damage);
    }
    // tried to fix a bug here by making the valify health round instead of floor,
    // keep an eye on that if it breaks again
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