const BG_COLOR = "#231f20";
const SNAKE_COLOR = "#88ff88";
const BLACK_COLOR = "#000000";
const PLAYER_TWO_COLOR = "#FFFFFF";
const ORANGE_COLOR = "#e66916";
const RED_COLOR = "#FF0000";
const BLUE_COLOR = "#0000FF";
const YELLOW_COLOR = "#FFFF00";
const CYAN_COLOR = "#00FFFF";
const CHAOS_COLOR = "#BA5e5e";
const OFF_WHITE_COLOR = "#FFFFcc";
const WHITE_COLOR = "#FFFFFF";
const LIME_COLOR = "#70FF7A";
const LIGHT_GRAY_COLOR = "#CBC8C8";
const ICE_BLUE = "#94F3FF";
const PINK_COLOR = "#FFC0CB";
const FONT_COLOR = '#FFFFFF'
const ROOM = '55555';

const CURRENT_MOVE_TEXT = "Current Selected Move: ";

//import { UP, LEFT, DOWN, RIGHT } from '../server/constants.js';

const UP = 1;
const RIGHT = 2;
const DOWN = 3;
const LEFT = 4;
const BOARD_LIMIT = 600;
const RES_DIR = "./res/";
const MUSIC_DIR = RES_DIR + "music/";
const HERO_IMAGE_DIR = RES_DIR + "hero/";
const PROJ_IMAGE_DIR = RES_DIR + "proj/";
const NPC_IMAGE_DIR = RES_DIR + "npc/";
const BACKGROUND_DIR = RES_DIR + "bg/";
const ALLY_DIR = RES_DIR + "ally/";

const CLASSIC_CLASS = 0;
const HEAL_CLASS = 1;
const EFFECT_CLASS = 2;
const SUMMON_CLASS = 3;
const NECRO_CLASS = 4;

const allColors = ["red", "blue", "green", "yellow", "orange", "gray", "white", "black", "maroon"];

window.mobileCheck = function() {
    let check = false;
    (function(a){if(/(android|bb\d+|meego).+mobile|avantgo|bada\/|blackberry|blazer|compal|elaine|fennec|hiptop|iemobile|ip(hone|od)|iris|kindle|lge |maemo|midp|mmp|mobile.+firefox|netfront|opera m(ob|in)i|palm( os)?|phone|p(ixi|re)\/|plucker|pocket|psp|series(4|6)0|symbian|treo|up\.(browser|link)|vodafone|wap|windows ce|xda|xiino/i.test(a)||/1207|6310|6590|3gso|4thp|50[1-6]i|770s|802s|a wa|abac|ac(er|oo|s\-)|ai(ko|rn)|al(av|ca|co)|amoi|an(ex|ny|yw)|aptu|ar(ch|go)|as(te|us)|attw|au(di|\-m|r |s )|avan|be(ck|ll|nq)|bi(lb|rd)|bl(ac|az)|br(e|v)w|bumb|bw\-(n|u)|c55\/|capi|ccwa|cdm\-|cell|chtm|cldc|cmd\-|co(mp|nd)|craw|da(it|ll|ng)|dbte|dc\-s|devi|dica|dmob|do(c|p)o|ds(12|\-d)|el(49|ai)|em(l2|ul)|er(ic|k0)|esl8|ez([4-7]0|os|wa|ze)|fetc|fly(\-|_)|g1 u|g560|gene|gf\-5|g\-mo|go(\.w|od)|gr(ad|un)|haie|hcit|hd\-(m|p|t)|hei\-|hi(pt|ta)|hp( i|ip)|hs\-c|ht(c(\-| |_|a|g|p|s|t)|tp)|hu(aw|tc)|i\-(20|go|ma)|i230|iac( |\-|\/)|ibro|idea|ig01|ikom|im1k|inno|ipaq|iris|ja(t|v)a|jbro|jemu|jigs|kddi|keji|kgt( |\/)|klon|kpt |kwc\-|kyo(c|k)|le(no|xi)|lg( g|\/(k|l|u)|50|54|\-[a-w])|libw|lynx|m1\-w|m3ga|m50\/|ma(te|ui|xo)|mc(01|21|ca)|m\-cr|me(rc|ri)|mi(o8|oa|ts)|mmef|mo(01|02|bi|de|do|t(\-| |o|v)|zz)|mt(50|p1|v )|mwbp|mywa|n10[0-2]|n20[2-3]|n30(0|2)|n50(0|2|5)|n7(0(0|1)|10)|ne((c|m)\-|on|tf|wf|wg|wt)|nok(6|i)|nzph|o2im|op(ti|wv)|oran|owg1|p800|pan(a|d|t)|pdxg|pg(13|\-([1-8]|c))|phil|pire|pl(ay|uc)|pn\-2|po(ck|rt|se)|prox|psio|pt\-g|qa\-a|qc(07|12|21|32|60|\-[2-7]|i\-)|qtek|r380|r600|raks|rim9|ro(ve|zo)|s55\/|sa(ge|ma|mm|ms|ny|va)|sc(01|h\-|oo|p\-)|sdk\/|se(c(\-|0|1)|47|mc|nd|ri)|sgh\-|shar|sie(\-|m)|sk\-0|sl(45|id)|sm(al|ar|b3|it|t5)|so(ft|ny)|sp(01|h\-|v\-|v )|sy(01|mb)|t2(18|50)|t6(00|10|18)|ta(gt|lk)|tcl\-|tdg\-|tel(i|m)|tim\-|t\-mo|to(pl|sh)|ts(70|m\-|m3|m5)|tx\-9|up(\.b|g1|si)|utst|v400|v750|veri|vi(rg|te)|vk(40|5[0-3]|\-v)|vm40|voda|vulc|vx(52|53|60|61|70|80|81|83|85|98)|w3c(\-| )|webc|whit|wi(g |nc|nw)|wmlb|wonu|x700|yas\-|your|zeto|zte\-/i.test(a.substr(0,4))) check = true;})(navigator.userAgent||navigator.vendor||window.opera);
    return check;
};

