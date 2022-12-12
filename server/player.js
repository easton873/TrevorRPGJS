const {UP, LEFT, DOWN, RIGHT, MAGIC_BOLT_COST, BAD, CLASSIC_CLASS, HEAL_CLASS, SUMMON_CLASS, EFFECT_CLASS, NECRO_CLASS} = require('./constants.js');
const { len, getDirStr } = require("./utils");
const {doMove, createAll, createMagicBolt, createSlow, createHeal, createAfterImage, createFireball, createSummonSkeleton, createShadowball} = require('./moves.js');
const { move, left, up, right, down, createStateBounds, readyToMove } = require('./algorithm/move.js');
const { entitySingleCollision } = require('./entity.js');

module.exports = {
    createPlayer,
    shootProjectile,
    changeMove,
    getUpdatedPos,
    handlePlayers,
    cycleMove,
}

function newPlayer(state, id, color, name, hp, mana, manaRecharge, moves){
    return {
        name: name,
        level: 1,
        xp: 0,
        nextLevel: 10,
        skillPoints: 0,
        pos: {x: Math.floor(state.gridsize * .5), y: Math.floor(state.gridsize * .5), direction: DOWN},
        gold: 10000,
        totalHp: hp,
        hp: hp,
        totalMana: mana,
        mana: mana,
        manaRecharge: manaRecharge,
        speed: 0,
        counter: 0,
        color: color,
        moves: moves,
        currentMove: "magicbolt",
        effects: {},
        collisionFunc: entitySingleCollision,
        door: null,
        npc: null,
        id: id,
        savings: name == "rich_guy " ? 1000000 : 0,
        animation: {
            counter : 0,
            currAnimation : {
                name : "idle",
                numFrames : 6,
            }
        },
        image : color + "_hero_" + getDirStr(DOWN) + "_idle_0",
    };
}

function createClassicPlayer(state, id, color, name){
    return newPlayer(state, id, color, name, 10, 10, .1, {magicbolt: createMagicBolt(1, 20), fireball: createFireball(5, 10)});
}

function createHealerPlayer(state, id, color, name){
    return newPlayer(state, id, color, name, 7, 12, .2, {magicbolt: createMagicBolt(1, 20), heal: createHeal(-3, 15)})
}

function createSummonerPlayer(state, id, color, name){
    return newPlayer(state, id, color, name, 5, 20, .1, {magicbolt: createMagicBolt(1, 20), afterimage: createAfterImage(10)});
}

function createEffectPlayer(state, id, color, name){
    return newPlayer(state, id, color, name, 10, 10, .1, {magicbolt: createMagicBolt(1, 20), slow: createSlow(20, 30, 10)});
}

function createNecroPlayer(state, id, color, name){
    let player = newPlayer(state, id, color, name, 8, 15, .1, {shadowball: createShadowball(1, 5), "summon skeleton": createSummonSkeleton()});
    player.currentMove = "shadowball";
    player.seesDead = true;
    return player;
}

function createPlayer(state, id, color, name, playerClass){
    let newPlayer;
    switch(playerClass){
        case CLASSIC_CLASS:
            newPlayer = createClassicPlayer(state, id, color, name);
            break;
        case HEAL_CLASS:
            newPlayer = createHealerPlayer(state, id, color, name);
            break;
        case SUMMON_CLASS:
            newPlayer = createSummonerPlayer(state, id, color, name);
            break;
        case EFFECT_CLASS:
            newPlayer = createEffectPlayer(state, id, color, name);
            break;
        case NECRO_CLASS:
            newPlayer = createNecroPlayer(state, id, color, name);
            break;
    }
    state.players[id] = newPlayer;
}

function playerActionReady(player){
    if (player.counter >= player.speed){
        player.counter = 0;
        return true;
    }
    return false;
}

function shootProjectile(state, playerId){
    const currentPlayer = state.players[playerId];
    if (playerActionReady(currentPlayer)){
        let move = currentPlayer.moves[currentPlayer.currentMove]
        if (currentPlayer.mana >= move.cost){
            currentPlayer.mana -= move.cost;
            doMove(state, currentPlayer, BAD);
        }
    }
}

function cycleMove(state, id){
    let currentPlayer = state.players[id];
    let found = false;
    let firstMove = null;
    let newMove = null;
    for (var key in currentPlayer.moves){
        let move = currentPlayer.moves[key];
        if (!firstMove){
            firstMove = move.name;
        }
        if (found){
            newMove = move.name; 
            break;
        }
        if (move.name == currentPlayer.currentMove){
            found = true;
        }
    }
    if (newMove) {
        currentPlayer.currentMove = newMove;
    }
    else {
        currentPlayer.currentMove = firstMove;
    }
    return currentPlayer.currentMove;
}

function changeMove(state, id, key){
    let currentPlayer = state.players[id];
    let index;
    if (key > 0){
        index = key - 1;
    }
    else if (key == 0){
        index = 9;
    }
    if (index >= 0 && index < len(currentPlayer.moves)){
        currentPlayer.currentMove = Object.keys(currentPlayer.moves)[index];
    }
    return currentPlayer.currentMove;
}

function getUpdatedPos(keyCode, player, state){
    let pos = player.pos;
    if (playerActionReady(player)){
        let direction = null;
        switch(keyCode) {
            case 65:
            case 37: //left
                direction = left;
                break;
            case 87:
            case 38: //up
                direction = up;
                break;
            case 68:
            case 39: //right
                direction = right;
                break;
            case 83:
            case 40: //down
                direction = down;
                break;
            default:
                return pos;
        }
        bounds = createStateBounds(state.gridsize);
        move(pos, direction, bounds, state.obstacles);
    }
    return pos;
}

function regenMana(player){
    if (player.mana < player.totalMana){
        player.mana += player.manaRecharge;
        if (player.mana > player.totalMana){
            player.mana = player.totalMana;
        }
    }
}

function incActionCounter(player){
    if (player.counter < player.speed){
        player.counter++;
    }
}

function doPlayerAnmiation(player){
    // animation: {
    //     counter : 0,
    //     currAnimation : {
    //         name : "idle",
    //         numFrames : 3,
    //     }
    // }
    // color + "_hero_" + getDirStr(DOWN) + "_idle_0"
    animation = player.animation;
    animation.counter += 1;
    if (animation.currAnimation.numFrames == animation.counter){
        animation.counter = 0;
    }
    player.image = player.color + "_hero_" + getDirStr(player.pos.direction) + "_" + animation.currAnimation.name + "_" + Math.floor(animation.counter / 2);
}

function handlePlayers(state){
    for (var key in state.players){
        let currPlayer = state.players[key];
        regenMana(currPlayer);
        incActionCounter(currPlayer);
        doPlayerAnmiation(currPlayer);
    }
}