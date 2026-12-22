const {UP, LEFT, DOWN, RIGHT, GOOD, BAD} = require('./constants.js');
const {getDistance, removeItem, createDimensions } = require("./utils");
const {createMagicBolt, createSlow, createFreeze, createFireWave, createFireball, createGhostBolt, createWalledIn, createEnergyStream, createShockwave, createSeeker, createMagicOrb, createLichBolt, createLightning, createSiphonHealth, teleportPlayer} = require('./moves.js');
const { createProjectile, createExplosion, directionlessShot } = require('./projectile.js');
const { randomDirection, chaseTarget, inVicinity, checkMove, move, up, oppositeDirection, down, right, left, createStateBounds, readyToMove, createPos, findClosest, targetInLine, lShapedSeek} = require('./algorithm/move.js');
const { findTargetInLine } = require('./algorithm/projectile.js');
const { entitySingleCollision, makeEntity, doDamage } = require('./entity.js');
const { addObstacle, createCorpse, lookUpObstacle, hasWallBetween } = require('./obstacles.js');
const { hasEffect } = require('./effects.js');
const { payPlayers } = require('./rewards.js');
const { isTransparent } = require('./chain.js');
const { bossMove, makeSegment, segmentedEnemyDeathFunc, makeMainSegment, segmentedBossCollision, segmentedEnemyTakeDamage } = require('./boss.js');

module.exports = {
    handleEnemies,
    createDummy,
    createEvilHexagon,
    createChaser,
    createKamakaze,
    createStationaryShooter,
    createStagnentShooter,
    createMagicBoltShooter,
    createLineWalker,
    createFreezer,
    createFireballGuy,
    createTrapper,
    createEnergyDemon,
    createShockwaver,
    createSeekerShooter,
    createSpellChaser,
    createChasingShooter,
    createMagicOrbShooter,
    createLichBoltShooter,
    createLightningShooter,
    createSiphonShooter,
    createBoss,
    createSummoner,
    createSpawner,
    createRandomEnemies,
    basicEnemies,
}

function createEnemy(pos, hp, damage, color, speed, moveFunc, gold){
    let enemy = makeEntity(pos, hp, 0, 0, {}, null, speed, BAD, GOOD, entitySingleCollision, doDamage, enemyDeathFunc, 
        color, null, null);
    enemy.gold = gold;
    enemy.damage = damage;
    enemy.moveFunc = moveFunc;
    return enemy;
}

function createBoss(pos, hp, color, speed, gold){
    let boss = createEnemy(pos, hp, 0, color, speed, bossMove, gold);
    boss.moveFunc = bossMove;
    boss.collisionFunc = segmentedBossCollision;
    boss.segments = [makeMainSegment(pos, createDimensions(2, 2), createDimensions(0, 0), 100),
        makeSegment(pos, createDimensions(2, 2), createDimensions(-2, 2), 100),
        makeSegment(pos, createDimensions(2, 2), createDimensions(2, 2), 100)];
    boss.deathFunc = segmentedEnemyDeathFunc;
    boss.moves = {"magicbolt" : createMagicBolt(2, 20),
                "fireball": createFireball(5, 20)};
    boss.currentMove = "magicbolt";
    boss.facing = DOWN; // the way it fires at the start; rotate.js turns it with the room. (Not pos.direction: cut scenes turn that as it walks.)
    boss.boss = true;
    return boss;
}

// The first boss: it stands where it is and keeps calling chasers and shooting chasers to its side, up to
// SUMMONER_MAX_MINIONS at once. Kill it (50 hp) and whatever it called is gone with it (see db.js).
const SUMMONER_MAX_MINIONS = 6;
const SUMMONER_SPEED = 19; // it acts every 20th tick (the game runs at 10 ticks a second), so it summons every 2 seconds

function createSummoner(x, y){
    const boss = createEnemy(createPos(x, y), 50, 0, "#AA22FF", SUMMONER_SPEED, summonerMove, 50);
    boss.boss = true;
    return boss;
}