const isMobile = window.mobileCheck();

//web socket business

let url = window.location.host;
url = url.slice(0, -5);
console.log("URL: " + url);

// for local testing, we need the top line,
// for deployment, the bottom line
// scratch that, I have no idea why we have this dumb line
//const socket = io('http://' + "url" + ':8080');
const socket = io();

socket.on('init', init);
socket.on('changeRoom', handleChangeRoom);
socket.on('gameState', handleGameState);
socket.on('gameOver', handleGameOver);
socket.on('changeMove', handleMoveChange);
socket.on('npcTransaction', handleNpcTransaction);

let inNpcScreen = false;
const fullscreenBtn = document.getElementById('fullscreenBtn');
const characterCreationScreen = document.getElementById('characterCreationScreen');
const gameScreen = document.getElementById('gameScreen');
const initialScreen = document.getElementById('initialScreen');
const teacherScreen = document.getElementById('teacherScreen');
const upgraderScreen = document.getElementById('upgraderScreen');
const bankerScreen = document.getElementById('bankerScreen');
const respawnScreen = document.getElementById('deathScreen');
const joinGameBtn = document.getElementById('joinGameButton');
const moveView = document.getElementById('moveView');

const userNameInputId = "userNameSelect";
const colorSelectId = "colorSelect";
const playerDisplayDiv = document.getElementById('playerDisplay');
const playerInfo = document.getElementById('playerInfo');
const levelBar = document.getElementById('levelBar');
const xpDisplay = document.getElementById('xpDisplay');
const healthBar = document.getElementById('healthBar');
const manaBar = document.getElementById('manaBar');

const healthtNum = document.getElementById('healthNum');
const manaNum = document.getElementById('manaNum');
const goldNum = document.getElementById('goldNum');
const currMessage = document.getElementById('currentText');

// phone controls
const phoneControlsDiv = document.getElementById('phoneControls');
const upBtn = document.getElementById('upBtn');
const leftBtn = document.getElementById('leftBtn');
const rightBtn = document.getElementById('rightBtn');
const downBtn = document.getElementById('downBtn');
const shootBtn = document.getElementById('shootingBtn');
const toggleMoveBtn = document.getElementById('toggleMoveBtn');
const interactBtn = document.getElementById('interactBtn');

upBtn.addEventListener('click', function(){movePlayer(38)});
leftBtn.addEventListener('click', function(){movePlayer(37)});
rightBtn.addEventListener('click', function(){movePlayer(39)});
downBtn.addEventListener('click', function(){movePlayer(40)});
shootBtn.addEventListener('click', function(){movePlayer(32)});
toggleMoveBtn.addEventListener('click', function(){movePlayer(81)});

function setupInteractBtn(message, keyCode, y){
    let gridsize = canvas.width / size;
    if (y <= gridsize / 2){
        interactBtn.classList.add("interact-bottom");
        interactBtn.classList.remove("interact-top");
    }
    else {
        interactBtn.classList.remove("interact-bottom");
        interactBtn.classList.add("interact-top");
    }
    interactBtn.style.display = "block";
    interactBtn.innerHTML = message;
    interactBtn.onclick = function(){movePlayer(keyCode)};
}

function resetInteractBtn(){
    interactBtn.style.display = "none";
    // interactBtn.innerHTML = "";
    // interactBtn.onclick = null;
}

// other event listeners
joinGameBtn.addEventListener('click', toCharacterCreationScreen);
fullscreenBtn.addEventListener('click', enterFullscreen);

document.onfullscreenchange = function(){
    fullscreenBtn.style.display = document.fullscreenElement ? "none" : "block";
}

function enterFullscreen(){
    if (isMobile){
        phoneControlsDiv.style.display = "block";
        playerDisplayDiv.classList.toggle("floating-right");
        playerDisplayDiv.classList.toggle("floating-right-phone");
    }
    // gameScreen.requestFullscreen();
    document.body.requestFullscreen();
    // add webkit fullscreen instead or in addition, also one for firefox would be good
    // too :)
}

function joinGame() {
    if(!isMobile){
        document.querySelectorAll(".d-flex").forEach(function(element){
            element.classList.add("h-100");
        });
    }
    if(window.innerHeight > window.innerWidth && isMobile){
        alert("Please use Landscape!");
        return;
    }
    let userColor = document.getElementById(colorSelectId).value;
    let userName = document.getElementById(userNameInputId).value;
    socket.emit('joinGame', userColor, userName, parseInt(document.querySelector('input[name="playerClass"]:checked').value));
}

function createRadioOption(name, label, value, checked){
    let id = "radio-option-" + label;
    let span = document.createElement("span");
    let option = document.createElement("input");
    let radioLabel = document.createElement("label");
    span.className = "class-background";
    // radio
    option.id = id;
    option.className = "class-radio";
    option.type = "radio";
    option.name = name;
    option.value = value;
    option.checked = checked;
    // label
    radioLabel.className = "class-label";
    radioLabel.innerHTML = label;
    radioLabel.htmlFor = id;
    span.appendChild(option);
    span.appendChild(radioLabel);
    return span;
}

function createPlayerNameInput(){
    let input = document.createElement("input");
    input.type = "text";
    input.id = userNameInputId
    input.placeholder = "Player Name";
    return input;
}

function createOption(value){
    let option = document.createElement("option");
    option.value = value;
    option.innerHTML = value;
    return option;
}

function createColorSelect(){
    let colorSelect = document.createElement("select");
    colorSelect.name = "Player Color";
    colorSelect.id = colorSelectId;
    allColors.forEach(function(color){
        colorSelect.appendChild(createOption(color));
    });
    return colorSelect;
}

function getPreviewImage(color){
    return HERO_IMAGE_DIR + color + '_hero' + '.png';
}

