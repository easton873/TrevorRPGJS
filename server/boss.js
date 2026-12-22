const { moveRandom, findClosest, createPos } = require("./algorithm/move")
const { entitySegmentCollision, doDamage, doNoDamage } = require("./entity");
const { createProjectile } = require("./projectile");
const { removeItem } = require("./utils");
const { payPlayers } = require("./rewards");
const { UP, DOWN, LEFT, RIGHT, GOOD, BAD } = require("./constants");
const { isTransparent } = require("./chain");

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
        payPlayers(state, boss.gold);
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

// How much a player standing in the boss takes every time it acts.
const BOSS_CONTACT_DAMAGE = 3;

function segmentRect(segment){
    const x = segment.pos.x + segment.offset.x;
    const y = segment.pos.y + segment.offset.y;
    return {x: x, y: y, w: segment.dimensions.x, h: segment.dimensions.y};
}

function overlapsSegment(segment, pos){
    const rect = segmentRect(segment);
    return pos.x >= rect.x && pos.x < rect.x + rect.w && pos.y >= rect.y && pos.y < rect.y + rect.h;
}

// What the boss does every time it acts (see doEnemyActions), whichever way its room has been turned:
//  - anyone standing in one of its segments is hurt;
//  - a segment lined up with the closest player, along either axis, shoots at them from the side they are on
//    (up, down, left or right);
//  - otherwise it slides sideways toward the player. Sideways is across the way it faces: boss.pos.direction
//    is the way it fires at the start (down) and rotates with the room.
function bossMove(state, boss){
    bossContactDamage(state, boss);
    const target = findClosest(boss, state.players, state.gridsize, []);
    if (!target){
        return;
    }
    for (let i = 0; i < boss.segments.length; ++i){
        const rect = segmentRect(boss.segments[i]);
        let start = null;
        if (target.pos.x >= rect.x && target.pos.x < rect.x + rect.w){
            if (target.pos.y >= rect.y + rect.h){
                start = createPos(target.pos.x, rect.y + rect.h, DOWN);
            }
            else if (target.pos.y < rect.y){
                start = createPos(target.pos.x, rect.y - 1, UP);
            }
        }
        else if (target.pos.y >= rect.y && target.pos.y < rect.y + rect.h){
            if (target.pos.x >= rect.x + rect.w){
                start = createPos(rect.x + rect.w, target.pos.y, RIGHT);
            }
            else if (target.pos.x < rect.x){
                start = createPos(rect.x - 1, target.pos.y, LEFT);
            }
        }
        if (start){
            const proj = createProjectile(state, boss, GOOD, start);
            proj.shooter = BAD;
            state.projectiles.push(proj);
            return;
        }
    }
    const axis = (boss.pos.direction == UP || boss.pos.direction == DOWN) ? "x" : "y";
    if (target.pos[axis] > boss.pos[axis]){
        boss.pos[axis] += 1;
    }
    else if (target.pos[axis] < boss.pos[axis]){
        boss.pos[axis] -= 1;
    }
}

function bossContactDamage(state, boss){
    (state.goodGuys || state.players).forEach(function(goodGuy){
        if (!isTransparent(goodGuy) && boss.segments.some((segment) => overlapsSegment(segment, goodGuy.pos))){
            goodGuy.takeDamage(goodGuy, BOSS_CONTACT_DAMAGE);
        }
    });
}
