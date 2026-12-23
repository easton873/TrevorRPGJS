
module.exports = {
    createWall,
    createLava,
    createRoad,
    createFloor,
    createHole,
    createCorpse,
    handleObstacles,
    createObstacles,
    lookUpObstacle,
    addObstacle,
    removeObstacle,
    createWallRing,
    createMoatRing,
    createWater,
    placeTemporaryWall,
    expireObstacles,
    isWalledIn,
    hasWallBetween,
}

const { createSlowEffect, giveEffect } = require('./effects.js');
const { onBoard } = require('./algorithm/move.js');

function hurt(guy){
    guy.takeDamage(guy, 1);
}

function kill(guy){
    guy.hp = 0;
}

function createWall(pos, dimensions, image = "stone"){
    return {
        pos: pos,
        dimensions: dimensions,
        unpassable: true,
        image: image,
    };
}

// A road you can walk on: it is only there to look at.
function createRoad(pos, dimensions){
    return {
        pos: pos,
        dimensions: dimensions,
        unpassable: false,
        image: "cobblestone",
    };
}

// A floor you can walk on, with whatever picture (res/bg/<image>.png): it is only there to look at.
function createFloor(pos, dimensions, image){
    return {
        pos: pos,
        dimensions: dimensions,
        unpassable: false,
        image: image,
    };
}

function createLava(pos, dimensions){
    return{
        pos: pos,
        dimensions: dimensions,
        actionFunc: hurt,
        unpassable: false,
        image: "fire",
    }
}

function createHole(pos, dimensions){
    return{
        pos: pos,
        dimensions: dimensions,
        actionFunc: kill,
        unpassable: false,
        image : "black",
    }
}

// Standing in water slows you: every tick spent in it gives a short slow, which wears off a moment
// after you step out (the same trick a fire aura uses to keep a fire ward on).
const WATER_SLOW_DURATION = 2;
const WATER_SLOW_MAGNITUDE = 3;

function slowDown(guy){
    giveEffect(guy, createSlowEffect(guy, WATER_SLOW_DURATION, WATER_SLOW_MAGNITUDE));
}

function createWater(pos, dimensions){
    return{
        pos: pos,
        dimensions: dimensions,
        actionFunc: slowDown,
        unpassable: false,
        image: "water",
    }
}

function createCorpse(pos, dimensions){
    return{
        pos: pos,
        dimensions: dimensions,
        actionFunc: function(guy){},
        unpassable: false,
        dead: true,
        image : "corpse",
    }
}

function lookUpObstacle(pos, obstacles){
    let lookup = obstacles.lookup;
    const x = pos.x;
    const y = pos.y;
    if (lookup[x] && lookup[x][y]){
        return lookup[x][y];
    }
    return null;
}

function addObstacleToHash(hash, obstacle){
    let data = {unpassable: obstacle.unpassable,
        actionFunc: obstacle.actionFunc,
        dead: obstacle.dead};
    const xLength = obstacle.dimensions.x;
    const yLength = obstacle.dimensions.y;
    const x = obstacle.pos.x;
    const y = obstacle.pos.y;
    for (let i = 0; i < xLength; ++i){
        if (!hash[x + i]){
            hash[x + i] = {};
        }
        for (let k = 0; k < yLength; ++k){
            hash[x + i][y + k] = data;
        }
    }
}

function obstacleHash(obstacles){
    let hash = {};
    obstacles.forEach(function(obstacle){
        addObstacleToHash(hash, obstacle)
    });
    return hash;
}

function createObstacles(obstacles){
    return {content: obstacles,
            lookup: obstacleHash(obstacles)};
}

function addObstacle(state, obstacle){
    state.obstacles.content.push(obstacle);
    addObstacleToHash(state.obstacles.lookup, obstacle);
}

function removeObstacle(state, obstacle){
    let obstacles = state.obstacles.content;
    let hash = state.obstacles.lookup;
    const xLength = obstacle.dimensions.x;
    const yLength = obstacle.dimensions.y;
    const x = obstacle.pos.x;
    const y = obstacle.pos.y;
    for (let i = 0; i < obstacles.length; ++i){
        if (obstacles[i] == obstacle){
            obstacles.splice(i, 1);
            break;
        }
    }
    for (let i = 0; i < xLength; ++i){
        for (let k = 0; k < yLength; ++k){
            delete hash[x + i][y + k];
        }
    }
}

