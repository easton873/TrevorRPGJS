'use strict';
// A small bottom-entry room to rotate: a chaser, a walker, a wall, an NPC and the entrance door.
const server = (file) => require('../../server/' + file);
const { DOWN } = server('constants.js');
const { createChaser, createLineWalker } = server('enemy.js');
const { createObstacles, createWall } = server('obstacles.js');
const { createDimensions } = server('utils.js');
const { createPos } = server('algorithm/move.js');
const { createEntranceDoor, createTrainer } = server('friends.js');

function createRoom(gridsize, enemies) {
    const room = {
        players: {},
        projectiles: [],
        gridsize,
        enemiesFunc: () => enemies || [createChaser(7, 2), createLineWalker(1, 1, DOWN)],
        alliesFunc: () => [],
        obstaclesFunc: () => createObstacles([createWall(createPos(2, 5), createDimensions(4, 1))]),
        friends: [createTrainer(1, 3), createEntranceDoor(gridsize)],
    };
    room.enemies = room.enemiesFunc();
    room.allies = room.alliesFunc();
    room.obstacles = room.obstaclesFunc();
    return room;
}

module.exports = { createRoom };
