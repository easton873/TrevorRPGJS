const express = require('express');
// const fs = require('fs');
// const options = {
//     key: fs.readFileSync('key.pem'),
//     cert: fs.readFileSync('cert.pem')
//   };
const app = express();

// add an s to http if you want https (on front and backend)
const server = require('http').Server(/*options, */app);
const io = require('socket.io')(server, {
        cors: {
            origin: '*',
        }
    });

var path = require('path');

const PORT = process.env.PORT || 8080;

app.use( express.static(path.resolve('./frontend')));

app.get('/', function(req, res) {
    res.sendFile(path.resolve('./frontend/index.html'));
});

server.listen(PORT, ()=>{
    console.log("Up and at 'em");
});

// const io = require('socket.io')({
//     cors: {
//         origin: '*',
//     }
// });

const {gameLoop, resetState} = require('./game.js');
const {getUpdatedPos, shootProjectile, changeMove, cycleMove, createPlayer} = require('./player.js');
const {FRAME_RATE, CLASSIC_CLASS, HEAL_CLASS} = require('./constants.js');
const {makeId, len} = require('./utils.js');
const {states} = require('./db.js');
const { removeAllEffects } = require('./effects.js');

const game = {states: states,
              clientRooms: {}};

function handleNewGame() {
    console.log("MEEEP!!!!!!!!!!!!!!!!");
    startGameInterval();
}

handleNewGame();

io.on('connection', client => {

    client.on('keydown', handleKeyDown);
    client.on('joinGame', handleJoinGame);
    client.on('disconnect', handlDisconnect);
    client.on('upgrade', handleUpgrade);
    client.on('death', playerDeath);

    function handleJoinGame(color, name, playerClass){
        // const rooms = io.sockets.adapter.rooms;
        // const room = rooms.get(roomName);

        // console.log("Joining room -> " + room);

        console.log("Client's id: " + client.id);

        game.clientRooms[client.id] = 0;

        client.join(0);
        createPlayer(game.states[0], client.id, color, name, playerClass);
        client.emit('init', gamePaint(game), client.id);
        ;
    }

    function handleKeyDown(keyCode){
        const roomName = game.clientRooms[client.id];

        if (!roomName && roomName != 0) {
            return;
        }

        try {
            keyCode = parseInt(keyCode);
        } catch(e) {
            console.log(e);
            return;
        }

        let currentPlayer = game.states[roomName].players[client.id];
        let currState = game.states[roomName];

        if (currentPlayer){
            if (keyCode == 32){ // spacebar
                shootProjectile(currState, client.id);
            }
            else if (keyCode >= 48 && keyCode <= 57){ // number keys
                client.emit('changeMove', changeMove(currState, client.id, keyCode - 48));
            }
            else if (keyCode == 81){ // 'q'
                client.emit('changeMove', cycleMove(currState, client.id));
            }
            else if (keyCode == 84){ // 't'
                if (currentPlayer.door != null && currentPlayer.door.unlocked){
                    let newRoomIndex = currentPlayer.door.destination;
                    let newRoom = game.states[newRoomIndex];
                    newRoom.players[client.id] = currentPlayer;
                    game.clientRooms[client.id] = newRoomIndex;
                    currentPlayer.door.spawnFunc(currentPlayer.pos, newRoom.gridsize);
                    delete currState.players[client.id];
                    // reset enemies when all players have left
                    if (len(currState.players) == 0){
                        resetState(currState);
                    }
                    currentPlayer.door = null;
                    client.emit('changeRoom', gamePaint(game));
                }
            }
            else if (keyCode == 72){ // 'h'
                if (currentPlayer.npc != null){
                    client.emit('npcTransaction', currentPlayer);
                }
            }
            else {
                const pos = getUpdatedPos(keyCode, currentPlayer, currState);
                currentPlayer.pos = pos;
            }
        }
    }

    function handlDisconnect(){
        const roomName = game.clientRooms[client.id];
        if (roomName || roomName == 0){
            let state = game.states[roomName];
            delete state.players[client.id];
            if (len(state.players) == 0){
                resetState(state);
            }
        }
    }

    function handleUpgrade(player){
        const roomName = game.clientRooms[client.id];
        let currPlayer = game.states[roomName].players[client.id];
        for (var key in player){
            currPlayer[key] = player[key];
        }
    }

    function playerDeath(destination){
        let currState = game.states[game.clientRooms[client.id]];
        let player = currState.players[client.id];
        player.hp = player.totalHp;
        player.mana = player.totalMana;
        // this if statement is here in case you respawn where you die, or if the 
        // signal is emitted more than once, which happens if you aren't looking
        // at your screen when you die.
        if (destination != game.clientRooms[client.id]){
            let nextState = game.states[destination];
            let gridsizeRatio = nextState.gridsize / currState.gridsize;
            player.pos.x = Math.floor(player.pos.x * gridsizeRatio);
            player.pos.y = Math.floor(player.pos.y * gridsizeRatio);
            removeAllEffects(player);
            player.gold = 0;
            game.clientRooms[client.id] = destination;
            delete currState.players[client.id];
            nextState.players[client.id] = player;
            resetState(currState);
            client.emit('changeRoom', gamePaint(game));
        }
    }
});

function startGameInterval(){
    const intervalId = setInterval(() => {
        gameLoop(game.states);
        emitGameState(0, game);
        //clearInterval(intervalId); end game line
    }, 1000 / FRAME_RATE);
}

function emitGameState(roomName, gameInstance) {
    io.sockets.in(roomName).
        emit('gameState', JSON.stringify(gamePaint(gameInstance)));
}

function emitGameOver(roomName, winner) {
    io.sockets.in(roomName).
        emit('gameOver', JSON.stringify({winner}))
}

//io.listen(3000);

// This should all be moved to another file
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
        if (proj.type == "lightning"){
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
            moves: currPlayer.moves,
            currentMove: currPlayer.currentMove,
            door: currPlayer.door,
            npc: currPlayer.npc,
            id: currPlayer.id,
            savings: currPlayer.savings,
            seesDead: currPlayer.seesDead,
            image: currPlayer.image,
        };
        paintablePlayers[key] = player;
    }
    return paintablePlayers;
}

function makePaintableStates(states){
    let paintedStates = [];
    for (let i = 0; i < states.length; ++i){
        let currState = states[i];
        if (Object.keys(currState.players).length > 0){
            paintedStates[i] = {
                players: makePaintablePlayers(currState.players),
                projectiles: makePaintableProjectiles(currState.projectiles),
                enemies: makePaintableGuys(currState.enemies),
                friends: currState.friends,
                allies: makePaintableGuys(currState.allies),
                obstacles: makePaintableObstacles(currState.obstacles),
                gridsize: currState.gridsize,
                backgroundImage: currState.backgroundImage,
                killCount: currState.killCount,
                music: currState.music,
            }
        }
    }
    return paintedStates;
}

function gamePaint(gameState){
    return {
        states: makePaintableStates(gameState.states),
        clientRooms: gameState.clientRooms
    }
}