function handleObstacles(state){
    state.all.forEach(function(guy){
        if (guy.pos){
            let obstacle = lookUpObstacle(guy.pos, state.obstacles);
            if (obstacle && obstacle.actionFunc){
                obstacle.actionFunc(guy);
            }
        }
    });
}
// Puts a one-square obstacle (made by `make`) at (x, y) that vanishes after `duration` ticks. Skipped
// (false is returned) if the square is off the board or already holds an obstacle. A solid obstacle is
// also skipped if somebody is standing on the square: it must never trap or bury anyone.
function placeTemporary(state, x, y, duration, make){
    if (!onBoard(state, x, y)) return false;
    if (lookUpObstacle({x: x, y: y}, state.obstacles)) return false;
    const obstacle = make({x: x, y: y}, {x: 1, y: 1});
    const here = (guy) => guy && guy.pos && guy.pos.x === x && guy.pos.y === y;
    if (obstacle.unpassable &&
        (Object.values(state.players).some(here) || state.allies.some(here) || state.enemies.some(here))) return false;
    obstacle.ticksLeft = duration;
    addObstacle(state, obstacle);
    return true;
}

function placeTemporaryWall(state, x, y, duration){
    return placeTemporary(state, x, y, duration, createWall);
}

// Raises a ring of walls `radius` squares out from `center` (2 by default), leaving the square inside
// it empty: a 3x3 clear space for radius 2, 5x5 for radius 3.
function createWallRing(state, center, duration, radius = 2){
    for (let dx = -radius; dx <= radius; ++dx){
        for (let dy = -radius; dy <= radius; ++dy){
            if (Math.max(Math.abs(dx), Math.abs(dy)) === radius){
                placeTemporaryWall(state, center.x + dx, center.y + dy, duration);
            }
        }
    }
}

// What a moat can be made of. Water only slows you, and a hole kills.
const MOAT_MATERIALS = {water: createWater, hole: createHole};

// A square ring of `material` (see above) `thickness` squares thick around `center`. Its first row of
// squares is `innerRadius` out, so everything closer than that (a 3x3 for radius 2, a 5x5 for radius 3)
// is left open. Water and holes can both be walked onto, so they go on occupied squares too.
function createMoatRing(state, center, duration, material, innerRadius, thickness){
    const make = MOAT_MATERIALS[material];
    const outer = innerRadius + thickness - 1;
    for (let dx = -outer; dx <= outer; ++dx){
        for (let dy = -outer; dy <= outer; ++dy){
            if (Math.max(Math.abs(dx), Math.abs(dy)) >= innerRadius){
                placeTemporary(state, center.x + dx, center.y + dy, duration, make);
            }
        }
    }
}

// Once per tick: temporary obstacles count down and are taken away when their time is up.
function expireObstacles(state){
    state.obstacles.content.filter((obstacle) => obstacle.ticksLeft !== undefined).forEach(function(obstacle){
        obstacle.ticksLeft -= 1;
        if (obstacle.ticksLeft <= 0){
            removeObstacle(state, obstacle);
        }
    });
}

// Is there an unpassable obstacle on a square strictly between `from` and `to`? Walks the straight line
// between the two squares (Bresenham), so it works for any two positions, not just ones in the same row
// or column. Walls that expire or get destroyed change the answer on their own.
function hasWallBetween(state, from, to){
    let x = from.x;
    let y = from.y;
    const dx = Math.abs(to.x - x);
    const dy = Math.abs(to.y - y);
    const stepX = x < to.x ? 1 : -1;
    const stepY = y < to.y ? 1 : -1;
    let error = dx - dy;
    while (x !== to.x || y !== to.y){
        const doubled = 2 * error;
        if (doubled > -dy){
            error -= dy;
            x += stepX;
        }
        if (doubled < dx){
            error += dx;
            y += stepY;
        }
        if (x === to.x && y === to.y){
            break;
        }
        const obstacle = lookUpObstacle({x: x, y: y}, state.obstacles);
        if (obstacle && obstacle.unpassable){
            return true;
        }
    }
    return false;
}

// Is somebody at `pos` shut in right now? Flood-fills over the free squares around them (4 ways, the
// board's edge and unpassable obstacles stop it): if it runs out of squares before it has found `limit`
// of them, there is no way out. Walls that expire or get destroyed change the answer on their own.
const WALLED_IN_LIMIT = 30;

function isWalledIn(state, pos, limit = WALLED_IN_LIMIT){
    const key = (x, y) => x + "," + y;
    const seen = new Set([key(pos.x, pos.y)]);
    const queue = [{x: pos.x, y: pos.y}];
    while (queue.length > 0){
        const spot = queue.shift();
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]){
            const x = spot.x + dx;
            const y = spot.y + dy;
            if (!onBoard(state, x, y) || seen.has(key(x, y))){
                continue;
            }
            const obstacle = lookUpObstacle({x: x, y: y}, state.obstacles);
            if (obstacle && obstacle.unpassable){
                continue;
            }
            seen.add(key(x, y));
            if (seen.size >= limit){
                return false;
            }
            queue.push({x: x, y: y});
        }
    }
    return true;
}
