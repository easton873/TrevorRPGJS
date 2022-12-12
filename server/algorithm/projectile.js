module.exports = {
    findChainTargets,
    findTargetInLine,
    createPath,
}

const {UP, DOWN, LEFT, RIGHT} = require("../constants");
const { getDistance } = require("../utils");
const { moveYTowardsTarget, moveXTowardsTarget, posEqual, createPos, findClosest } = require("./move");

function chainFind(targets, start, everybody, range){
    let target = findClosest(start, everybody, range, targets);
    if (target){
        targets.push(target);
        chainFind(targets, start, everybody, Math.floor(range / 1.5));
    }
}

function findChainTargets(start, startCollection, everybody, maxRange){
    let targets = [];
    let initialTarget = findTargetInLine(start, startCollection, maxRange);
    if (initialTarget){
        targets.push(initialTarget);
        chainFind(targets, initialTarget, everybody, Math.floor(maxRange / 1.5));
        return targets;
    }
}


function findTargetInLine(start, collection, maxRange){
    let target = null;
    let min = maxRange;
    if (Array.isArray(collection)){
        switch(start.pos.direction){
            case LEFT:
                collection.forEach(function (item){
                    let tempMin = maxRange;
                    if (item.pos.y == start.pos.y && 
                        item.pos.x < start.pos.x && 
                        (tempMin = getDistance(start.pos, item.pos)) < min){
                        min = tempMin;
                        target = item;
                    }
                });
                break;
            case RIGHT:
                collection.forEach(function (item){
                    let tempMin = maxRange;
                    if (item.pos.y == start.pos.y && 
                        item.pos.x > start.pos.x && 
                        (tempMin = getDistance(start.pos, item.pos)) < min){
                        min = tempMin;
                        target = item;
                    }
                });
                break;
            case UP:
            collection.forEach(function (item){
                let tempMin = maxRange;
                if (item.pos.x == start.pos.x && 
                    item.pos.y < start.pos.y && 
                    (tempMin = getDistance(start.pos, item.pos)) < min){
                    min = tempMin;
                    target = item;
                }
            });
                break;
            case DOWN:
                collection.forEach(function (item){
                    let tempMin = maxRange;
                    if (item.pos.x == start.pos.x && 
                        item.pos.y > start.pos.y && 
                        (tempMin = getDistance(start.pos, item.pos)) < min){
                        min = tempMin;
                        target = item;
                    }
                });
                break;
        }        
    }
    else {
        switch(start.pos.direction){
            case LEFT:
                for (var key in collection) {
                    if (collection.hasOwnProperty(key)) {
                        let item = collection[key];
                        let tempMin = maxRange;
                        if (item.pos.y == start.pos.y && 
                            item.pos.x < start.pos.x && 
                            (tempMin = getDistance(start.pos, item.pos)) < min){
                            min = tempMin;
                            target = item;
                        }
                    }
                }
                break;
            case RIGHT:
                for (var key in collection) {
                    if (collection.hasOwnProperty(key)) {
                        let item = collection[key];
                        let tempMin = maxRange;
                        if (item.pos.y == start.pos.y && 
                            item.pos.x > start.pos.x && 
                            (tempMin = getDistance(start.pos, item.pos)) < min){
                            min = tempMin;
                            target = item;
                        }
                    }
                }
                break;
            case UP:
                for (var key in collection) {
                    if (collection.hasOwnProperty(key)) {
                        let item = collection[key];
                        let tempMin = maxRange;
                        if (item.pos.x == start.pos.x && 
                            item.pos.y < start.pos.y && 
                            (tempMin = getDistance(start.pos, item.pos)) < min){
                            min = tempMin;
                            target = item;
                        }
                    }
                }
                break;
            case DOWN:
                for (var key in collection) {
                    if (collection.hasOwnProperty(key)) {
                        let item = collection[key];
                        let tempMin = maxRange;
                        if (item.pos.x == start.pos.x && 
                            item.pos.y > start.pos.y && 
                            (tempMin = getDistance(start.pos, item.pos)) < min){
                            min = tempMin;
                            target = item;
                        }
                    }
                }
                break;
        }
    }
    return target;
}

function createPath(startPos, endPos){
    let path = [startPos];
    while (true){
        if (posEqual(startPos, endPos)){
            return path;
        }
        else {
            let newPos = createPos(startPos.x, startPos.y);
            if (newPos.x == endPos.x){
                moveYTowardsTarget(newPos, endPos);
            }
            else if (newPos.y == endPos.y){
                moveXTowardsTarget(newPos, endPos);
            }
            else {
                if (Math.random() < .5){
                    moveXTowardsTarget(newPos, endPos);
                }
                else {
                    moveYTowardsTarget(newPos, endPos);
                }
            }
            path.push(newPos);
            startPos = newPos;
        }
    }
}