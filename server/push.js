// Shoving things around: enemies and obstacles pushed a square at a time. Anything in the way (the edge
// of the room, a wall, another creature) stops the push, so a pushed thing never ends up inside one.

const { UP, DOWN, LEFT, RIGHT } = require('./constants.js');
const { lookUpObstacle, addObstacle, removeObstacle } = require('./obstacles.js');

module.exports = {
    directionOffset,
    awayFrom,
    pushEnemy,
    pushObstacle,
};

/** The step (dx, dy) one square in a direction. */
function directionOffset(direction){
    switch(direction){
        case UP: return {dx: 0, dy: -1};
        case DOWN: return {dx: 0, dy: 1};
        case LEFT: return {dx: -1, dy: 0};
        case RIGHT: return {dx: 1, dy: 0};
    }
    return null;
}

/** The step that takes `cell` straight away from `center`, along the axis it is furthest out on. */
function awayFrom(center, cell){
    const dx = cell.x - center.x;
    const dy = cell.y - center.y;
    if (dx === 0 && dy === 0) return null;
    if (Math.abs(dx) >= Math.abs(dy)) return {dx: Math.sign(dx), dy: 0};
    return {dx: 0, dy: Math.sign(dy)};
}

function everyoneInRoom(state){
    return [].concat(Object.values(state.players), state.allies, state.enemies, state.friends || []);
}

function inBounds(state, x, y){
    return x >= 0 && y >= 0 && x < state.gridsize && y < state.gridsize;
}

/** Moves an enemy up to `steps` squares by (dx, dy); returns how far it really went. */
function pushEnemy(state, enemy, dx, dy, steps){
    if (!enemy.pos || enemy.area || enemy.segments) return 0; // nothing to move, or too big to shove
    const others = everyoneInRoom(state).filter((guy) => guy !== enemy && guy.pos);
    let moved = 0;
    while (moved < steps){
        const x = enemy.pos.x + dx;
        const y = enemy.pos.y + dy;
        if (!inBounds(state, x, y)) break;
        const obstacle = lookUpObstacle({x: x, y: y}, state.obstacles);
        if (obstacle && obstacle.unpassable) break;
        if (others.some((guy) => guy.pos.x === x && guy.pos.y === y)) break;
        enemy.pos.x = x;
        enemy.pos.y = y;
        ++moved;
    }
    return moved;
}

/** Moves a whole obstacle up to `steps` squares by (dx, dy); returns how far it really went. */
function pushObstacle(state, obstacle, dx, dy, steps){
    const width = obstacle.dimensions.x;
    const height = obstacle.dimensions.y;
    const others = everyoneInRoom(state).filter((guy) => guy.pos);
    const ownCell = (x, y) => x >= obstacle.pos.x && x < obstacle.pos.x + width && y >= obstacle.pos.y && y < obstacle.pos.y + height;
    // can the obstacle's footprint sit at (left, top)? Its own current squares don't count as in the way.
    const fits = (left, top) => {
        for (let x = left; x < left + width; ++x){
            for (let y = top; y < top + height; ++y){
                if (!inBounds(state, x, y)) return false;
                if (!ownCell(x, y) && lookUpObstacle({x: x, y: y}, state.obstacles)) return false;
                if (others.some((guy) => guy.pos.x === x && guy.pos.y === y)) return false;
            }
        }
        return true;
    };
    let moved = 0;
    let left = obstacle.pos.x;
    let top = obstacle.pos.y;
    while (moved < steps && fits(left + dx, top + dy)){
        left += dx;
        top += dy;
        ++moved;
    }
    if (moved > 0){
        removeObstacle(state, obstacle);
        obstacle.pos = {x: left, y: top};
        addObstacle(state, obstacle);
    }
    return moved;
}