function createCharacterCreationScreen(){
    let colorSelect = createColorSelect();
    let imageView = createImage(getPreviewImage(colorSelect.value));
    imageView.height = 100;
    imageView.width = 100;
    imageView.id = "playerCreationImageView";
    colorSelect.onchange = function(){
        imageView.src = getPreviewImage(colorSelect.value);
    };
    let nameInput = createPlayerNameInput();
    let mainDiv = document.createElement("div");
    mainDiv.style = "background-color: gray;";
    mainDiv.className = "h-100 d-flex flex-column align-items-center justify-content-center";
    let submitBtn = document.createElement("button");
    submitBtn.onclick = joinGame;
    submitBtn.innerHTML = "Join Game";
    let gridDiv = document.createElement("div");
    gridDiv.className = "grid-container";
    gridDiv.appendChild(createRadioOption("playerClass", "Classic", CLASSIC_CLASS, true));
    gridDiv.appendChild(createRadioOption("playerClass", "Heal", HEAL_CLASS));
    gridDiv.appendChild(createRadioOption("playerClass", "Effect", EFFECT_CLASS));
    gridDiv.appendChild(createRadioOption("playerClass", "Summon", SUMMON_CLASS));
    gridDiv.appendChild(createRadioOption("playerClass", "Necromancer", NECRO_CLASS))
    mainDiv.appendChild(imageView);
    mainDiv.appendChild(nameInput);
    mainDiv.appendChild(colorSelect);
    mainDiv.appendChild(gridDiv);
    mainDiv.appendChild(submitBtn);
    characterCreationScreen.appendChild(mainDiv);
}

function toCharacterCreationScreen(){
    createCharacterCreationScreen();
    initialScreen.style.display = "none";
    characterCreationScreen.style.display = "block";
    enterFullscreen();
}

let canvas, ctx;
let size;
let currPlayer;
let gameActive = false;
let clientId;
let bgColor;
let images = {};
let currSong = createSong("titleSong.m4a");
//currSong.muted = "muted";
currSong.autoplay = true;
//currSong.play();

function loadAllImages(gameState){
    allColors.forEach(function(item){
        loadDirectionalImage(HERO_IMAGE_DIR, item + "_hero");
    });
    let index;
    for (let i = 0; i < gameState.friends.length; ++i){
        let type = gameState.friends[i].type;
        loadImage(NPC_IMAGE_DIR, type + "_0");
        loadImage(NPC_IMAGE_DIR, type + "_1");
        if (type == "teacher"){
            index = i;
        }
    }
    let teacher = gameState.friends[index];
    for (var key in teacher.moves){
        if (teacher.moves[key].type == "projectile"){
            loadDirectionalImage(PROJ_IMAGE_DIR, key);
        }
    }
}

function createImage(fileName){
    // <img id="magic" style="display:none;"
    //    src="./res/magic.png"></img>
    if (images[fileName]){
        return images[fileName];
    }
    else {
        let image = document.createElement("img");
        image.src = fileName;
        images[fileName] = image;
        return image;
    }
}

function loadImage(dir, fileName){
    fileName = dir + fileName + ".png";
    createImage(fileName);
}

function loadDirectionalImage(dir, fileName){
    fileName = dir + fileName;
    createImage(getDirectionInFileName({direction: UP}, fileName));
    createImage(getDirectionInFileName({direction: DOWN}, fileName));
    createImage(getDirectionInFileName({direction: LEFT}, fileName));
    createImage(getDirectionInFileName({direction: RIGHT}, fileName));
}

function createSong(fileName){
    let song = document.createElement("audio");
    song.src = MUSIC_DIR + fileName;
    song.type = "audio/mpeg";
    song.loop = true;
    //create a way to manage music volume
    //song.volume = currVolume;
    return song;
}

function playMusic(gameState){
    if (currSong && gameState.music && gameState.music == currSong.songName){
        return;
    }
    if (currSong){
        currSong.pause();
        currSong = null;
    }
    if (gameState.music){
        currSong = createSong(gameState.music);
        currSong.songName = gameState.music;
        currSong.load();
        currSong.play();
    }
}

function drawBoard(gameState){
    let gridsize = gameState.gridsize;
    let imageFile = gameState.backgroundImage ? gameState.backgroundImage + ".png" : "stone.png";
    image = createImage(BACKGROUND_DIR + imageFile);
    for (let i = 0; i < gridsize; ++i){
        for (let k = 0; k < gridsize; ++k){
            const x = k * size;
            const y = i * size;
            ctx.drawImage(image, x, y, size, size);
        }
    }
}

function init(game, id) {
    let gameState = game.states[game.clientRooms[id]];
    loadAllImages(gameState);
    playMusic(gameState);
    characterCreationScreen.style.display = "none";
    gameScreen.style.display = "block";
    canvas = document.getElementById('canvas');
    ctx = canvas.getContext('2d');

    window.scrollTo(0,0);

    let canvasDimension = document.body.clientHeight - document.body.clientHeight * .05;

    canvas.width = canvasDimension;
    canvas.height = canvasDimension;

    bgColor = gameState.color;
    ctx.fillStyle = bgColor;
    // ctx.fillRect(0, 0, canvas.width, canvas.height);
    drawBoard(gameState);
    document.addEventListener('keydown', keydown);
    gameActive = true;
    size = canvas.width / gameState.gridsize;
    
    clientId = id;
}

function handleChangeRoom(game){
    let gameState = game.states[game.clientRooms[clientId]];
    playMusic(gameState);
    // bgColor = gameState.color;
    // ctx.fillStyle = bgColor;
    // ctx.fillRect(0, 0, canvas.width, canvas.height);
    size = canvas.width / gameState.gridsize;
    drawBoard(gameState);
}

function keydown(e) {
    //console.log(e.keyCode);
    socket.emit('keydown', e.keyCode);
}

function movePlayer(keyCode){
    socket.emit('keydown', keyCode);
}

function createProgressBar(move){
    let div = document.createElement("div");
    let progressBar = document.createElement("progress");
    progressBar.value = move.xp - move.last;
    progressBar.max = move.nextLevel - move.last;
    let ratioLabel = document.createElement("label");
    ratioLabel.innerHTML = move.xp + "/" + move.nextLevel;
    div.appendChild(progressBar);
    div.appendChild(createSpace());
    div.appendChild(ratioLabel);
    div.appendChild(createBreak());
    return div;
}

