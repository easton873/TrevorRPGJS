module.exports = {
    combineStructures,
    returnTargets,
    removeItem,
    len,
    getCenter,
    getDistance,
    createDimensions,
    spawnBottom,
    spawnTop,
    spawnLeft,
    spawnRight,
    makeId,
    getDirStr,
}

const {GOOD, BAD, EVERYONE, UP, DOWN, LEFT, RIGHT} = require("./constants");

function getDirStr(direction){
    switch(direction){
        case UP:
            return "up"
        case DOWN:
            return "down"
        case LEFT:
            return "left"
        case RIGHT:
            return "right"
    }
}

function len(object){
    let size = 0;
    for (var key in object){
        ++size;
    }
    return size;
}

function removeItem(item, collection){
    for (let i = 0; i < collection.length; ++i){
        if (collection[i] == item){
            collection.splice(i, 1);
            return;
        }
    }
}

function getCenter(gridsize){
    return Math.floor((gridsize - 1) / 2);
}

function getDistance(pos1, pos2){
    let xDist = Math.abs(pos1.x - pos2.x);
    let yDist = Math.abs(pos1.y - pos2.y);
    let dist = Math.sqrt(Math.pow(xDist, 2) + Math.pow(yDist, 2));
    return dist;
}

function addToArray(arr, coll){
    if (Array.isArray(coll)){
        coll.forEach(function(item){
            arr.push(item);
        });
    }
    else {
        for (var key in coll){
            arr.push(coll[key]);
        }
    }
}

function combineStructures(coll1, coll2){
    let final = [];
    addToArray(final, coll1);
    addToArray(final, coll2);
    return final;
}

function returnTargets(state, team){
    switch(team){
        case GOOD:
            return state.goodGuys;
        case BAD:
            return state.enemies;
        case EVERYONE:
            return state.all;
    }
}

function createDimensions(x, y){
    // make sure x and y are both bigger than 0
    // minus one so if you type in one for the length/width, it doesn't extend it at all
    return {
        x: x,
        y: y
    }
}

//door spawns

function spawnBottom(playerPos, gridsize){
    playerPos.y = gridsize - 1;
    playerPos.x = getCenter(gridsize);
}

function spawnTop(playerPos, gridsize){
    playerPos.y = 0;
    playerPos.x = getCenter(gridsize);
}

function spawnLeft(playerPos, gridsize){
    playerPos.x = 0;
    playerPos.y = getCenter(gridsize);
}

function spawnRight(playerPos, gridsize){
    playerPos.x = gridsize - 1;
    playerPos.y = getCenter(gridsize);
}

  
function makeId(length) {
    var result           = '';
    var characters       = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    var charactersLength = characters.length;
    for ( var i = 0; i < length; i++ ) {
    result += characters.charAt(Math.floor(Math.random() * charactersLength));
    }
    return result;
}