function isFreeSquare(state, pos){
    const there = (guy) => guy.pos && guy.pos.x == pos.x && guy.pos.y == pos.y;
    return checkMove(pos, createStateBounds(state), state.obstacles) &&
        !state.enemies.some(there) && !Object.values(state.players).some(there);
}

function summonerMove(state, boss){
    const minions = state.enemies.filter((enemy) => enemy.minion).length;
    if (minions >= SUMMONER_MAX_MINIONS){
        return;
    }
    const around = [];
    for (let dx = -2; dx <= 2; ++dx){
        for (let dy = -2; dy <= 2; ++dy){
            const pos = createPos(boss.pos.x + dx, boss.pos.y + dy);
            if ((dx != 0 || dy != 0) && isFreeSquare(state, pos)){
                around.push(pos);
            }
        }
    }
    if (around.length == 0){
        return;
    }
    const pos = around[Math.floor(Math.random() * around.length)];
    const make = Math.random() < .5 ? createChaser : createChasingShooter;
    const minion = make(pos.x, pos.y);
    minion.minion = true;
    state.enemies.push(minion);
}

function createDummy(x, y){
    return createEnemy(
        createPos(x, y),
        1, 1, "#FFFFFF", 10, null, 1
    );
}

// The dark wizard: it does nothing but take part in cut scenes (it has no moveFunc, and the room it lives in
// is a safe place, so it is never run as an enemy). It is drawn with its picture (res/enemy/dark_wizard.png), or as a
// black hexagon until that has loaded.
function createEvilHexagon(x, y){
    const evil = createEnemy(createPos(x, y, DOWN), 1, 0, "#000000", 10, null, 0);
    evil.shape = "hexagon";
    evil.picture = "dark_wizard";
    return evil;
}

function createLineWalker(x, y, direction){
    return createEnemy(
        createPos(x, y, direction ? direction : randomDirection()),
        2, 1, "#FFFF00", 10, moveLine, 2
    );
}

function createChaser(x, y){
    let chaser = createEnemy(
        createPos(x, y),
        10, 1, "#885511", 4, chaserMove, 5
    );
    chaser.range = 20;
    chaser.target = null;
    return chaser;
}

function createKamakaze(x, y){
    let kamakaze = createEnemy(
        createPos(x, y),
        3, 1, "#ee0000", 4, kamakazeMove, 2
    );
    kamakaze.range = 20;
    kamakaze.target = null;
    return kamakaze;
}

// A shooter that never moves. It fires `move` (made with one of the create...() functions in moves.js)
// down its row or column whenever someone is lined up with it in range.
function createStationaryShooter(x, y, move, color){
    let shooter = createEnemy(
        createPos(x, y),
        2, 1, color, 4, directionlessShot, 2
    );
    shooter.moves = {[move.name]: move};
    shooter.currentMove = move.name;
    return shooter;
}

function createStagnentShooter(x, y){
    return createStationaryShooter(x, y, createSlow(20, 30, 10), "#FF33FF");
}

function createMagicBoltShooter(x, y){
    return createStationaryShooter(x, y, createMagicBolt(1, 20), "#3399FF");
}

// A shooter that chases its target and fires `move` (made with one of the create...() functions in
// moves.js) as soon as the target is lined up in range. Give it a different spell to make a different shooter.
function createSpellChaser(x, y, move, color, hp){
    let shooter = createEnemy(
        createPos(x, y), hp || 7, 1, color, 4, chasingShooterMove, 4
    );
    shooter.range = 20;
    shooter.target = null;
    shooter.moves = {[move.name]: move};
    shooter.currentMove = move.name;
    return shooter;
}

function createChasingShooter(x, y){
    return createSpellChaser(x, y, createMagicBolt(1, 20), "#25EE55");
}

function createMagicOrbShooter(x, y){
    return createSpellChaser(x, y, createMagicOrb(1, 10, 1, 6), "#FF8800", 12);
}

