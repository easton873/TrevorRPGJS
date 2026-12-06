import { BACKGROUND_DIR } from '../config.js';
import { ctx, size } from '../state.js';
import { createImage } from './images.js';

export function drawBoard(gameState){
    let gridsize = gameState.gridsize;
    let imageFile = gameState.backgroundImage ? gameState.backgroundImage + ".png" : "stone.png";
    const image = createImage(BACKGROUND_DIR + imageFile);
    for (let i = 0; i < gridsize; ++i){
        for (let k = 0; k < gridsize; ++k){
            const x = k * size;
            const y = i * size;
            ctx.drawImage(image, x, y, size, size);
        }
    }
}
