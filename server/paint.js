// Turns live game state into the plain objects sent to clients.

const { NECRO_CLASS } = require('./constants.js');
const { findRoom } = require('./rooms.js');

module.exports = { gamePaint, paintableNpcPlayer };

// painting projectiles is different for area effect moves
function makePaintableObstacles(obstacles){
    let paintableObstacles = [];
    obstacles.content.forEach(function(obstacle){
        let paintableObstacle = {
            pos: obstacle.pos,
            dimensions: obstacle.dimensions,
            image: obstacle.image,
            animation: obstacle.animation,
            dead: obstacle.dead,
        }
        paintableObstacles.push(paintableObstacle);
    });
    return paintableObstacles;
}

function makePaintableProjectiles(projectiles){
    let paintableProjs = [];
    projectiles.forEach(function(proj){
        let paintableProj = {
            pos: proj.pos,
            type: proj.type,
            area: proj.area,
            shooter: proj.shooter ? proj.shooter.id : null,
        }
        if ((proj.type == "lightning" || proj.type == "healbeam") && proj.target && proj.target.pos){
            paintableProj.targetPos = proj.target.pos;
        }
        paintableProjs.push(paintableProj);
    });
    return paintableProjs;
}

function makePaintableGuys(enemies){
    let paintableEnemies = [];
    enemies.forEach(function(enemy){
        let paintableEnemy = {
            type: enemy.type,
            color: enemy.color,
            image: enemy.image,
            totalHp: enemy.totalHp,
            hp: enemy.hp,
            action: enemy.action ? true : false,
            duration: enemy.duration,
            totalDuration: enemy.totalDuration,
            segments: enemy.segments,
        }
        if (enemy.pos){
            paintableEnemy.pos = enemy.pos;
        }
        if (enemy.area){
            paintableEnemy.area = enemy.area;
        }
        paintableEnemies.push(paintableEnemy);
    });
    return paintableEnemies;
}


// ---- Keeping per-frame data small ----
// Static data (like what a teacher sells) is served once through static-data.js
// instead of being repeated in every frame.

function withoutMoves(thing){
    if (!thing) return thing;
    const copy = Object.assign({}, thing);
    delete copy.moves;
    return copy;
}

// The HUD only shows these, and only for your own player.
function makePaintableMoves(moves){
    const paintable = {};
    for (var key in moves){
        const move = moves[key];
        paintable[key] = {
            name: move.name,
            level: move.level,
            skillPoints: move.skillPoints,
            xp: move.xp,
            last: move.last,
            nextLevel: move.nextLevel,
        };
    }
    return paintable;
}

function makePaintableFriends(friends){
    return friends.map(withoutMoves);
}

// What the NPC screens (trainer, teacher, upgrader, banker, nurse) get when you talk to an NPC.
function paintableNpcPlayer(player){
    // effects point back at the player they are on (a cycle JSON can't hold), and chains are just
    // functions: neither is something the NPC screens use
    const paintable = Object.assign({}, player, { npc: withoutMoves(player.npc) });
    delete paintable.effects;
    delete paintable.chains;
    return paintable;
}

// Dead bodies are only visible to a player with a necromancer spell on their hot keys.
function seesDead(player){
    return (player.hotbar || []).some((name) => {
        const move = name && player.moves[name];
        return !!move && (move.classes || []).includes(NECRO_CLASS);
    });
}

// The names of the effects on someone, each once however many hits of it are active (the HUD list).
function effectNames(guy){
    const names = [];
    for (var key in guy.effects){
        if (!names.includes(guy.effects[key].name)){
            names.push(guy.effects[key].name);
        }
    }
    return names;
}

function makePaintablePlayers(players){
    let paintablePlayers = {};
    for (var key in players){
        let currPlayer = players[key];
        let player = {
            name: currPlayer.name,
            level: currPlayer.level,
            xp: currPlayer.xp,
            nextLevel: currPlayer.nextLevel,
            skillPoints: currPlayer.skillPoints,
            pos: currPlayer.pos,
            gold: currPlayer.gold,
            totalHp: currPlayer.totalHp,
            hp: currPlayer.hp,
            totalMana: currPlayer.totalMana,
            mana: currPlayer.mana,
            manaRecharge: currPlayer.manaRecharge,
            speed: currPlayer.speed,
            counter: currPlayer.counter,
            color: currPlayer.color,
            moves: makePaintableMoves(currPlayer.moves),
            hotbar: currPlayer.hotbar,
            currentMove: currPlayer.currentMove,
            door: currPlayer.door,
            npc: withoutMoves(currPlayer.npc),
            id: currPlayer.id,
            savings: currPlayer.savings,
            seesDead: seesDead(currPlayer),
            effects: effectNames(currPlayer),
            image: currPlayer.image,
        };
        paintablePlayers[key] = player;
    }
    return paintablePlayers;
}

function paintRoom(currState){
    return {
        players: makePaintablePlayers(currState.players),
        projectiles: makePaintableProjectiles(currState.projectiles),
        enemies: makePaintableGuys(currState.enemies),
        friends: makePaintableFriends(currState.friends),
        allies: makePaintableGuys(currState.allies),
        obstacles: makePaintableObstacles(currState.obstacles),
        gridsize: currState.gridsize,
        backgroundImage: currState.backgroundImage,
        killCount: currState.killCount,
        music: currState.music,
    };
}

// The rooms that have someone in them, by room key (an index for the world's rooms, a string for an
// instance), or just `onlyRoom`.
function makePaintableStates(gameState, onlyRoom){
    const rooms = {};
    if (onlyRoom !== undefined){
        const room = findRoom(gameState, onlyRoom);
        if (room) rooms[onlyRoom] = room;
    }
    else {
        gameState.states.forEach((room, i) => { rooms[i] = room; });
        Object.assign(rooms, gameState.instances);
    }
    const painted = {};
    for (const key in rooms){
        if (Object.keys(rooms[key].players).length > 0){
            painted[key] = paintRoom(rooms[key]);
        }
    }
    return painted;
}

// What one client is told: only the room they are in, and only which room that is.
// (Without a clientId, every occupied room and everyone's room, which is for tests and tools.)
function gamePaint(gameState, clientId){
    if (clientId === undefined){
        return {
            states: makePaintableStates(gameState),
            clientRooms: gameState.clientRooms
        }
    }
    const room = gameState.clientRooms[clientId];
    return {
        states: makePaintableStates(gameState, room),
        clientRooms: {[clientId]: room}
    }
}
