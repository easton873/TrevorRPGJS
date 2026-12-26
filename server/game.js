
const { handleAllies, handleRunners } = require('./allies.js');
const {SAFE_PLACE, BATTLE_PLACE, BAD, } = require('./constants.js');
const {len, combineStructures} = require("./utils");
const {handleEnemies} = require('./enemy.js');
const {handleFriends} = require('./friends.js');
const {handlePlayers} = require('./player.js');
const { checkMove, checkBounds, createStateBounds, lookUpObstacle, onBoard, instantMove, chainMove } = require('./algorithm/move.js');
const { handleObstacles, expireObstacles } = require('./obstacles.js');
const { handleEffects, removeAllEffects } = require('./effects.js');
const { xpBusiness } = require('./moves.js');
const { runScenes, resetScenes } = require('./scenes.js');

module.exports = {
    gameLoop,
    resetState,
    resetRoomsOnSafeArrival,
}

// Gives a point of experience to whoever cast `proj`: usually the shooter, but an ally's shots level its summoner's spell.
function awardXp(proj){
    const earner = proj.xpOwner || proj.shooter;
    if (earner && earner != BAD && earner.moves && earner.moves[proj.xpName || proj.type]){
        xpBusiness(earner.moves[proj.xpName || proj.type]);
    }
}

// Runs `act`, which is `proj` doing its thing to `guy`. A heal (negative damage) only counts if health came back.
function awardIfHealed(proj, guy, act){
    const before = guy.hp;
    act();
    if (guy.hp > before){
        awardXp(proj);
    }
}

// Who `proj` is about to hit just by moving, if it is one of the kinds that do.
function hitByMoving(proj){
    if (proj.moveFunc === instantMove && proj.numUses > 0){
        return proj.target;
    }
    return proj.moveFunc === chainMove && proj.target ? proj.target[0] : null;
}

function moveProjectile(state, proj){
    // most move functions ignore the room; the magic orb needs it to fire bolts
    const move = () => proj.moveFunc(proj, state);
    // healbeam, lightning and chain lightning hit as they move, not on a collision
    const target = hitByMoving(proj);
    if (!target){
        move();
    }
    else if (proj.damage < 0){
        awardIfHealed(proj, target, move);
    }
    else {
        awardXp(proj);
        move();
    }
    proj.range -= 1;
}

function checkProjFinished(state, currProj){
    return !onBoard(state, currProj.x, currProj.y) ||
    currProj.range <= 0;
}

function moveCollectionOfProjectiles(state, collection){
    bounds = createStateBounds(state);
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
                const collide = () => proj.onCollision(proj, collidedGuy, state);
                if (proj.type === "regen"){
                    // it heals later, a little each tick: the effect calls this the first time it does (see effects.js)
                    proj.onHeal = () => awardXp(proj);
                    collide();
                }
                else if (proj.damage < 0){
                    awardIfHealed(proj, collidedGuy, collide);
                }
                else {
                    awardXp(proj);
                    collide();
                }
            }
        });
    });
}

function gameLoop(states) {
    if (!states){
        return;
    }
    states.forEach(function (state){
        if (len(state.players) > 0){
            if (runScenes(state)){
                return; // a cut scene is playing: everything in the room holds still
            }
            state.goodGuys = combineStructures(state.players, state.allies);
            checkProjectileCollisions(state);
            moveAllProjectiles(state);
            checkProjectileCollisions(state);
            handleFriends(state);
            handleAllies(state);
            handleRunners(state);
            handlePlayers(state);
            expireObstacles(state);
            if (state.type == BATTLE_PLACE){
                state.all = combineStructures(state.goodGuys, state.enemies);
                handleEnemies(state);
                handleObstacles(state);
                handleEffects(state);
            }
            if (state.onTick){
                state.onTick(state); // rooms that need special handling (see db.js) have one; most don't
            }
            if (state.type == SAFE_PLACE){
                // town cleanses you: effects only tick down in battle rooms, so one that came
                // along (slow, freeze...) would otherwise last until you went back out
                for (var key in state.players){
                    removeAllEffects(state.players[key]);
                }
            }
        }
    });
}

// Unconditionally reset a room's enemies, allies and obstacles. Anything still flying or lingering
// (auras, rings, shots) goes too: an empty room doesn't run, so it would otherwise wait there for
// the next visitor.
function resetState(state){
    state.projectiles.length = 0;
    state.enemies = state.enemiesFunc();
    state.allies = state.alliesFunc();
    state.obstacles = state.obstaclesFunc();
    resetScenes(state); // its cut scenes can be seen again
}

// Rooms stay as they are (dead enemies stay dead) until every player is back in a safe place. When a player
// arrives in `room` and no player is left in any battle room, every battle room is reset (and a generated
// map is laid out again).
function resetRoomsOnSafeArrival(states, room){
    if (room.type != SAFE_PLACE){
        return;
    }
    const rooms = Object.values(states).filter((state) => state.type != SAFE_PLACE);
    if (rooms.every((state) => len(state.players) == 0)){
        if (states.regenerate){
            states.regenerate(); // a generated map is dealt out again
        }
        rooms.forEach(resetState);
    }
}
