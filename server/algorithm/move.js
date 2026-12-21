module.exports = {
    up,
    down,
    left,
    right,
    createPos,
    posEqual,
    randomDirection,
    inVicinity,
    findClosest,
    inFront,
    createStateBounds,
    onBoard,
    roomWidth,
    roomHeight,
    checkMove,
    checkBounds,
    oppositeDirection,
    readyToMove,
    move,
    burnOut,
    noMove,
    moveStraight,
    moveRandom,
    moveAura,
    moveThickAura,
    moveFrontWall,
    moveArea,
    moveAreaFromCenter,
    moveDirectionalWave,
    moveStreamWave,
    instantMove,
    chainMove,
    moveXTowardsTarget,
    moveYTowardsTarget,
    blockedByObstacles,
    seekerSeekTarget,
    seekTarget,
    lShapedSeek,
    chaseTarget,
    targetInLine,
}

const {UP, DOWN, LEFT, RIGHT, EVERYONE} = require("../constants");
const { lookUpObstacle } = require("../obstacles");
const { getSpeed } = require("../chain");
const { getDistance, obstacleContains } = require("../utils");
const { createPath } = require("./projectile");

// move helpers

function up(pos){
    pos.y -= 1;
    pos.direction = UP;
}

function down(pos){
    pos.y += 1;
    pos.direction = DOWN;
}

function left(pos){
    pos.x -= 1;
    pos.direction = LEFT;
}

function right(pos){
    pos.x += 1;
    pos.direction = RIGHT;
}

function copyPos(pos){
    return {x: pos.x,
            y: pos.y,
            direction: pos.direction};
}

function posEqual(pos1, pos2){
    return pos1.x == pos2.x && pos1.y == pos2.y;
}

function createPos(x, y, direction){
    if (!direction){
        direction = DOWN;
    }
    return {x: x, y: y, direction: direction};
}

function randomDirection(){
    return Math.floor(Math.random() * (LEFT + .99 - UP) + UP);
}

function inVicinity(starterPos, targetPos){
    let right = copyPos(starterPos);
    let left = copyPos(starterPos);
    let up = copyPos(starterPos);
    let down = copyPos(starterPos);
    right.x += 1;
    left.x -= 1;
    up.y -= 1;
    down.y += 1;
    return posEqual(starterPos, targetPos) || posEqual(right, targetPos) || 
    posEqual(left, targetPos) || posEqual(up, targetPos) || posEqual(down, targetPos);
}

function findClosest(start, collection, maxRange, exclude){
    let min = maxRange + 1;
    let target = null;
    if (Array.isArray(collection)){
        collection.forEach(function (item){ //exclude is an optional array of things to skip
            if (item == start || exclude && exclude.includes(item)){
                return;
            }
            let dist = getDistance(start.pos, item.pos);
            if (dist < min){
                target = item;
                min = dist;
            }
        });
    }
    else {
        for (var key in collection) {
            if (collection.hasOwnProperty(key)) {
                if (collection[key] == start){
                    return;
                }
                let dist = getDistance(start.pos, collection[key].pos);
                if (dist < min){
                    target = collection[key];
                    min = dist;
                }
            }
        }
    }
    return target;
}

function inFront(pos, direction){
    switch(pos.direction){
        case UP:
            return {
                x: pos.x,
                y: pos.y - 1,
                direction: direction
            }
        case DOWN:
            return {
                x: pos.x,
                y: pos.y + 1,
                direction: direction
            }
        case LEFT:
            return {
                x: pos.x - 1,
                y: pos.y,
                direction: direction
            }
        case RIGHT:
            return {
                x: pos.x + 1,
                y: pos.y,
                direction: direction
            }
    }
}

// `blocked` is optional: a function that says whether a position can't be stepped onto
// (see blockedByObstacles). Without it nothing stops the move, which is what projectiles want.
function moveXTowardsTarget(seeker, target, blocked){
    const toRight = seeker.x < target.x;
    seeker.direction = toRight ? RIGHT : LEFT;
    const x = toRight ? seeker.x + 1 : seeker.x - 1;
    if (blocked && blocked({x: x, y: seeker.y})){
        return;
    }
    seeker.x = x;
}

