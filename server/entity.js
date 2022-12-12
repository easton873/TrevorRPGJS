const { posEqual } = require("./algorithm/move");

module.exports = {
    entitySingleCollision,
    entityAreaCollision,
    entitySegmentedCollision,
}

function entitySingleCollision(entity, projPos){
    return posEqual(projPos, entity.pos);
}

function entityAreaCollision(entity, projPos){
    let hit = false;
    entity.area.forEach(function(pos){
        if (posEqual(projPos, pos)){
            hit = true;
            return;
        }
    });
    return hit;
}

function entitySegmentedCollision(entity, projPos){
    let hit = false;
    entity.segments.forEach(function(segment){
        segment.area.forEach(function(pos){
            if (posEqual(projPos, pos)){
                hit = true;
                return;
            }
        });
        if (hit){ return; }
    });
    return hit;
}