function createLichBoltShooter(x, y){
    return createSpellChaser(x, y, createLichBolt(2, 10), "#33CC99", 8);
}

function createLightningShooter(x, y){
    return createSpellChaser(x, y, createLightning(3, 15), "#FFFF66", 10);
}

function createSiphonShooter(x, y){
    return createSpellChaser(x, y, createSiphonHealth(2, 15), "#CC0066", 12);
}

function createFreezer(x, y){
    let shooter = createEnemy(
        createPos(x, y), 5, 1, "#94F3FF", 5, freezerMove, 7
    );
    shooter.range = 20;
    shooter.target = null;
    shooter.moves = {freeze: createFreeze(15, 15),
                    firewave: createFireWave(1, 10)};
    shooter.currentMove = "freeze";
    return shooter;
}

function createFireballGuy(x, y){
    let guy = createEnemy(createPos(x, y), 15, 5, "#F4BE2A", 10, chasingShooterMove, 10);
    guy.range = 12;
    guy.target = null;
    guy.moves = {fireball: createFireball(guy.damage, guy.range)};
    guy.currentMove = "fireball";
    return guy;
}

// Walls its target in, and once there is a wall between it and its target (see hasWallBetween) shoots
// ghost bolts at them through the walls. If the walls come down it goes back to walling them in.
function createTrapper(x, y){
    let trapper = createEnemy(createPos(x, y), 8, 1, "#8844CC", 5, trapperMove, 8);
    trapper.range = 15;
    trapper.target = null;
    trapper.moves = {"walled in": createWalledIn(15, 100),
                    ghostbolt: createGhostBolt(1, 15)};
    trapper.currentMove = "walled in";
    return trapper;
}

// Shoots an energy wave (range 10) at a target it lines up with, then teleports 5 squares to
// the left or right (like the teleport spell) so it is no longer in the line of return fire.
const ENERGY_DEMON_TELEPORT = 5;

function createEnergyDemon(x, y){
    let demon = createEnemy(createPos(x, y), 10, 1, "#000000", 3, energyDemonMove, 9);
    demon.range = 15;
    demon.target = null;
    demon.moves = {energystream: createEnergyStream(2, 10)};
    demon.currentMove = "energystream";
    return demon;
}

// A wave of range r reaches r - 1 squares out, so that is how close the target must be.
const SHOCKWAVER_RANGE = 4;

// Sits still and fires a seeker (it homes in on its target) at whoever is within range. Slow to reload.
function createSeekerShooter(x, y){
    let shooter = createEnemy(createPos(x, y), 12, 2, "#CC33AA", 20, seekerShooterMove, 12);
    shooter.range = 25;
    shooter.target = null;
    shooter.moves = {seeker: createSeeker(2, shooter.range)};
    shooter.currentMove = "seeker";
    return shooter;
}

// A chaser that sets off a shockwave once its target is close enough for the wave to reach.
function createShockwaver(x, y){
    let guy = createEnemy(createPos(x, y), 25, 1, "#E0662B", 4, shockwaverMove, 12);
    guy.range = 20;
    guy.target = null;
    guy.moves = {shockwave: createShockwave(2, SHOCKWAVER_RANGE)};
    guy.currentMove = "shockwave";
    return guy;
}

function allEnemies(){
    return [createDummy, createLineWalker, createChaser,
    createKamakaze, createStagnentShooter, createMagicBoltShooter, createChasingShooter,
    createFreezer, createFireballGuy, createTrapper, createEnergyDemon, createShockwaver, createSeekerShooter];
}

// What the easy spawn room produces.
function basicEnemies(){
    return [createChaser, createLineWalker, createDummy];
}

function spawnRandomEnemy(makers){
    return makers[Math.floor(Math.random() * makers.length)];
}