function drawPlayerDisplay(player){
    playerInfo.innerHTML = player.name + " | Level " + player.level;
    levelBar.max = player.nextLevel;
    levelBar.value = player.xp;
    xpDisplay.innerHTML = player.xp;
    healthBar.value = (player.hp / player.totalHp) * 100;
    manaBar.value = (player.mana / player.totalMana) * 100;
    healthtNum.innerHTML = player.hp;
    manaNum.innerHTML = Math.floor(player.mana * 10) / 10;
    goldNum.innerHTML = player.gold;
}

function moveList(player){
    let i = 1;
    let moveDiv = document.createElement("div");
    for (var key in player.moves){
        let singleMoveDiv = document.createElement("div");
        let moveLabel = document.createElement("label");
        let text = "";
        let move = player.moves[key];
        if (move.name == player.currentMove){
            singleMoveDiv.className = "current-move";
            text += "<b>";
        }
        text += i + ": " + move.name;
        text += " | Level " + move.level;
        text += " | Skill Points: " + move.skillPoints;
        if (move.name == player.currentMove){
            text += "</b>";
        }
        moveLabel.innerHTML = text;
        singleMoveDiv.appendChild(moveLabel);
        singleMoveDiv.appendChild(createProgressBar(move));
        moveDiv.appendChild(singleMoveDiv);
        ++i;
    }
    return moveDiv;
}

function paintGame(state) {
    drawBoard(state);
    let currPlayer = state.players[clientId];
    drawPlayerDisplay(currPlayer);
    if (moveView.firstChild){
        moveView.removeChild(moveView.firstChild);
    }
    moveView.appendChild(moveList(currPlayer));
    state.obstacles.forEach(function(obstacle){drawObstacle(obstacle, currPlayer);});
    state.projectiles.forEach(paintProjectiles);
    state.friends.forEach(drawFriend);
    for (var key in state.players) {
        if (state.players.hasOwnProperty(key)) {
            if (key == clientId){
                if (state.players[key].hp <= 0){
                    socket.emit('death', 0);
                    switchToRespawnScreen(9);
                }
                paintMyPlayer(state, state.players[key]);
            }
            else {
                paintPlayer(state.players[key]);
            }
        }
    }
    state.enemies.forEach(drawEnemy);
    state.allies.forEach(drawAlly);
}

function writeText(text, x, y){
    ctx.fillStyle = WHITE_COLOR;
    ctx.fillText(text, x, y);
    currMessage.innerHTML = text;
}

function getDirectionInFileName(position, fileName){
    fileName += "_";
    switch(position.direction){
        case UP:
            fileName += "up"
            break;
        case DOWN:
            fileName += "down"
            break;
        case LEFT:
            fileName += "left"
            break;
        case RIGHT:
            fileName += "right"
            break;
    }
    fileName += ".png";
    return fileName;
}

function drawPlayer(player){
    const x = player.pos.x * size;
    const y = player.pos.y * size;
    ctx.drawImage(createImage(HERO_IMAGE_DIR + player.image + ".png"), x, y, size, size);
}

function paintMyPlayer(state, playerState){
    currMessage.innerHTML = "";
    const position = playerState.pos;
    const x = position.x * size;
    const y = position.y * size;
    drawPlayer(playerState);
    // ctx.fillStyle = playerState.color;
    // ctx.fillRect(x, y, size, size);
    // drawDirection(position, size);
    if (playerState.door != null){
        let message = "";
        if (playerState.door.unlocked){
            if (isMobile){
                message = "Tap to travel";
            }
            else {
                message = "Press 't' to travel";
            }
        }
        else {
            let killsStillNeeded = playerState.door.requiredKills - state.killCount;
            let enemyText = "enemies";
            if (killsStillNeeded == 1){
                enemyText = "enemy";
            }
            message = "Kill " + killsStillNeeded + " more " + enemyText;
        }
        if (isMobile){
            setupInteractBtn(message, 84, playerState.pos.y);
        }
        else {
            ctx.fillStyle = WHITE_COLOR;
            writeText(message, x, y);
        }
    }
    else if (playerState.npc != null){
        let npc = playerState.npc;
        let message = "to talk to the " + npc.type;
        if (npc.type == "nurse"){
            message = nurseText(playerState);
        }
        else {
            if (isMobile){
                message = "Tap " + message;
            }
            else {
                message = "Press 'h' " + message;
            }
        }
        if (isMobile){
            setupInteractBtn(message, 72, playerState.pos.y);
        }
        else {
            ctx.fillStyle = WHITE_COLOR;
            writeText(message, x, y);
        }
    }
    else{
        if (isMobile){
            resetInteractBtn();
        }
    }
}

function drawName(position, name){
    const x = position.x * size;
    const y = position.y * size;
    const nameY = y - size * .1;
    writeText(name, x, nameY);
}

function paintPlayer(playerState){
    const position = playerState.pos;
    const x = position.x * size;
    const y = position.y * size;
    drawPlayerHealthBar(playerState, x, y);
    drawName(position, playerState.name);
    drawPlayer(playerState);
    // ctx.fillStyle = playerState.color;
    // ctx.fillRect(x, y, size, size);
    // drawDirection(position, size);
}

function drawObstacle(obstacle, player){
    if (obstacle.dead && !player.seesDead){
        return;
    }
    const x = obstacle.pos.x * size;
    const y = obstacle.pos.y * size;
    const xLength = obstacle.dimensions.x;
    const yLength = obstacle.dimensions.y;
    // ctx.fillStyle = obstacle.color;
    // ctx.fillRect(x, y, xLength, yLength);
    let image = BACKGROUND_DIR;
    image += obstacle.animation ? obstacle.image + "_" + obstacle.animation : obstacle.image;
    image += ".png";
    for (let i = 0; i < yLength; ++i){
        for (let k = 0; k < xLength; ++k){
            ctx.drawImage(createImage(image), x + (k * size), y + (i * size), size, size);
        }
    }
}

