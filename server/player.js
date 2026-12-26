const {UP, LEFT, DOWN, RIGHT, MAGIC_BOLT_COST, HOTBAR_SIZE, FRAME_RATE, BAD, CLASSIC_CLASS, HEAL_CLASS, SUMMON_CLASS, EFFECT_CLASS, NECRO_CLASS, DEFENSE_CLASS, GOOD, START_PARTY_CAP} = require('./constants.js');
const { getDirStr } = require("./utils");
const { getSpeed } = require("./chain");
const {doMove, createAll, createMagicBolt, createSlow, createHealthBoostBolt, createManaBoostBolt, createHeal, createAfterImage, createFireball, createSummonSkeleton, createShadowball, createPlaceWall, createRemoveWall, createTeleportRoom, createSetTier} = require('./moves.js');
const { move, left, up, right, down, createStateBounds, readyToMove, roomWidth, roomHeight } = require('./algorithm/move.js');
const { entitySingleCollision, makeEntity, doDamage, doNoDamage, doPlayerDamage } = require('./entity.js');
const { doPlayerAnmiation, getHeroImage, createPlayerIdleAnimation, createPlayerCastingAnimation } = require('./animation.js');

module.exports = {
    createPlayer,
    shootProjectile,
    changeMove,
    getUpdatedPos,
    handlePlayers,
    cycleMove,
}

function newPlayer(state, id, color, name, hp, mana, manaRecharge, moves){
    let player = makeEntity(
        Object.assign({x: Math.floor(roomWidth(state) * .5), y: Math.floor(roomHeight(state) * .5), direction: DOWN}, state.spawn),
        hp, mana, manaRecharge, moves, "magicbolt", 0, GOOD, BAD, entitySingleCollision, doPlayerDamage, null, color,
        null, createPlayerIdleAnimation()
    );
    player.image = getHeroImage(DOWN, player.animation);
    player.name = name;
    player.level = 1;
    player.xp = 0;
    player.nextLevel = 10;
    player.skillPoints = 0;
    player.trained = {health: 0, mana: 0, regen: 0, party: 0}; // points spent at the trainer, for a respec
    player.gold = 0;
    player.door = null;
    player.npc = null;
    player.scout = null; // the scout they are steering in place of themselves (see allies.js)
    player.party = []; // hired allies that are alive (see allies.js); they follow the player from room to room
    player.away = []; // the bank runner while he is on his way to the bank (see allies.js)
    player.partyCap = START_PARTY_CAP; // how many hires can be in their party; the trainer sells more
    player.roster = []; // the names of everyone in the party, the fallen too (the nurse brings them back)
    player.bench = []; // hired but not in the party, as {name, hp} (see allies.js)
    player.id = id;
    player.savings = name == "rich_guy " ? 1000000 : 0;
    // player.moves is every spell the player owns; the hotbar is the (at most 10)
    // spells equipped to hot keys 1-9 and 0, by name, with null for an empty slot.
    player.hotbar = [];
    for (let i = 0; i < HOTBAR_SIZE; ++i){
        player.hotbar.push(Object.keys(moves)[i] || null);
    }
    return player;
}

function createClassicPlayer(state, id, color, name){
    return newPlayer(state, id, color, name, 10, 10, .1, {magicbolt: createMagicBolt(1, 20), fireball: createFireball(2, 10)});
}

function createHealerPlayer(state, id, color, name){
    return newPlayer(state, id, color, name, 7, 12, .2, {magicbolt: createMagicBolt(1, 20), heal: createHeal(-3, 15)})
}

function createSummonerPlayer(state, id, color, name){
    return newPlayer(state, id, color, name, 5, 20, .1, {magicbolt: createMagicBolt(1, 20), afterimage: createAfterImage(20)});
}

function createEffectPlayer(state, id, color, name){
    return newPlayer(state, id, color, name, 10, 10, .1, {magicbolt: createMagicBolt(1, 20), slow: createSlow(20, 30, 10),
        healthboost: createHealthBoostBolt(5, 20, 100), manaboost: createManaBoostBolt(5, 20, 100)});
}

function createNecroPlayer(state, id, color, name){
    let player = newPlayer(state, id, color, name, 8, 15, .1, {shadowball: createShadowball(1, 5), "summon skeleton": createSummonSkeleton()});
    player.currentMove = "shadowball";
    return player;
}