// Config for a room that keeps producing enemies while players are in it:
// one new enemy per tick, never more than `max` alive at once. `makers` are the enemy creators it
// picks from (every enemy, unless told otherwise).
function createSpawner(max, makers){
    return {max: max, makers: makers || allEnemies()};
}

// `count` random enemies, keeping `margin` tiles clear of the bottom edge (where players arrive).
function createRandomEnemies(count, gridsize, margin, makers){
    const enemies = [];
    for (let i = 0; i < count; ++i){
        const x = Math.floor(Math.random() * gridsize);
        const y = Math.floor(Math.random() * (gridsize - margin));
        enemies.push(spawnRandomEnemy(makers || allEnemies())(x, y));
    }
    return enemies;
}

const MIN_SPAWN_DISTANCE = 6;
const SPAWN_ATTEMPTS = 20;

function validSpawnPos(state, pos){
    if (lookUpObstacle(pos, state.obstacles)){
        return false;
    }
    for (const key in state.players){
        if (getDistance(pos, state.players[key].pos) < MIN_SPAWN_DISTANCE){
            return false;
        }
    }
    return true;
}

function spawnEnemies(state){
    const spawner = state.spawner;
    if (!spawner){
        return;
    }
    if (state.enemies.length >= spawner.max){
        return;
    }
    for (let i = 0; i < SPAWN_ATTEMPTS; ++i){
        const pos = createPos(Math.floor(Math.random() * state.gridsize),
            Math.floor(Math.random() * state.gridsize));
        if (validSpawnPos(state, pos)){
            state.enemies.push(spawnRandomEnemy(spawner.makers || allEnemies())(pos.x, pos.y));
            return;
        }
    }
}

function inRange(area, gridsize){
    let valid = true;
    area.forEach(function(pos){
        if (pos.x < 0 || pos.x >= gridsize ||
            pos.y < 0 || pos.y >= gridsize){
            valid = false;
            return;
        }
    });
    return valid;
}

function moveAreaDirection(enemy, gridsize){
    let originalArea = [];
    enemy.area.forEach(function(pos){
        originalArea.push(createPos(pos.x, pos.y));
        switch (enemy.stats.direction){
            case UP:
                pos.y -= 1;
                break;
            case DOWN:
                pos.y += 1;
                break;
            case LEFT:
                pos.x -= 1;
                break;
            case RIGHT:
                pos.x += 1;
                break;
        }
    });
    if(!inRange(enemy.area, gridsize)){
        enemy.area = originalArea;
    }
}

function moveLine(state, enemy){
    let pos = enemy.pos;
    let bounds = createStateBounds(state);
    let direction = null;
    switch(pos.direction){
        case UP:
            direction = up;
            break;
        case DOWN:
            direction = down;
            break;
        case RIGHT:
            direction = right;
            break;
        case LEFT:
            direction = left;
            break;
    }
    if (!move(pos, direction, bounds, state.obstacles)){
        pos.direction = oppositeDirection(pos.direction);
        moveLine(state, enemy);
    }
}

function chaserMove(state, enemy){
    chaseTarget(enemy, state.goodGuys, enemy.range, state);
}

function kamakazeMove(state, enemy){
    chaserMove(state, enemy);
    if (enemy.target != null && getDistance(enemy.pos, enemy.target.pos) <= 3){
        state.projectiles.push(createExplosion(enemy.pos.x, enemy.pos.y, 10, 4));
        removeItem(enemy, state.enemies);
    }
}

function chasingShooterMove(state, enemy){
    let proj = createProjectile(state, enemy, GOOD);
    if (findTargetInLine(enemy, state.goodGuys, proj.range) != null){
        state.projectiles.push(proj);
    }
    else{
        chaserMove(state, enemy);
    }
}