// Draw Methods

function drawPlayerHealthBar(guy, x, currY){
    const y = currY - size * .4;
    drawHealthBar(guy, x, y);
}

function drawHealthBarTemplate(guy, x, y, width){
    if (guy.hp != guy.totalHp && guy.hp >= 0){
        const healthY = y - size * .2;
        const height = size * .2;
        ctx.fillStyle = RED_COLOR;
        ctx.fillRect(x, healthY, width, height);
        ctx.fillStyle = LIME_COLOR;
        ctx.fillRect(x, healthY, (guy.hp / guy.totalHp) * width, height);
    }
}

function drawHealthBar(guy, x, y){
    drawHealthBarTemplate(guy, x, y, size);
}

function drawDurationBar(guy, x, y,){
    if (guy.duration >= 0){
        const durationY = y - size * .4;
        const height = size * .2;
        ctx.fillStyle = RED_COLOR;
        ctx.fillRect(x, durationY, size, height);
        ctx.fillStyle = BLUE_COLOR;
        ctx.fillRect(x, durationY, (guy.duration / guy.totalDuration) * size, height);
    }
}

function drawMagicbolt(proj, color){
    let pos = proj.pos;
    let x = pos.x * size;
    let y = pos.y * size;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, size, size);
}

function drawFireball(proj){
    let pos = proj.pos;
    let x = pos.x * size;
    let y = pos.y * size
    ctx.fillStyle = RED_COLOR;
    ctx.fillRect(x, y, size, size);
    let smallerArea = size * .6;
    let smallerOffset = 4;
    ctx.fillStyle = YELLOW_COLOR;
    ctx.fillRect(x + smallerOffset, y + smallerOffset, smallerArea, smallerArea);
}

function drawChaosbolt(proj){
    let pos = proj.pos;
    let x = pos.x * size;
    let y = pos.y * size
    ctx.fillStyle = CHAOS_COLOR;
    ctx.fillRect(x, y, size, size);
}

function drawLightning(proj, color){
    let pos = proj.pos;
    let xLength;
    let yLength;
    let x = pos.x * size;
    let y = pos.y * size;
    switch(pos.direction){
        case LEFT:
            yLength = size;
            xLength = size * -1 * (pos.x - proj.targetPos.x);
            break;
        case RIGHT:
            yLength = size;
            xLength = size * -1 *(pos.x - proj.targetPos.x);
            x += size;
            break;
        case UP:
            xLength = size;
            yLength = size * -1 *(pos.y - proj.targetPos.y);
            break;
        case DOWN:
            xLength = size;
            yLength = size * -1 *(pos.y - proj.targetPos.y);
            y += size;
            break;
    }
    ctx.fillStyle = color;
    ctx.fillRect(x, y, xLength, yLength);
}

function drawAreaPiece(image, proj, color){
    let x = proj.x * size;
    let y = proj.y * size;
    try {
        ctx.drawImage(createImage(PROJ_IMAGE_DIR + image + ".png"), x, y, size, size);
    } catch(error){
        ctx.fillStyle = color;
        ctx.fillRect(x, y, size, size);
    }
}

function drawArea(proj){
    let color;
    switch(proj.type){
        case "explosion":
        case "firewall":
        case "firewave":
        case "armageddon":
            color = RED_COLOR;
            break;
        case "shockwave":
            color = CYAN_COLOR;
            break;
        case "healwave":
        case "healaura":
        case "skeleton wave":
            color = WHITE_COLOR;
            break;
        case "chainlightning":
            color = OFF_WHITE_COLOR;
            break;
    }
    proj.area.forEach(function(item){
        drawAreaPiece(proj.type, item, color);
    });
}

function drawProjectile(proj){
    try{
        let x = proj.pos.x * size;
        let y = proj.pos.y * size;
        let fileName = proj.pos.direction ? getDirectionInFileName(proj.pos, PROJ_IMAGE_DIR + proj.type) : PROJ_IMAGE_DIR + proj.type + ".png";
        ctx.drawImage(createImage(fileName), x, y, size, size);
    } catch(error){
        switch(proj.type){
            case "magicbolt":
                drawMagicbolt(proj, CYAN_COLOR);
                break;
            case "fireball":
                drawFireball(proj);
                break;
            case "chaosbolt":
                drawChaosbolt(proj);
                break;
            case "heal":
                drawMagicbolt(proj, WHITE_COLOR);
                break;
            case "seeker":
                drawMagicbolt(proj, CYAN_COLOR);
                break;
            case "slow":
                drawMagicbolt(proj, LIGHT_GRAY_COLOR);
                break;
            case "freeze":
                drawMagicbolt(proj, ICE_BLUE);
                break;
            case "regen":
                drawMagicbolt(proj, PINK_COLOR);
                break;
            default:
                drawMagicbolt(proj, CYAN_COLOR);
                break;
        }
    }
    let pos = proj.pos;
    let x = pos.x * size;
    let y = pos.y * size;
    ctx.lineWidth = 2;
    if (proj.shooter == clientId){
        return;
    }
    else{
        if (proj.shooter == -1){
            ctx.strokeStyle = "#FF0000";
        }
        else{
            ctx.strokeStyle = "#00FF00";
        }
        ctx.strokeRect(x, y, size, size);
    }
}

function paintProjectiles(proj){
    switch(proj.type){
        case "explosion":
        case "shockwave":
        case "healwave":
        case "firewave":
        case "healaura":
        case "chainlightning":
        case "armageddon":
        case "firewall":
        case "skeleton wave":
            drawArea(proj);
            break;
        case "healbeam":
            drawLightning(proj, WHITE_COLOR);
            break;
        case "lightning":
            drawLightning(proj, OFF_WHITE_COLOR);
            break;
        default:
            drawProjectile(proj);
            break;
    }
}