function moveYTowardsTarget(seeker, target, blocked){
    const toDown = seeker.y < target.y;
    seeker.direction = toDown ? DOWN : UP;
    const y = toDown ? seeker.y + 1 : seeker.y - 1;
    if (blocked && blocked({x: seeker.x, y: y})){
        return;
    }
    seeker.y = y;
}

// For units that walk toward a target: stepping into a wall (or off the board) just doesn't happen.
// A unit with `passesThroughWalls` set (a ghost) is only held in by the edge of the board.
function blockedByObstacles(state, walker){
    const bounds = createStateBounds(state);
    if (walker && walker.passesThroughWalls){
        return (pos) => !checkBounds(pos, bounds);
    }
    return (pos) => !checkMove(pos, bounds, state.obstacles);
}

function checkObstacles(pos, obstacles){
    let obstacle = lookUpObstacle(pos, obstacles);
    if (obstacle && obstacle.unpassable){
        return false;
    } 
    return true;
}

function checkBounds(pos, bounds){
    return pos.x >= bounds.x.lower && pos.x <= bounds.x.upper &&
    pos.y >= bounds.y.lower && pos.y <= bounds.y.upper;
}

function checkMove(pos, bounds, obstacles){
    return checkBounds(pos, bounds) && checkObstacles(pos, obstacles);
}

function createBound(lower, upper){
    return {
        upper: upper,
        lower: lower
    }
}

function createBounds(xLower, xUpper, yLower, yUpper){
    return {
        x: createBound(xLower, xUpper),
        y: createBound(yLower, yUpper)
    }
}

// Rooms are square (just a gridsize) unless they say otherwise (a width and a height, like a building's inside).
function roomWidth(room){
    return room.width || room.gridsize;
}

function roomHeight(room){
    return room.height || room.gridsize;
}

// The bounds of a room, or of a square board of that size.
function createStateBounds(room){
    if (typeof room === "number"){
        return createBounds(0, room - 1, 0, room - 1);
    }
    return createBounds(0, roomWidth(room) - 1, 0, roomHeight(room) - 1);
}

function onBoard(room, x, y){
    // written as "not off the board" so that a thing with no position yet (undefined) counts as on it, as before
    return !(x < 0 || y < 0 || x >= roomWidth(room) || y >= roomHeight(room));
}

function oppositeDirection(direction){
    switch(direction){
        case UP:
            return DOWN;
        case DOWN:
            return UP;
        case LEFT:
            return RIGHT;
        case RIGHT:
            return LEFT;
    }
}

function readyToMove(guy){
    if (guy.counter >= getSpeed(guy)){
        guy.counter = 0;
        return true;
    }
    else {
        guy.counter += 1;
        return false;
    }
}

function radiusToRow(radius){
    if (radius == 0){
        return 0;
    }
    else {
        return Math.floor(Math.sqrt(radius - 1)) * 2 + 1;
    }
}

// move functions

function move(pos, direction, bounds, obstacles){
    // direction is the function the moves the pos you hand it
    let x = pos.x;
    let y = pos.y;
    direction(pos);
    if (!checkMove(pos, bounds, obstacles)){
        pos.x = x;
        pos.y = y;
        return false;
    }
    return true;
}

function burnOut(obj){}

function noMove(proj){
    proj.range += 1;
}

