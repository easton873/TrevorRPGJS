const { posEqual, createPos, move } = require("./algorithm/move");
const { xpBusiness } = require("./moves");
const { createChain } = require("./chain");

module.exports = {
    makeEntity,
    doDamage,
    doNoDamage,
    doPlayerDamage,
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

// `speed` is the base value; read it through getSpeed() (chain.js) so effects apply. Effects
// change a stat by adding a handler to one of the entity's chains (see chain.js), never the stat.
function makeEntity(pos, hp, mana, manaRecharge, moves, currentMove, speed, team, targetTeam, collisionFunc, takeDamageFunc, deathFunc, color, image, animation){
    const chains = {
        speed: createChain((entity) => entity.speed),
        takeDamage: createChain(takeDamageFunc),
        transparent: createChain((entity) => entity.transparent === true),
        regen: createChain(() => 0), // health back per tick
    };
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
        chains: chains,
        collisionFunc: collisionFunc,
        takeDamage: chains.takeDamage, // call it as usual: entity.takeDamage(entity, damage)
        deathFunc: deathFunc,
        color: color,
        image: image,
        animation: animation,
    }
}

function doDamage(entity, damage){
    entity.hp -= damage;
    // healing (negative damage) can't push health past the maximum
    if (damage < 0 && typeof entity.totalHp === "number" && entity.hp > entity.totalHp){
        entity.hp = entity.totalHp;
    }
}

function doNoDamage(entity, damage){
    return;
}

// Players take damage and healing (negative damage). Health can't go past the maximum, and is
// kept to one decimal because the HUD shows it. It may drop to 0 or below: the client notices and
// asks to respawn (see playerDeath in engine.js).
function doPlayerDamage(entity, damage){
    entity.hp = Math.round(Math.min(entity.hp - damage, entity.totalHp) * 10) / 10;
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