function drawDirection(pos, size){
    ctx.fillStyle = bgColor;
    const width = size / 4;
    const halfSize = size / 2;
    const x = pos.x * size;
    const y = pos.y * size;
    switch(pos.direction){
        case UP:
            ctx.fillRect(x + halfSize - width / 2, y, width, halfSize);
            break;
        case DOWN:
            ctx.fillRect(x + halfSize - width / 2, y + halfSize, width, halfSize);
            break;
        case LEFT:
            ctx.fillRect(x, y + halfSize - width / 2, halfSize, width);
            break;
        case RIGHT:
            ctx.fillRect(x + halfSize, y + halfSize - width / 2, halfSize, width);
            break;
    }
}

//draw enemies

function drawEnemy(enemy){
    if (enemy.segments){
        enemy.segments.forEach(function(segment){
            ctx.fillStyle = enemy.color;
            ctx.fillRect(enemy.pos.x * size + segment.offset.x * size, 
                enemy.pos.y * size + segment.offset.y * size, 
                segment.dimensions.x * size, segment.dimensions.y * size);
            drawHealthBarTemplate(segment, enemy.pos.x * size + segment.offset.x * size,
                 enemy.pos.y * size + segment.offset.y * size, size * 2);
        });
    }
    else if (enemy.pos){
        const position = enemy.pos;
        ctx.fillStyle = enemy.color;
        const x = position.x * size;
        const y = position.y * size;
        if (!enemy.action){
            ctx.beginPath();
            ctx.moveTo(x, y + size);
            ctx.lineTo(Math.floor(x + size / 2), y);
            ctx.lineTo(x + size, y + size);
            ctx.closePath();
            ctx.fill();
        }
        else {
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + size, y);
            ctx.lineTo(Math.floor(x + size / 2), y + size);
            ctx.closePath();
            ctx.fill();
        }
        //ctx.fillRect(x, y, size, size);
        drawHealthBar(enemy, x, y);
    }
    else if (enemy.area){
        let lowestX = 999;
        let lowestY = 999;
        enemy.area.forEach(function(pos){
            let x = pos.x * size;
            let y = pos.y * size;
            lowestX = x < lowestX ? x : lowestX;
            lowestY = y < lowestY ? y : lowestY;
            ctx.fillStyle = enemy.color;
            ctx.fillRect(x, y, size, size);
        });
        drawHealthBar(enemy, lowestX, lowestY);
    }
}

//draw allies
function drawAlly(ally){
    const position = ally.pos;
    // ctx.fillStyle = ally.color;
    const x = position.x * size;
    const y = position.y * size;
    let fileName;
    if (ally.type == "afterimage"){
        fileName = getDirectionInFileName(position, HERO_IMAGE_DIR + ally.image);
    }
    else {
        fileName = getDirectionInFileName(position, ALLY_DIR + ally.image);
    }
    ctx.drawImage(createImage(fileName), x, y, size, size);
    // ctx.beginPath();
    // ctx.moveTo(x, Math.floor(y + size / 2));
    // ctx.lineTo(Math.floor(x + size * .25), y);
    // ctx.lineTo(Math.floor(x + size * .75), y);
    // ctx.lineTo(x + size, Math.floor(y + size / 2));
    // ctx.lineTo(Math.floor(x + size * .75), y + size);
    // ctx.lineTo(Math.floor(x + size * .25), y + size);
    // ctx.closePath();
    // ctx.fill();
    drawHealthBar(ally, x, y);
    drawDurationBar(ally, x, y);
}

//draw friends

function drawDoor(door){
    const position = door.pos;
    ctx.fillStyle = door.color;
    const x = position.x * size;
    const y = position.y * size;
    switch(position.direction){
        case UP:
        case DOWN:
            ctx.drawImage(createImage(BACKGROUND_DIR + "door_up.png"), x, y, size * 2, size);
            // ctx.fillRect(x, y, size * 2, size / 2);
            break;
        case LEFT:
            ctx.drawImage(createImage(BACKGROUND_DIR + "door_left.png"), x, y, size, size * 2);
            // ctx.fillRect(x, y, size / 2, size * 2);
            break; 
        case RIGHT:
            ctx.drawImage(createImage(BACKGROUND_DIR + "door_right.png"), x, y, size, size * 2);
            // ctx.fillRect(x + size / 2, y, size / 2, size * 2);
            break; 
    }
    
}

function drawNPC(npc){
    const position = npc.pos;
    ctx.fillStyle = npc.color;
    const x = position.x * size;
    const y = position.y * size;
    let filePath = NPC_IMAGE_DIR + npc.type + "_" + npc.animation + ".png";
    let image = createImage(filePath);
    try {
        ctx.drawImage(image, x, y, size, size);
    } catch(error){
    }
    //ctx.fillRect(x, y, size, size);
}

function drawFriend(friend){
    switch(friend.type){
        case "door":
            drawDoor(friend);
            break;
        default:
            drawNPC(friend);
            break;
    }
}

function handleGameState(game){
    if (!gameActive){
        return;
    }
    game = JSON.parse(game);
    let gameState = game.states[game.clientRooms[clientId]];
    requestAnimationFrame(() => paintGame(gameState));
}

function handleGameOver(data){
    if (!gameActive) {
        return;
      }
      data = JSON.parse(data);
    
      gameActive = false;

}

function handleMoveChange(move){
    
}

const countDown = document.getElementById('timerDisplay');
const respawnBtn = document.getElementById('respawnBtn');

respawnBtn.onclick = respawn;

function respawn(){
    respawnBtn.style.display = "none";
    respawnScreen.style.display = "none";
    gameScreen.style.display = "block";
}

function switchToRespawnScreen(waitTime){
    gameScreen.style.display = "none";
    respawnScreen.style.display = "block";
    countDown.innerHTML = waitTime;
    let timer = waitTime;
    const interval = setInterval(() => {
        if (timer > 1){
            timer -= 1;
            countDown.innerHTML = timer;
        }
        else {
            respawnBtn.style.display = "block";
            countDown.innerHTML = "";
            clearInterval(interval);
        }
    }, 1000);
}

// NPC Transactions