function freezerMove(state, enemy){
    enemy.target = findClosest(enemy, state.goodGuys, enemy.range);
    if (enemy.target){
        let maxRange = 0;
        if (hasEffect(enemy.target, "freeze")){
            enemy.currentMove = "firewave";
            maxRange = Math.floor(enemy.moves[enemy.currentMove].range * .6);
        }
        else {
            enemy.currentMove = "freeze";
            maxRange = enemy.moves[enemy.currentMove].range;
        }
        let direction = targetInLine(enemy, enemy.target);
        if (direction){
            enemy.pos.direction = direction;
            let proj = createProjectile(state, enemy, GOOD);
            if (maxRange > getDistance(enemy.pos, enemy.target.pos)){
                state.projectiles.push(proj);
                return;
            }
        }
        lShapedSeek(enemy, state);
    }
}

function trapperMove(state, enemy){
    enemy.target = findClosest(enemy, state.goodGuys, enemy.range);
    if (!enemy.target){
        return;
    }
    enemy.currentMove = hasWallBetween(state, enemy.pos, enemy.target.pos) ? "ghostbolt" : "walled in";
    const direction = targetInLine(enemy, enemy.target);
    if (direction){
        enemy.pos.direction = direction;
        if (enemy.moves[enemy.currentMove].range > getDistance(enemy.pos, enemy.target.pos)){
            state.projectiles.push(createProjectile(state, enemy, GOOD));
            return;
        }
    }
    lShapedSeek(enemy, state);
}

function seekerShooterMove(state, enemy){
    enemy.target = findClosest(enemy, state.goodGuys, enemy.range);
    if (enemy.target){
        state.projectiles.push(createProjectile(state, enemy, GOOD));
    }
}

function shockwaverMove(state, enemy){
    enemy.target = findClosest(enemy, state.goodGuys, enemy.range);
    if (!enemy.target){
        return;
    }
    if (SHOCKWAVER_RANGE - 1 >= getDistance(enemy.pos, enemy.target.pos)){
        state.projectiles.push(createProjectile(state, enemy, GOOD));
    }
    else {
        chaserMove(state, enemy);
    }
}

function energyDemonMove(state, enemy){
    enemy.target = findClosest(enemy, state.goodGuys, enemy.range);
    if (!enemy.target){
        return;
    }
    const direction = targetInLine(enemy, enemy.target);
    if (direction){
        enemy.pos.direction = direction;
        if (enemy.moves[enemy.currentMove].range > getDistance(enemy.pos, enemy.target.pos)){
            state.projectiles.push(createProjectile(state, enemy, GOOD));
            // the same jump as the teleport spell: a quarter turn left or right of the way it faces
            teleportPlayer(state, enemy, Math.random() < .5 ? 1 : 3, ENERGY_DEMON_TELEPORT);
            return;
        }
    }
    lShapedSeek(enemy, state);
}

function enemyDamage(goodGuys, enemy){
    goodGuys.forEach(function(goodGuy){
        if (inVicinity(goodGuy.pos, enemy.pos) && !isTransparent(goodGuy)){
            goodGuy.takeDamage(goodGuy, enemy.damage);
            enemy.action = true;
        }
    });
}

function doEnemyActions(state){
    state.enemies.forEach(function(enemy){
        if (readyToMove(enemy)){
            if (enemy.moveFunc != null){
                enemy.moveFunc(state, enemy);
            }
            enemyDamage(state.goodGuys, enemy);
        }
        else {
            enemy.action = false;
        }
    });
}

// deathFunc
// returns true if they were removed from the list
function enemyDeathFunc(state, collection, entity, i){
    if (entity.hp <= 0){
        payPlayers(state, entity.gold);
        state.killCount += 1;
        collection.splice(i, 1);
        addObstacle(state, createCorpse(entity.pos, createDimensions(1, 1)));
        return true;
    }
}

function checkEnemies(state){
    let enemies = state.enemies;
    for (let i = 0; i < enemies.length; ++i){
        let enemy = enemies[i]
        if (enemy.deathFunc(state, enemies, enemy, i)){
            --i;
        }
    }
}

function handleEnemies(state){
    checkEnemies(state);
    spawnEnemies(state);
    doEnemyActions(state);
}