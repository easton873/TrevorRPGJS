// Server -> client game flow: joining, room changes, and the per-frame paint.

import { playMusic } from '../audio/music.js';
import { drawBoard, startFrame } from '../render/board.js';
import {
    drawAlly, drawDecoration, drawEnemy, drawFriend, drawObstacle, drawShield, paintMyPlayer, paintPlayer
} from '../render/entities.js';
import { loadAllImages, preloadMoveImages } from '../render/images.js';
import { fetchStatic } from '../net/static-data.js';
import { paintProjectiles } from '../render/projectiles.js';
import { drawBubble, drawFlash, drawBlowingTitle, drawTitle, endTitle, titleAnimating } from '../render/scene.js';
import { sendKey, socket } from '../net/socket.js';
import {
    canvas, clientId, gameActive, viewSize,
    setBgColor, setCanvas, setClientId, setGameActive, setSize, ctx, bgColor
} from '../state.js';
import { switchToRespawnScreen } from '../ui/death.js';
import { byId } from '../ui/dom.js';
import { drawPlayerDisplay, renderEffects, renderMoves, setPrompt } from '../ui/hud.js';
import { isMobile } from '../util/device.js';
import { refreshInventory } from '../ui/inventory.js';
import { showScreen } from '../ui/screens.js';
import { showToast } from '../ui/toast.js';

function isTypingTarget(target) {
    return target instanceof HTMLElement && target.matches('input, textarea, select');
}

function keydown(event) {
    // Don't send keystrokes typed into form fields (e.g. the banker's amount box).
    if (isTypingTarget(event.target)) return;
    sendKey(event.keyCode);
}

/** Server accepted our join request. */
export function init(game, id) {
    const gameState = game.states[game.clientRooms[id]];
    loadAllImages(gameState);
    fetchStatic('teacherMoves').then(preloadMoveImages).catch(() => { /* sprites just load when first drawn */ });
    playMusic(gameState);
    showScreen('game');
    setCanvas(byId('canvas'));

    window.scrollTo(0, 0);

    // Square canvas that fills the space reserved for it.
    const wrap = byId('canvasWrap');
    const padLeft = parseFloat(getComputedStyle(wrap).paddingLeft) || 0;
    const canvasDimension = Math.floor(Math.min(wrap.clientHeight, wrap.clientWidth - padLeft));
    canvas.width = canvasDimension;
    canvas.height = canvasDimension;

    setBgColor(gameState.color);
    ctx.fillStyle = bgColor;
    setSize(canvas.width / viewSize);
    startFrame(null);
    drawBoard(gameState);
    document.addEventListener('keydown', keydown);
    setGameActive(true);

    setClientId(id);
}

export function handleChangeRoom(game) {
    const gameState = game.states[game.clientRooms[clientId]];
    playMusic(gameState);
    setSize(canvas.width / viewSize);
}

let latestState = null;
let paintScheduled = false;

export function handleGameState(game) {
    if (!gameActive) {
        return;
    }
    // Local and server transports send JSON text; a PeerJS host sends it already parsed.
    if (typeof game === 'string') game = JSON.parse(game);
    // Paint only the newest state once per animation frame. (A hidden tab stops
    // animation frames, and we don't want a backlog of stale frames to replay.)
    latestState = game.states[game.clientRooms[clientId]];
    schedulePaint();
}

function schedulePaint() {
    if (paintScheduled) return;
    paintScheduled = true;
    requestAnimationFrame(() => {
        paintScheduled = false;
        paintGame(latestState);
        if (titleAnimating()) schedulePaint(); // smooth, rather than a step at each of the server's ticks
    });
}

export function handleGameOver(data) {
    if (!gameActive) {
        return;
    }
    data = JSON.parse(data);
    setGameActive(false);
}

// Rooms can show a line of help (the tutorial does): say it when it changes, and again on coming back.
let lastHint = null;

function paintGame(state) {
    const hint = state.hint || null;
    if (hint && hint !== lastHint) showToast(hint, 9000);
    lastHint = hint;
    const currPlayer = state.players[clientId];
    startFrame(currPlayer, state.scene && state.scene.camera);
    drawBoard(state);
    drawPlayerDisplay(currPlayer);
    renderMoves(currPlayer);
    renderEffects(currPlayer);
    refreshInventory(currPlayer);
    state.obstacles.forEach(function (obstacle) { drawObstacle(obstacle, currPlayer); });
    (state.decorations || []).forEach(drawDecoration);
    state.projectiles.forEach(paintProjectiles);
    state.friends.forEach(drawFriend);
    for (var key in state.players) {
        if (state.players.hasOwnProperty(key)) {
            if (key == clientId) {
                if (state.players[key].hp <= 0) {
                    socket.emit('death', 0);
                    switchToRespawnScreen();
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
    // shields go over everyone, so they can be seen through
    Object.values(state.players).concat(state.allies, state.enemies).forEach(drawShield);
    paintScene(state.scene);
}

// A cut scene is playing: the speech bubbles, and a way to skip it (any player can).
function paintScene(scene) {
    const skipBtn = byId('skipSceneBtn');
    const continueBtn = byId('continueSceneBtn');
    skipBtn.hidden = !scene;
    continueBtn.hidden = !(scene && scene.canContinue);
    if (scene && scene.title) {
        scene.bubbles.forEach(drawBubble);
        if (scene.flash) drawFlash(scene.flash);
        drawTitle(scene.title, scene.titleOnWhite);
    } else {
        endTitle(); // a title that was up now blows away, over the room
        if (scene) {
            scene.bubbles.forEach(drawBubble);
            if (scene.flash) drawFlash(scene.flash);
        }
        drawBlowingTitle();
    }
    if (!scene) return;
    setPrompt(isMobile ? '' : (scene.canContinue ? 'Press Enter to continue, Esc to skip' : 'Press Esc to skip'));
}
