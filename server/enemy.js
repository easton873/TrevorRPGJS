const {UP, LEFT, DOWN, RIGHT, GOOD} = require('./constants.js');
const {getDistance, removeItem, createDimensions } = require("./utils");
const {createMagicBolt, createSlow, createFreeze, createFireWave, createFireball} = require('./moves.js');
const { createProjectile, createExplosion, directionlessShot } = require('./projectile.js');
const { randomDirection, chaseTarget, inVicinity, checkMove, move, up, oppositeDirection, down, right, left, createStateBounds, readyToMove, createPos, findClosest, targetInLine, lShapedSeek} = require('./algorithm/move.js');
const { findTargetInLine } = require('./algorithm/projectile.js');
const { entitySingleCollision, entitySegmentedCollision, entityAreaCollision } = require('./entity.js');
const { addObstacle, createCorpse } = require('./obstacles.js');

module.exports = {
    handleEnemies,
    createDummy,
    createChaser,
    createLineWalker,
    createFreezer,
    createFireballGuy,
    createBoss,
}

function createSegmentedEnemy(segments){
    let boss = [];
    let stats = {
        targetTeam: GOOD,
        effects: {},
        phase: 0,
        direction: randomDirection(),
        inSync: 0,
    };
    segments.forEach(function(segment){
        segment.stats = stats;
        boss.push(segment);
    });
    return boss;
}

function createSegment(gold, damage, color, area, hp, speed, moveFunc, deathFunc){
    return {
        gold: gold,
        damage: damage,
        color: color,
        area: area,
        totalHp: hp,
        hp: hp,
        speed: speed,
        counter: 0,
        damageFunc: segmentedEnemyDamage,
        collisionFunc: entityAreaCollision,
        moveFunc: moveFunc,
        deathFunc: deathFunc,
    }
}

function createBoss(x, y){
    let speed = 5;
    let seg1 = createSegment(25, 3, "#FFFFFF",
        [
            createPos(x, y), createPos(x + 1, y), 
            createPos(x, y - 1), createPos(x + 1, y - 1),
        ],
        25, speed, bossMove, segmentDeath
    );
    let seg2 = createSegment(25, 3, "#FFFFFF",
        [
            createPos(x + 2, y - 2), createPos(x + 3, y - 2), 
            createPos(x + 2, y - 3), createPos(x + 3, y - 3),
        ],
        25, speed, bossMove, segmentDeath
    );
    let seg3 = createSegment(25, 3, "#FFFFFF",
        [
            createPos(x + 4, y), createPos(x + 5, y), 
            createPos(x + 4, y - 1), createPos(x + 5, y - 1),
        ],
        25, speed, bossMove, segmentDeath
    );
    let segments = [seg1, seg2, seg3];
    return createSegmentedEnemy(segments, 5);
}

function createEnemy(pos, hp, damage, color, speed, moveFunc, gold){
    return {
        gold: gold,
        pos: pos,
        totalHp: hp,
        hp: hp,
        damage: damage,
        color: color,
        speed: speed,
        counter: 0,
        targetTeam: GOOD,
        effects: {},
        moveFunc: moveFunc,
        damageFunc: enemyDamage,
        collisionFunc: entitySingleCollision,
        deathFunc: genericDeathFunc,
    }
}

function createDummy(x, y){
    return createEnemy(
        createPos(x, y),
        1, 1, "#FFFFFF", 10, null, 1
    );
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

function createStagnentShooter(x, y){
    let shooter = createEnemy(
        createPos(x, y),
        2, 1, "#FF33FF", 4, directionlessShot, 2
    );
    shooter.moves = {slow: createSlow(20, 30, 10)};
    shooter.currentMove = "slow";
    return shooter;
}

function createChasingShooter(x, y){
    let shooter = createEnemy(
        createPos(x, y), 7, 1, "#25EE55", 4, chasingShooterMove, 4
    );
    shooter.range = 20;
    shooter.target = null;
    shooter.moves = {magicbolt: createMagicBolt(1, shooter.range)};
    shooter.currentMove = "magicbolt";
    return shooter;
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

function spawnRandomEnemy(){
    let enemies = [createDummy, createLineWalker, createChaser,
        createKamakaze, createStagnentShooter, createChasingShooter,
        createFreezer, createFireballGuy];
    return enemies[Math.floor(Math.random() * enemies.length)];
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
    let bounds = createStateBounds(state.gridsize);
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
    chaseTarget(enemy, state.goodGuys, enemy.range);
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
        if (enemy.target.effects.freeze){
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
        lShapedSeek(enemy);
    }
}

function bossMove(state, enemy){
    if (enemy.stats.inSync >= 3 - enemy.stats.phase){
        enemy.stats.direction = randomDirection();
        enemy.stats.inSync = 1;
    }
    else {
        enemy.stats.inSync += 1;
    }
    moveAreaDirection(enemy, state.gridsize);
}

function segmentDeath(state, enemy){
    if (enemy.phase < 2){
        state.killCount -= 1;
    }
    enemy.stats.phase += 1;
}

function segmentedEnemyDamage(goodGuys, enemy){
    goodGuys.forEach(function(goodGuy){
        
    });
}

function enemyDamage(goodGuys, enemy){
    goodGuys.forEach(function(goodGuy){
        if (inVicinity(goodGuy.pos, enemy.pos) && !goodGuy.transparent){
            goodGuy.hp -= enemy.damage;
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
            enemy.damageFunc(state.goodGuys, enemy);
        }
        else {
            enemy.action = false;
        }
    });
}

function spawnEnemies(state){
    if (state.enemies.length < state.maxEnemies){
        let x = Math.floor(Math.random() * state.gridsize);
        let y = Math.floor(Math.random() * state.gridsize);
        state.enemies.push(spawnRandomEnemy()(x, y));
    }
}

// deathFunc
// returns true if they were removed from the list
function genericDeathFunc(state, collection, entity, i){
    for (var key in state.players){
        state.players[key].gold += entity.gold;
        //enemy.deathFunc(state, enemy);
    }
    state.killCount += 1;
    collection.splice(i, 1);
    addObstacle(state, createCorpse(entity.pos, createDimensions(1, 1)));
    return true;
}

function checkDead(enemy){
    return enemy.hp <= 0;
}

function checkEnemies(state){
    let enemies = state.enemies;
    for (let i = 0; i < enemies.length; ++i){
        let enemy = enemies[i]
        if (checkDead(enemy)){
            if (enemy.deathFunc(state, enemies, enemy, i)){
                --i;
            }
        }
    }
}

function handleEnemies(state){
    checkEnemies(state);
    //spawnEnemies(state);
    doEnemyActions(state);
}