function createDefensePlayer(state, id, color, name){
    return newPlayer(state, id, color, name, 18, 7, .1, {magicbolt: createMagicBolt(1, 20), "place wall": createPlaceWall(100),
        "remove wall": createRemoveWall(15)});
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
        case DEFENSE_CLASS:
            newPlayer = createDefensePlayer(state, id, color, name);
            break;
    }
    newPlayer.playerClass = playerClass;
    if (name == DEBUG_NAME){
        makeDebugPlayer(newPlayer);
    }
    state.players[id] = newPlayer;
}

// Joining with exactly this name makes a character for testing: lots of health and mana, fast
// mana regeneration, and every spell in the game (the first ten on the hot keys).
const DEBUG_NAME = "test";
const DEBUG_HP = 10000;
const DEBUG_MANA = 5000;
const DEBUG_MANA_PER_SECOND = 100;

function makeDebugPlayer(player){
    player.hp = player.totalHp = DEBUG_HP;
    player.mana = player.totalMana = DEBUG_MANA;
    player.manaRecharge = DEBUG_MANA_PER_SECOND / FRAME_RATE; // it is added once per frame
    const all = createAll();
    for (const name in all){
        if (!(name in player.moves)){
            player.moves[name] = all[name];
        }
    }
    // a debug-only spell, not in the catalog: pick a room to jump to. It goes on hot key 1, with armageddon on 2 and set tier on 3.
    player.moves["teleport room"] = createTeleportRoom();
    player.moves["set tier"] = createSetTier();
    player.hotbar = [];
    const first = ["teleport room", "armageddon", "set tier"];
    const names = first.concat(Object.keys(player.moves).filter((name) => !first.includes(name)));
    for (let i = 0; i < HOTBAR_SIZE; ++i){
        player.hotbar.push(names[i] || null);
    }
}

function playerActionReady(player){
    if (player.counter >= getSpeed(player)){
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
            currentPlayer.animation = createPlayerCastingAnimation();
        }
    }
}

// Next equipped spell after the current one, wrapping around.
function cycleMove(state, id){
    let currentPlayer = state.players[id];
    const equipped = currentPlayer.hotbar.filter((name) => name !== null);
    if (equipped.length == 0){
        return currentPlayer.currentMove;
    }
    const next = equipped.indexOf(currentPlayer.currentMove) + 1;
    currentPlayer.currentMove = equipped[next % equipped.length];
    return currentPlayer.currentMove;
}

function changeMove(state, id, key){
    let currentPlayer = state.players[id];
    // keys 1-9 are slots 0-8 and key 0 is slot 9
    const slot = key == 0 ? HOTBAR_SIZE - 1 : key - 1;
    const name = currentPlayer.hotbar[slot];
    if (name && currentPlayer.moves[name]){
        currentPlayer.currentMove = name;
    }
    return currentPlayer.currentMove;
}

// An arrow (or WASD) press: face that way and step that way. With `turnOnly` (Shift held) it just turns you in place.
function getUpdatedPos(keyCode, player, state, turnOnly){
    let pos = player.pos;
    let step = null;
    let facing = null;
    switch(keyCode) {
        case 65:
        case 37: //left
            step = left;
            facing = LEFT;
            break;
        case 87:
        case 38: //up
            step = up;
            facing = UP;
            break;
        case 68:
        case 39: //right
            step = right;
            facing = RIGHT;
            break;
        case 83:
        case 40: //down
            step = down;
            facing = DOWN;
            break;
        default:
            return pos;
    }
    if (turnOnly){
        // turning costs no action, so you can cast or step straight after it (but a frozen player can't turn)
        if (player.counter >= getSpeed(player)) pos.direction = facing;
    }
    else if (playerActionReady(player)){
        // you face the way you pushed even if something is in the way
        pos.direction = facing;
        move(pos, step, createStateBounds(state), state.obstacles);
    }
    return pos;
}

function regenMana(player){
    if (player.mana < player.totalMana){
        // rounded so repeated additions of 0.1 don't drift (0.30000000000000004)
        player.mana = Math.round((player.mana + player.manaRecharge) * 1000) / 1000;
        if (player.mana > player.totalMana){
            player.mana = player.totalMana;
        }
    }
}

function incActionCounter(player){
    if (player.counter < getSpeed(player)){
        player.counter++;
    }
}

function handlePlayers(state){
    for (var key in state.players){
        let currPlayer = state.players[key];
        regenMana(currPlayer);
        incActionCounter(currPlayer);
        doPlayerAnmiation(currPlayer);
    }
}