function moveStraight(proj){
    let pos = proj.pos;
    switch (pos.direction){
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
}

function moveRandom(proj){
    let pos = proj.pos;
    let randNum = Math.floor(Math.random() * 4);
    if (Math.round(Math.random()) == 1){
        pos.x += 1;
    }
    else {
        pos.x -= 1;
    }
    if (Math.round(Math.random()) == 1){
        pos.y += 1;
    }
    else {
        pos.y -= 1;
    }
    if (randNum == 0){
        pos.x -= 1;
    }
    else if (randNum == 1){
        pos.y += 1;
    }
    else if (randNum == 2){
        pos.y -= 1;
    }
    else if (randNum == 3){
        pos.x += 1;
    }
}

function moveAura(proj){
    if (proj.area.length == 0){
        //Top left corner
        let startX = proj.pos.x - proj.radius;
        let startY = proj.pos.y - proj.radius;
        //top left to right
        for (let i = 0; i < proj.radius * 2; ++i){
            proj.area.push(createPos(startX, startY));
            startX += 1;
        }
        for (let i = 0; i < proj.radius * 2; ++i){
            proj.area.push(createPos(startX, startY));
            startY += 1;
        }
        for (let i = 0; i < proj.radius * 2; ++i){
            proj.area.push(createPos(startX, startY));
            startX -= 1;
        }
        for (let i = 0; i < proj.radius * 2; ++i){
            proj.area.push(createPos(startX, startY));
            startY -= 1;
        }
    }
}

// An aura ring that can be several squares thick: `thickness` rings, the first `radius` squares out
// and each next one a square further out.
function moveThickAura(proj){
    if (proj.area.length == 0){
        const inner = proj.radius;
        let rings = [];
        for (let radius = inner; radius < inner + (proj.thickness || 1); ++radius){
            proj.radius = radius;
            proj.area = [];
            moveAura(proj);
            rings = rings.concat(proj.area);
        }
        proj.radius = inner;
        proj.area = rings;
    }
}

// A wall of fire in the direction the caster faces: `thickness` rows, the first `radius` squares out
// and each next one a square further away from the caster, each row `width` squares across and
// centered on the line the caster is facing along.
function moveFrontWall(proj){
    if (proj.area.length == 0){
        const ahead = {[UP]: {x: 0, y: -1}, [DOWN]: {x: 0, y: 1}, [LEFT]: {x: -1, y: 0}, [RIGHT]: {x: 1, y: 0}}[proj.pos.direction];
        if (!ahead) return;
        const across = {x: -ahead.y, y: ahead.x};
        const half = Math.floor((proj.width || 1) / 2);
        for (let row = 0; row < (proj.thickness || 1); ++row){
            const distance = proj.radius + row;
            for (let side = -half; side <= half; ++side){
                proj.area.push(createPos(proj.pos.x + ahead.x * distance + across.x * side,
                    proj.pos.y + ahead.y * distance + across.y * side));
            }
        }
    }
}

function moveArea(proj){
    //clear array
    proj.area = [];
    //Top left corner
    let startX = proj.pos.x - proj.radius;
    let startY = proj.pos.y - proj.radius;
    //top left to right
    for (let i = 0; i < proj.radius * 2; ++i){
        proj.area.push(createPos(startX, startY));
        startX += 1;
    }
    for (let i = 0; i < proj.radius * 2; ++i){
        proj.area.push(createPos(startX, startY));
        startY += 1;
    }
    for (let i = 0; i < proj.radius * 2; ++i){
        proj.area.push(createPos(startX, startY));
        startX -= 1;
    }
    for (let i = 0; i < proj.radius * 2; ++i){
        proj.area.push(createPos(startX, startY));
        startY -= 1;
    }
    proj.radius += 1;
}

// A ring like moveArea's, but it starts as the single square at its center (radius 0) and grows from
// there. That first frame is handed back to `range` so it reaches just as far as moveArea's would.
function moveAreaFromCenter(proj){
    if (proj.radius == 0){
        proj.area = [createPos(proj.pos.x, proj.pos.y)];
        proj.radius = 1;
        proj.range += 1;
    }
    else {
        moveArea(proj);
    }
}

function moveDirectionalWave(proj){
    let newArea = [];
    let numNewBlocks = radiusToRow(proj.radius);
    let posFunc = null;
    let negFunc = null;
    switch(proj.pos.direction){
        case UP:
            posFunc = left;
            negFunc = right;
            for (let i = 0; i < numNewBlocks; ++i){
                newArea.push(createPos(proj.pos.x, proj.pos.y - proj.radius));
            }
            break;
        case DOWN:
            posFunc = left;
            negFunc = right;
            for (let i = 0; i < numNewBlocks; ++i){
                newArea.push(createPos(proj.pos.x, proj.pos.y + proj.radius));
            }
            break;
        case LEFT:
            posFunc = down;
            negFunc = up;
            for (let i = 0; i < numNewBlocks; ++i){
                newArea.push(createPos(proj.pos.x - proj.radius, proj.pos.y));
            }
            break;
        case RIGHT:
            posFunc = down;
            negFunc = up;
            for (let i = 0; i < numNewBlocks; ++i){
                newArea.push(createPos(proj.pos.x + proj.radius, proj.pos.y));
            }
            break;
    }
    let halfway = Math.floor(newArea.length / 2);
    for (let i = 0; i < newArea.length; ++i){
        if (i < halfway){
            for (let k = 0; k < halfway - i; ++k){
                posFunc(newArea[i]);
            }
        }
        else if (i > halfway){
            for (let k = 0; k < i - halfway; ++k)
            negFunc(newArea[i]);
        }
        proj.area.push(newArea[i]);
    }
    //increase radius
    proj.radius += 1;
}

// A single line of squares: one new square per step, straight ahead of the caster.
function moveStreamWave(proj){
    let pos = createPos(proj.pos.x, proj.pos.y);
    switch(proj.pos.direction){
        case UP: pos.y -= proj.radius; break;
        case DOWN: pos.y += proj.radius; break;
        case LEFT: pos.x -= proj.radius; break;
        case RIGHT: pos.x += proj.radius; break;
    }
    proj.area.push(pos);
    proj.radius += 1;
}

function instantMove(proj){
    if (proj.target == null){
        return;
    }
    if (proj.numUses > 0){
        proj.target.takeDamage(proj.target, proj.damage);
        proj.numUses -= 1;
        proj.range = 2;
    }
}

function chainMove(proj){
    proj.targetTeam = EVERYONE;
    if (proj.target == null || proj.target.length <= 0){
        proj.delete = true;
        return;
    }
    let target = proj.target[0];
    target.takeDamage(target, proj.damage);
    proj.area = createPath(proj.pos, target.pos);
    let last = proj.area[proj.area.length - 1];
    proj.pos.x = last.x;
    proj.pos.y = last.y;
    proj.target.splice(0, 1);
}

function seekerSeekTarget(seeker){
    if (seeker.target == null){
        seeker.range = 0;
        return;
    }
    seekTarget(seeker);
}

// `state` is optional; pass it so the seeker is stopped by obstacles.
function seekTarget(seeker, state){
    if (seeker.target == null){
        return;
    }
    const blocked = state ? blockedByObstacles(state, seeker) : undefined;
    let seekerPos = seeker.pos;
    let targetPos = seeker.target.pos;
    if (seekerPos.x != targetPos.x && seekerPos.y != targetPos.y){
        if (Math.random() < .5){
            moveXTowardsTarget(seekerPos, targetPos, blocked);
        }
        else {
            moveYTowardsTarget(seekerPos, targetPos, blocked);
        }
    }
    else if (seekerPos.x != targetPos.x){
        moveXTowardsTarget(seekerPos, targetPos, blocked);
    }
    else if (seekerPos.y != targetPos.y) {
        moveYTowardsTarget(seekerPos, targetPos, blocked);
    }
}

function lShapedSeek(seeker, state){
    if (seeker.target){
        const blocked = state ? blockedByObstacles(state, seeker) : undefined;
        let seekerPos = seeker.pos;
        let targetPos = seeker.target.pos;
        if (!inVicinity(seekerPos, targetPos)){
            let xDiff = Math.abs(seekerPos.x - targetPos.x);
            let yDiff = Math.abs(seekerPos.y - targetPos.y);
            if (xDiff == 0){
                moveYTowardsTarget(seekerPos, targetPos, blocked);
            }
            else if (yDiff == 0){
                moveXTowardsTarget(seekerPos, targetPos, blocked);
            }
            else{
                if (xDiff > yDiff){
                    moveYTowardsTarget(seekerPos, targetPos, blocked);
                }
                else {
                    moveXTowardsTarget(seekerPos, targetPos, blocked);
                }
            }
        }
    }
}

function chaseTarget(chaser, collectionOfTargets, range, state){
    chaser.target = findClosest(chaser, collectionOfTargets, range);
    if (chaser.target != null && !inVicinity(chaser.pos, chaser.target.pos)){
        seekTarget(chaser, state);
    }
}

function targetInLine(start, target){
    if (start.pos.x == target.pos.x){
        if (start.pos.y < target.pos.y){
            return DOWN;
        }
        else {
            return UP;
        }
    }
    else if (start.pos.y == target.pos.y){
        if (start.pos.x < target.pos.x){
            return RIGHT;
        }
        else {
            return LEFT;
        }
    }
    else {
        return null;
    }
}



