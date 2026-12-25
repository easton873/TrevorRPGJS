// How the bank runner moves. He never fights. In order, he:
//   1. side steps a shot that is about to hit him,
//   2. hides while enemies are around: keeps away from them and out of their lines of fire, near his owner,
//   3. otherwise stays close to his owner like the rest of the party.
// (Sending him to the bank is party business: see allies.js.)

const { UP, DOWN, LEFT, RIGHT, GOOD, BAD, EVERYONE } = require('./constants.js');
const { checkMove, createStateBounds, seekTarget } = require('./algorithm/move.js');
const { lookUpObstacle, hasWallBetween } = require('./obstacles.js');
const { getDistance } = require('./utils');

module.exports = {
    runnerMove,
};

const LEASH = 2;        // how far from his owner he drifts when nothing is going on, like the rest of the party
const LOST = 5;         // further than this he heads back to them before he thinks about hiding
const DODGE_RANGE = 3;  // how close a shot gets before he gets out of its way
const FEAR_RANGE = 6;   // enemies this close make him hide
const SIGHT_RANGE = 12; // and so does one this far off that has a clear straight line to him

const STEPS = [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]];
const HEADING = {[UP]: [0, -1], [DOWN]: [0, 1], [LEFT]: [-1, 0], [RIGHT]: [1, 0]};

// Somewhere he can stand: not a wall, and not lava, a hole or water (a corpse is fine).
function canStand(state, pos){
    if (!checkMove(pos, createStateBounds(state), state.obstacles)) return false;
    const obstacle = lookUpObstacle(pos, state.obstacles);
    return !obstacle || obstacle.dead || !obstacle.actionFunc;
}

// Would this shot do him harm? (A heal or a boost from his own side is nothing to run from.)
function isHostile(proj){
    if (proj.targetTeam !== GOOD && proj.targetTeam !== EVERYONE) return false;
    return proj.shooter === BAD || proj.damage > 0;
}

// Is a shot on its way to `pos` and close? Only shots that fly straight: rings and auras have an area instead.
function isThreatened(state, pos){
    return state.projectiles.some(function(proj){
        if (!proj.pos || proj.area || !isHostile(proj)) return false;
        const heading = HEADING[proj.pos.direction];
        if (!heading) return false;
        const dx = pos.x - proj.pos.x;
        const dy = pos.y - proj.pos.y;
        const ahead = dx * heading[0] + dy * heading[1];
        const aside = dx * heading[1] - dy * heading[0];
        return aside === 0 && ahead >= 0 && ahead <= Math.min(DODGE_RANGE, proj.range);
    });
}

function inLineOfFire(state, enemy, pos){
    return (enemy.pos.x === pos.x || enemy.pos.y === pos.y) &&
        getDistance(enemy.pos, pos) <= SIGHT_RANGE && !hasWallBetween(state, enemy.pos, pos);
}

// How good a square is to hide on: far from the nearest enemy, out of straight lines, and near the owner.
function safety(state, pos, owner){
    let nearest = FEAR_RANGE;
    let lines = 0;
    state.enemies.forEach(function(enemy){
        if (!enemy.pos) return;
        nearest = Math.min(nearest, getDistance(enemy.pos, pos));
        if (inLineOfFire(state, enemy, pos)) lines += 1;
    });
    const fromOwner = getDistance(pos, owner.pos);
    return nearest - 3 * lines - 4 * Math.max(0, fromOwner - LEASH) - 0.1 * fromOwner;
}

// Of the squares a step away (or the one he is on), the safest; null if he can't use any of them.
function safest(state, ally, steps){
    let best = null;
    let bestScore = -Infinity;
    for (const [dx, dy] of steps){
        const pos = {x: ally.pos.x + dx, y: ally.pos.y + dy};
        if ((dx || dy) && !canStand(state, pos)) continue;
        if (isThreatened(state, pos)) continue;
        const score = safety(state, pos, ally.summoner);
        if (score > bestScore){
            best = pos;
            bestScore = score;
        }
    }
    return best;
}

function stepTo(ally, pos){
    if (pos.x > ally.pos.x) ally.pos.direction = RIGHT;
    else if (pos.x < ally.pos.x) ally.pos.direction = LEFT;
    else if (pos.y > ally.pos.y) ally.pos.direction = DOWN;
    else if (pos.y < ally.pos.y) ally.pos.direction = UP;
    ally.pos.x = pos.x;
    ally.pos.y = pos.y;
}

function follow(state, ally){
    const {x, y} = ally.pos;
    ally.target = ally.summoner;
    seekTarget(ally, state);
    if (!canStand(state, ally.pos) || isThreatened(state, ally.pos)){
        ally.pos.x = x;
        ally.pos.y = y;
    }
}

function runnerMove(state, ally){
    const owner = ally.summoner;
    if (isThreatened(state, ally.pos)){
        const away = safest(state, ally, STEPS.slice(1));
        if (away) stepTo(ally, away);
        return;
    }
    const fromOwner = getDistance(ally.pos, owner.pos);
    if (fromOwner > LOST){
        follow(state, ally);
        return;
    }
    const danger = state.enemies.some((enemy) => enemy.pos &&
        (getDistance(enemy.pos, ally.pos) <= FEAR_RANGE || inLineOfFire(state, enemy, ally.pos)));
    if (danger){
        const hideout = safest(state, ally, STEPS);
        if (hideout) stepTo(ally, hideout);
    }
    else if (fromOwner > LEASH){
        follow(state, ally);
    }
}
