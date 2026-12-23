import { BACKGROUND_DIR } from '../config.js';
import { canvas, ctx, size, cameraX, cameraY, setCamera, viewSize } from '../state.js';
import { createImage } from './images.js';

// Moves the view so the player is in the middle (a square is centered on its middle), and blanks the canvas.
// Everything drawn after this is in room coordinates, so nothing else needs to know about the camera.
// What shows past the walls of the room.
const OUTSIDE_COLOR = "#000000";

// `camera` is the square a cut scene points the camera at; without one the camera follows the player.
export function startFrame(player, camera){
    const center = camera || (player && player.pos);
    if (center) setCamera(center.x + 0.5 - viewSize / 2, center.y + 0.5 - viewSize / 2);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = OUTSIDE_COLOR;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.translate(Math.round(-cameraX * size), Math.round(-cameraY * size));
}

export function drawBoard(gameState){
    // rooms are square (a gridsize) unless they have a width and a height of their own
    const width = gameState.width || gameState.gridsize;
    const height = gameState.height || gameState.gridsize;
    let imageFile = gameState.backgroundImage ? gameState.backgroundImage + ".png" : "stone.png";
    const image = createImage(BACKGROUND_DIR + imageFile);
    for (let i = 0; i < height; ++i){
        for (let k = 0; k < width; ++k){
            const x = k * size;
            const y = i * size;
            ctx.drawImage(image, x, y, size, size);
        }
    }
    drawBeyondNorth(gameState);
}

// Past the north edge of the map: the same picture over and over, as far up as the view reaches (the castle going on and on).
function drawBeyondNorth(gameState){
    if (!gameState.beyondNorth || cameraY >= 0){
        return;
    }
    const image = createImage(BACKGROUND_DIR + gameState.beyondNorth + ".png");
    const left = Math.floor(cameraX);
    const right = Math.ceil(cameraX + viewSize);
    for (let row = Math.floor(cameraY); row < 0; ++row){
        for (let column = left; column <= right; ++column){
            ctx.drawImage(image, column * size, row * size, size, size);
        }
    }
}
