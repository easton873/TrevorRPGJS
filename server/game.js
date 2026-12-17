
const { handleAllies } = require('./allies.js');
const {BAD} = require('./constants.js');
const {len, combineStructures} = require("./utils");
const {handleFriends} = require('./friends.js');
const {handlePlayers} = require('./player.js');
const { checkMove, checkBounds, createStateBounds, lookUpObstacle } = require('./algorithm/move.js');
const { expireObstacles } = require('./obstacles.js');
const { xpBusiness } = require('./moves.js');

module.exports = {
    gameLoop,
    resetState,
    resetPlayerlessState,
}

function moveProjectile(state, proj){
    proj.moveFunc(proj, state); // most move functions ignore the room; the magic orb needs it to fire bolts
    proj.range -= 1;
}

function checkProjFinished(state, currProj){
    return currProj.x < 0 || currProj.y < 0 ||
    currProj.x >= state.gridsize ||
    currProj.y >= state.gridsize || 
    currProj.range <= 0;
}

function moveCollectionOfProjectiles(state, collection){
    bounds = createStateBounds(state.gridsize);
    for (let i = 0; i < collection.length; ++i){
        let currProj = collection[i]
        moveProjectile(state, currProj);
        // a projectile that passes through walls is only stopped by the edge of the room
        const canMove = currProj.passesThroughWalls
            ? checkBounds(currProj.pos, bounds)
            : checkMove(currProj.pos, bounds, state.obstacles);
        if (checkProjFinished(state, currProj) || !canMove){
            if (currProj.onFinish){
                currProj.onFinish(currProj, state); // e.g. a damage aura's proj blooms where it stopped
            }
            collection.splice(i, 1);
            --i;
        }
    }
}

function moveAllProjectiles(state){
    moveCollectionOfProjectiles(state, state.projectiles);
}

function checkProjectileCollisions(state){
    state.projectiles.forEach(function(proj){
        proj.getTargets(state, proj).forEach(function(guy){
            let collidedGuy = proj.checkCollision(proj, guy, state);
            if (collidedGuy){
                // whoever levels up: usually the shooter, but an ally's shots level its summoner's spell
                const earner = proj.xpOwner || proj.shooter;
                if (earner && earner != BAD && earner.moves && earner.moves[proj.xpName || proj.type]){
                    xpBusiness(earner.moves[proj.xpName || proj.type]);
                }
                proj.onCollision(proj, collidedGuy, state);
            }
        });
    });
}

// One frame of one room: the steps every room shares, then whatever is particular to this room
// (room.onTick, see room-behaviors.js). The shared steps come first and in this order on purpose.
function tickRoom(state){
    state.goodGuys = combineStructures(state.players, state.allies);
    checkProjectileCollisions(state);
    moveAllProjectiles(state);
    checkProjectileCollisions(state);
    handleFriends(state);
    handleAllies(state);
    handlePlayers(state);
    expireObstacles(state);
    if (state.onTick){
        state.onTick(state);
    }
}

// Ticks every room that has a player in it (an empty room is frozen until someone arrives).
function gameLoop(states) {
    if (!states){
        return;
    }
    states.forEach(function (state){
        if (len(state.players) > 0){
            tickRoom(state);
        }
    });
}

// Unconditionally reset a room's enemies, allies and obstacles. Anything still flying or lingering
// (auras, rings, shots) goes too: an empty room doesn't run, so it would otherwise wait there for
// the next visitor.
function resetState(state){
    state.resets = (state.resets || 0) + 1; // how many times the room has been refreshed (a duel can tell if its room was refreshed while it was away)
    state.projectiles.length = 0;
    state.enemies = state.enemiesFunc();
    state.allies = state.alliesFunc();
    state.obstacles = state.obstaclesFunc();
}

// Reset the room only if every player has left it.
function resetPlayerlessState(state){
    if (len(state.players) == 0){
        resetState(state);
    }
}