function handleNpcTransaction(player){
    currPlayer = player;
    if (inNpcScreen == true){
        return;
    }
    switch(player.npc.type){
        case "trainer":
            toTrainerScreen();
            break;
        case "teacher":
            toTeacherScreen();
            break;
        case "nurse":
            nurseHeal();
            break;
        case "upgrader":
            toUpgraderScreen();
            break;
        case "banker":
            toBankerScreen();
            break;
    }
}

function finishNPCTransaction(){
    socket.emit('upgrade', currPlayer);
    currPlayer = null;
}

function backToGame(currScreen){
    inNpcScreen = false;
    currScreen.style.display = "none";
    gameScreen.style.display = "block";
    finishNPCTransaction();
}

// Components

function creatPageBreak(){
    return document.createElement("br");
}

// Trainer

const trainerScreen = document.getElementById('trainerScreen');

const trainerDoneBtn = document.getElementById('trainerDoneBtn');
const increaseHealthBtn = document.getElementById('trainerHealthUpgradeBtn');
const increaseManaBtn = document.getElementById('trainerManaUpgradeBtn');
const increaseRegenBtn = document.getElementById('trainerRegenUpgradeBtn');

const trainerHealthView = document.getElementById('trainerCurrHealth');
const trainerManaView = document.getElementById('trainerCurrMana');
const trainerRegenView = document.getElementById('trainerCurrRegen');
const trainerGoldView = document.getElementById('trainerGold');

const trainerHealthCost = document.getElementById('trainerHealthCost');
const trainerManaCost = document.getElementById('trainerManaCost');
const trainerRegenCost = document.getElementById('trainerRegenCost');

trainerDoneBtn.addEventListener('click', function() {backToGame(trainerScreen);});
increaseHealthBtn.addEventListener('click', increaseHealth);
increaseManaBtn.addEventListener('click', increaseMana);
increaseRegenBtn.addEventListener('click', increaseRegen);

function toTrainerScreen(){
    inNpcScreen = true;
    trainerScreen.style.display = "block";
    gameScreen.style.display = "none";
    refreshTrainerNumbers();
}

function refreshTrainerNumbers(){
    trainerGoldView.innerHTML = currPlayer.gold;
    trainerHealthView.innerHTML = currPlayer.totalHp;
    trainerManaView.innerHTML = currPlayer.totalMana;
    trainerRegenView.innerHTML = currPlayer.manaRecharge;

    trainerHealthCost.innerHTML = 10;
    trainerManaCost.innerHTML = 10;
    trainerRegenCost.innerHTML = 50;
}

function increaseHealth(){
    if (currPlayer.gold >= 10){
        currPlayer.gold -= 10
        currPlayer.totalHp += 1;
        currPlayer.hp += 1;
        refreshTrainerNumbers();
    }
}

function increaseMana(){
    if (currPlayer.gold >= 10){
        currPlayer.gold -= 10
        currPlayer.totalMana += 1;
        currPlayer.mana += 1;
        refreshTrainerNumbers();
    }
}

function increaseRegen(){
    if (currPlayer.gold >= 50){
        currPlayer.gold -= 50
        currPlayer.manaRecharge += .1;
        currPlayer.manaRecharge = Math.round(currPlayer.manaRecharge * 10) / 10;
        refreshTrainerNumbers();
    }
}

// Teacher

const teacherDoneBtn = document.getElementById('teacherDoneBtn');

const moveDiv = document.getElementById('moveDiv');
const teacherGoldView = document.getElementById('teacherGold');

teacherDoneBtn.addEventListener('click', function() {
    moveDiv.innerHTML = "";
    backToGame(teacherScreen);
});

function refreshTeacherScreen(){
    teacherGoldView.innerHTML = currPlayer.gold;
}

function toTeacherScreen(){
    inNpcScreen = true;
    teacherScreen.style.display = "block";
    gameScreen.style.display = "none";
    createMoveButtons();
    refreshTeacherScreen();
}

function createMoveButtons(){
    const moves = currPlayer.npc.moves;
    for (var key in moves){
        moveDiv.appendChild(createDiv(moves[key]));
    }
}

function createDiv(move){
    let tempDiv = document.createElement("div");
    let tempSpan = document.createElement("span");
    let tempLabel = document.createElement("label");
    tempLabel.innerHTML = move.name + ": " + move.price + "&nbsp";
    tempSpan.appendChild(tempLabel);
    tempSpan.appendChild(createButton(move));
    tempDiv.appendChild(tempSpan);
    return tempDiv;
}

function includesName(moves, move){
    if (moves[move.name]){
        return true;
    }
    return false;
}

function createButton(move){
    let tempButton = document.createElement("button");
    tempButton.innerHTML = "Purchase";
    tempButton.onclick = function(){
        if (currPlayer.gold >= move.price){
            currPlayer.gold -= move.price;
            currPlayer.moves[move.name] = move;
            tempButton.disabled = true;
        }
        refreshTeacherScreen();
    }
    tempButton.disabled = includesName(currPlayer.moves, move);
    return tempButton;
}

// Nurse

function nurseText(player){
    return "Press 'h' to heal for " + 
    calcHealCost(calcHealthToHeal(player)) + 
    " Gold";
}

function moneyToHealth(money){
    return Math.pow(money, 2);
}

function calcHealthToHeal(player){
    return player.totalHp - player.hp;
}

function calcHealCost(health){
    return Math.floor(Math.sqrt(health));
}

function nurseHeal(){
    let goldCost = calcHealCost(calcHealthToHeal(currPlayer));
    if (currPlayer.gold >= goldCost){
        currPlayer.hp = currPlayer.totalHp;
        currPlayer.gold -= goldCost;
    }
    else {
        currPlayer.hp += moneyToHealth(currPlayer.gold);
        currPlayer.gold = 0;
    }
    finishNPCTransaction();
}

// Upgrader

const upgraderDoneBtn = document.getElementById('upgraderDoneBtn');

