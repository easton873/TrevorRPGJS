const { moveRandom, findClosest, createPos } = require("./algorithm/move")
const { entitySegmentCollision, doDamage, doNoDamage } = require("./entity");
const { createProjectile } = require("./projectile");
const { removeItem } = require("./utils");
const { DOWN, GOOD, BAD } = require("./constants");

module.exports = {
    segmentedEnemyTakeDamage,
    makeSegment,
    makeMainSegment,
    bossMove,
    segmentedBossCollision,
    segmentedEnemyDeathFunc,
}

function segmentedEnemyTakeDamage(enemy, damage){
    if (!enemy.alreadyHit){
        enemy.alreadyHit = true;;
        doDamage(enemy, damage);
    }
}

function segmentedEnemyDeathFunc(state, collection, boss, i){
    let main = false;
    for (let i = 0; i < boss.segments.length; ++i){
        let segment = boss.segments[i];
        segment.alreadyHit = false;
        if (segment.hp <= 0){
            main = segment.main;
            removeItem(segment, boss.segments);
            --i;
            if (boss.segments.length == 1){
                boss.segments[0].takeDamage = segmentedEnemyTakeDamage;
                boss.currentMove = "fireball";
            }
        }
    }
    if (main){
        for (var key in state.players){
            state.players[key].gold += boss.gold;
        }
        state.killCount += 1;
        collection.splice(i, 1);
        return true;
    }
    return false;
}

function makeSegment(pos, dimensions, offset, hp){
    return {
        pos: pos,
        dimensions: dimensions,
        offset: offset,
        hp: hp,
        totalHp: hp,
        collisionFunc: entitySegmentCollision,
        takeDamage: segmentedEnemyTakeDamage
    }
}

function makeMainSegment(pos, dimensions, offset, hp){
    let segment = makeSegment(pos, dimensions, offset, hp);
    segment.main = true;
    segment.takeDamage = doNoDamage;
    return segment
}

function segmentedBossCollision(enemy, projPos){
    segments = enemy.segments;
    for (let i = 0; i < segments.length; ++i){
        let collided = segments[i].collisionFunc(segments[i], projPos);
        if (collided){
            return collided;
        }
    }
    return null;
}

function bossMove(state, boss){
    let target = findClosest(boss, state.players, state.gridsize, []);
    if (!target){
        return;
    }
    for (let i = 0; i < boss.segments.length; ++i){
        let entityPos = createPos(boss.segments[i].pos.x + boss.segments[i].offset.x, boss.segments[i].pos.y + boss.segments[i].offset.y);
        if (target.pos.x >= entityPos.x && target.pos.x < entityPos.x + boss.segments[i].dimensions.x){
            let proj = createProjectile(state, boss, GOOD, createPos(target.pos.x, entityPos.y + boss.segments[i].dimensions.y, DOWN));
            proj.shooter = BAD;
            state.projectiles.push(proj);
            return;
        }
    }
    if (target.pos.x > boss.pos.x){
        boss.pos.x += 1
    }
    else {
        boss.pos.x -= 1;
    }
}