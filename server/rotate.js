// Every room is built to be entered from the bottom. To lay rooms out in any direction, rotate them:
// rotateRoom turns a room a quarter turn clockwise, as many times as asked, and orientRoom turns it
// until its entrance is on the side you want.
//
// A room is a square, so a rotation is exact: a square at (x, y), w wide and h tall, in a room that is
// `size` wide ends up at (size - y - h, x) and is h wide and w tall. Directions turn with it
// (UP -> RIGHT -> DOWN -> LEFT -> UP), so doors, walkers and bosses keep facing the right way.
//
// Rotate a room while it is being set up. Anything already in flight (projectiles, summons) is left alone.

const { UP, DOWN } = require('./constants.js');
const { createObstacles } = require('./obstacles.js');
const { rotateScenes } = require('./scenes.js');

module.exports = {
    rotateRoom,
    orientRoom,
    rotateDirection,
}

function rotateDirection(direction){
    return direction ? direction % 4 + 1 : direction;
}

function turnsFor(quarterTurns){
    return ((quarterTurns % 4) + 4) % 4;
}

// One clockwise quarter turn of a rectangle; `rect` is {x, y, w, h}.
function turnRect(rect, size){
    return {x: size - rect.y - rect.h, y: rect.x, w: rect.h, h: rect.w};
}

function turnPos(pos, size, extent){
    const turned = turnRect({x: pos.x, y: pos.y, w: extent, h: extent}, size);
    pos.x = turned.x;
    pos.y = turned.y;
    pos.direction = rotateDirection(pos.direction);
}

// A boss is made of segments hanging off its position at offsets, and the position is its main segment's.
function turnEnemy(enemy, size){
    if (!enemy.pos){
        return;
    }
    let extent = 1;
    if (enemy.segments){
        extent = enemy.segments.find((segment) => segment.main).dimensions.x;
        enemy.segments.forEach(function(segment){
            const offset = segment.offset;
            segment.offset = {x: 0 - offset.y, y: offset.x};
        });
    }
    if (enemy.facing){
        enemy.facing = rotateDirection(enemy.facing);
    }
    turnPos(enemy.pos, size, extent); // the segments share this pos, so they come along
}

function turnObstacle(obstacle, size){
    const turned = turnRect({x: obstacle.pos.x, y: obstacle.pos.y,
        w: obstacle.dimensions.x, h: obstacle.dimensions.y}, size);
    return Object.assign({}, obstacle, {
        pos: {x: turned.x, y: turned.y, direction: obstacle.pos.direction},
        dimensions: {x: turned.w, y: turned.h},
    });
}

function isDoor(friend){
    return friend.type == "door";
}

// A door is two squares wide along its wall.
function turnFriend(friend, size){
    if (!isDoor(friend)){
        const turned = turnRect({x: friend.pos.x, y: friend.pos.y, w: 1, h: 1}, size);
        friend.pos.x = turned.x;
        friend.pos.y = turned.y;
        return;
    }
    const alongX = friend.pos.direction == UP || friend.pos.direction == DOWN;
    const turned = turnRect({x: friend.pos.x, y: friend.pos.y, w: alongX ? 2 : 1, h: alongX ? 1 : 2}, size);
    friend.pos.x = turned.x;
    friend.pos.y = turned.y;
    friend.pos.direction = rotateDirection(friend.pos.direction);
}

function turnList(list, size, turns, turnOne){
    let turned = list;
    for (let i = 0; i < turns; ++i){
        turned = turned.map((item) => turnOne(item, size) || item);
    }
    return turned;
}

// Rotates the room (enemies, allies, obstacles and friends; a room's enemies, allies and obstacles
// are made by functions, which keep making them rotated) and returns it.
function rotateRoom(room, quarterTurns){
    const turns = turnsFor(quarterTurns);
    if (turns == 0){
        return room;
    }
    const size = room.gridsize;
    const enemiesFunc = room.enemiesFunc;
    const alliesFunc = room.alliesFunc;
    const obstaclesFunc = room.obstaclesFunc;
    const turnAll = (list) => {
        for (let i = 0; i < turns; ++i){
            list.forEach((item) => turnEnemy(item, size));
        }
        return list;
    };
    room.enemiesFunc = () => turnAll(enemiesFunc());
    room.alliesFunc = () => turnAll(alliesFunc());
    room.obstaclesFunc = () => {
        const obstacles = obstaclesFunc();
        return createObstacles(turnList(obstacles.content, size, turns, turnObstacle));
    };
    for (let i = 0; i < turns; ++i){
        room.friends.forEach((friend) => turnFriend(friend, size));
        rotateScenes(room, size);
    }
    room.enemies = room.enemiesFunc();
    room.allies = room.alliesFunc();
    room.obstacles = room.obstaclesFunc();
    room.projectiles.length = 0;
    return room;
}

// Rotates the room until its entrance door is on `side`. A room with no entrance (the town) is left as it is.
function orientRoom(room, side){
    const entrance = room.friends.find((friend) => friend.entrance);
    if (!entrance){
        return room;
    }
    return rotateRoom(room, side - entrance.pos.direction);
}