const upgraderDiv = document.getElementById('upgradeDiv');
const upgraderGoldView = document.getElementById('upgraderGold');

upgraderDoneBtn.addEventListener('click', function() {
    upgraderDiv.innerHTML = "";
    backToGame(upgraderScreen);
});

function toUpgraderScreen(){
    inNpcScreen = true;
    upgraderScreen.style.display = "block";
    gameScreen.style.display = "none";
    createUpgradeButtons();
}

function createUpgradeButtons(){

    const moves = currPlayer.moves;

    function createUpDiv(move){
        let skillLabel = document.createElement("label");
        function createUpgradeButton(move, upgrade, currDisplay){
            function purchaseUpgrade(upgrade, move){
                move.skillPoints -= 1;
                upgrade.tier += 1;
                skillLabel.innerHTML = createSkillPointText(move.skillPoints)
            }
    
            let tempButton = document.createElement("button");
            tempButton.innerHTML = "Upgrade";
            tempButton.onclick = function(){
                let max = 10000; // default if there is not max
                if (upgrade.direction == DOWN){
                    max *= -1; // flip it to negative if it upgrades down
                }
                let amount = 1; // default amount
                if (upgrade.max){
                    max = upgrade.max
                }
                if (upgrade.amount){
                    amount = upgrade.amount;
                }
                if (move.skillPoints > 0){
                    if (upgrade.direction == UP && move[upgrade.attribute] < max){
                        move[upgrade.attribute] += amount;
                        purchaseUpgrade(upgrade, move);
                    }
                    else if (upgrade.direction == DOWN && move[upgrade.attribute] > max){
                        move[upgrade.attribute] -= amount;
                        purchaseUpgrade(upgrade, move);
                    }
                    move[upgrade.attribute] = Math.round(move[upgrade.attribute] * 10) / 10;
                }
                currDisplay.innerHTML = createCurrentText(move, upgrade);
            }
            return tempButton;
        }
        let upgrades = move.upgrades;
        let tempDiv = document.createElement("div");
        let tempSpan = document.createElement("span");
        let tempLabel = document.createElement("label");
        tempLabel.innerHTML = move.name + ":" + "&nbsp";
        tempSpan.appendChild(tempLabel);
        upgrades.forEach(function(upgrade){
            let name = document.createElement("label");
            let curr = document.createElement("label");
            name.innerHTML = "<b>" + upgrade.attribute.toUpperCase() + "<b>&nbsp";
            curr.innerHTML = createCurrentText(move, upgrade);
            tempSpan.appendChild(name);
            tempSpan.appendChild(curr);
            tempSpan.appendChild(createUpgradeButton(move, upgrade, curr));
            tempSpan.appendChild(createSpace());
            tempSpan.appendChild(createLabel(" | "));
            tempSpan.appendChild(createSpace());
        });
        skillLabel.innerHTML = createSkillPointText(move.skillPoints);
        tempSpan.append(skillLabel);
        tempDiv.appendChild(tempSpan);
        return tempDiv;
    }
    
    for (var key in moves){
        upgraderDiv.appendChild(createUpDiv(moves[key]));
    }
}

function createBreak(){
    return document.createElement("br");
}

function createLabel(text){
    let label = document.createElement("label");
    label.innerHTML = text;
    return label;
}

function createSpace(){
    let label = document.createElement("label");
    label.innerHTML = "&nbsp";
    return label;
}

function createCurrentText(move, upgrade){
    return "Current: " + Math.abs(move[upgrade.attribute]) + "&nbsp";
}

function createSkillPointText(skillPoints){
    return "Skill Points: " + skillPoints;
}

// Banker

const bankerDoneBtn = document.getElementById('bankerDoneBtn');

const bankerDiv = document.getElementById('bankerDiv');
const bankerGoldView = document.getElementById('bankerGold');
const bankerSavingsView = document.getElementById('bankerSavings')

bankerDoneBtn.addEventListener('click', function() {
    bankerDiv.innerHTML = "";
    backToGame(bankerScreen);
});

function refreshBankerScreen(){
    bankerGoldView.innerHTML = currPlayer.gold;
    bankerSavingsView.innerHTML = currPlayer.savings;
}

function toBankerScreen(){
    inNpcScreen = true;
    bankerScreen.style.display = "block";
    gameScreen.style.display = "none";
    createBankerButtons();
    refreshBankerScreen();
}

function createBankerButtons(){
    let moneyInput = document.createElement("input");
    moneyInput.type = "number";
    let depositBtn = document.createElement("button");
    depositBtn.innerHTML = "Deposit";
    depositBtn.onclick = function(){
        let money = parseInt(moneyInput.value);
        if (currPlayer.gold >= money){
            currPlayer.gold -= money;
            currPlayer.savings += money
        }
        refreshBankerScreen();
    }
    let withdrawBtn = document.createElement("button");
    withdrawBtn.innerHTML = "Withdraw";
    withdrawBtn.onclick = function(){
        let money = parseInt(moneyInput.value);
        if (currPlayer.savings >= money){
            currPlayer.savings -= money;
            currPlayer.gold += money;
        }
        refreshBankerScreen();
    }
    let depositAllBtn = document.createElement("button");
    depositAllBtn.innerHTML = "Deposit All";
    depositAllBtn.onclick = function(){
        currPlayer.savings += currPlayer.gold;
        currPlayer.gold = 0;
        refreshBankerScreen();
    }
    let withdrawAllBtn = document.createElement("button");
    withdrawAllBtn.innerHTML = "Withdraw All";
    withdrawAllBtn.onclick = function(){
        currPlayer.gold += currPlayer.savings;
        currPlayer.savings = 0;
        refreshBankerScreen();
    }
    bankerDiv.appendChild(moneyInput);
    bankerDiv.appendChild(creatPageBreak());
    bankerDiv.appendChild(depositBtn);
    bankerDiv.appendChild(withdrawBtn);
    bankerDiv.appendChild(creatPageBreak());
    bankerDiv.appendChild(depositAllBtn);
    bankerDiv.appendChild(withdrawAllBtn);
}