// Server -> client game flow: joining, room changes, and the per-frame paint.

import { playMusic } from '../audio/music.js';
import { drawBoard } from '../render/board.js';
import {
    drawAlly, drawEnemy, drawFriend, drawObstacle, paintMyPlayer, paintPlayer
} from '../render/entities.js';
import { loadAllImages, preloadMoveImages } from '../render/images.js';
import { KEY } from '../config.js';
import { fetchStatic } from '../net/static-data.js';
import { paintProjectiles } from '../render/projectiles.js';
import { sendKey, socket } from '../net/socket.js';
import {
    canvas, clientId, gameActive,
    setBgColor, setCanvas, setClientId, setGameActive, setSize, ctx, bgColor
} from '../state.js';
import { switchToRespawnScreen } from '../ui/death.js';
import { byId } from '../ui/dom.js';
import { drawPlayerDisplay, renderMoves } from '../ui/hud.js';
import { closeInventory, isInventoryOpen, openInventory, refreshInventory } from '../ui/inventory.js';
import { showScreen } from '../ui/screens.js';

function isTypingTarget(target) {
    return target instanceof HTMLElement && target.matches('input, textarea, select');
}

function keydown(event) {
    // Don't send keystrokes typed into form fields (e.g. the banker's amount box).
    if (isTypingTarget(event.target)) return;
    // The spell menu is handled here in the browser. While it is open, keys are not
    // sent on, so Space on a focused button doesn't also cast and arrows don't walk.
    if (isInventoryOpen()) {
        if (event.keyCode === KEY.INVENTORY || event.key === 'Escape') closeInventory();
        return;
    }
    if (event.keyCode === KEY.INVENTORY) {
        if (!byId('gameScreen').hidden) openInventory();
        return;
    }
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
    const canvasDimension = Math.floor(Math.min(wrap.clientHeight, wrap.clientWidth));
    canvas.width = canvasDimension;
    canvas.height = canvasDimension;

    setBgColor(gameState.color);
    ctx.fillStyle = bgColor;
    setSize(canvas.width / gameState.gridsize);
    drawBoard(gameState);
    document.addEventListener('keydown', keydown);
    setGameActive(true);

    setClientId(id);
}

export function handleChangeRoom(game) {
    const gameState = game.states[game.clientRooms[clientId]];
    playMusic(gameState);
    setSize(canvas.width / gameState.gridsize);
    drawBoard(gameState);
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
    if (!paintScheduled) {
        paintScheduled = true;
        requestAnimationFrame(() => {
            paintScheduled = false;
            paintGame(latestState);
        });
    }
}

export function handleGameOver(data) {
    if (!gameActive) {
        return;
    }
    data = JSON.parse(data);
    setGameActive(false);
}

function paintGame(state) {
    drawBoard(state);
    const currPlayer = state.players[clientId];
    drawPlayerDisplay(currPlayer);
    renderMoves(currPlayer);
    refreshInventory(currPlayer);
    state.obstacles.forEach(function (obstacle) { drawObstacle(obstacle, currPlayer); });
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
}
