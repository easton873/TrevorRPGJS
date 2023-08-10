const { posEqual, createPos, move } = require("./algorithm/move");
const { xpBusiness } = require("./moves");

module.exports = {
    makeEntity,
    doDamage,
    doNoDamage,
    entitySingleCollision,
    entityAreaCollision,
    entitySegmentCollision,
}

function genericDeathFunc(state, collection, entity, i){
    if (entity.hp <= 0){
        collection.splice(i, 1);
        addObstacle(state, createCorpse(entity.pos, createDimensions(1, 1)));
        return true;
    }
    return false;
}

function makeEntity(pos, hp, mana, manaRecharge, moves, currentMove, speed, team, targetTeam, collisionFunc, takeDamageFunc, deathFunc, color, image, animation){
    return {
        pos: pos,
        totalHp: hp,
        hp: hp,
        totalMana: mana,
        mana: mana,
        manaRecharge: manaRecharge,
        moves: moves,
        currentMove: currentMove,
        speed: speed,
        counter: 0,
        team: team,
        targetTeam: targetTeam,
        effects: {},
        collisionFunc: collisionFunc,
        takeDamage: takeDamageFunc,
        deathFunc: deathFunc,
        color: color,
        image: image,
        animation: animation,
    }
}

function doDamage(entity, damage){
    entity.hp -= damage;
}

function doNoDamage(entity, damage){
    return;
}

function entitySingleCollision(entity, projPos){
    return posEqual(projPos, entity.pos) ? entity : null;
}

function entityAreaCollision(entity, projPos){
    for (let i = 0; i < entity.area.length; ++i){
        let collided = entitySingleCollision(entity.area[i], projPos)
        if (collided){
            return collided;
        }
    }
    return null;
}

function entitySegmentCollision(entity, projPos){
    let entityPos = createPos(entity.pos.x + entity.offset.x, entity.pos.y + entity.offset.y);
    return projPos.x >= entityPos.x && projPos.x < entityPos.x + entity.dimensions.x &&
    projPos.y >= entityPos.y && projPos.y < entityPos.y + entity.dimensions.y ? entity : null;
}