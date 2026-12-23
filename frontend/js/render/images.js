import { UP, DOWN, LEFT, RIGHT, PROJ_IMAGE_DIR, PROJ_SPRITE_ALIASES, NPC_IMAGE_DIR, ENEMY_IMAGE_DIR, DECOR_DIR } from '../config.js';

const images = {};

export function createImage(fileName){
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

export function loadImage(dir, fileName){
    fileName = dir + fileName + ".png";
    createImage(fileName);
}

export function loadDirectionalImage(dir, fileName){
    fileName = dir + fileName;
    createImage(getDirectionInFileName({direction: UP}, fileName));
    createImage(getDirectionInFileName({direction: DOWN}, fileName));
    createImage(getDirectionInFileName({direction: LEFT}, fileName));
    createImage(getDirectionInFileName({direction: RIGHT}, fileName));
}

export function getDirectionInFileName(position, fileName){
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

export function loadAllImages(gameState){
    (gameState.decorations || []).forEach((decoration) => loadImage(DECOR_DIR, decoration.image));
    loadImage(ENEMY_IMAGE_DIR, "dark_wizard"); // the intro's, which is a room we haven't been in yet
    for (let i = 0; i < gameState.friends.length; ++i){
        let type = gameState.friends[i].type;
        if (type == "villager"){
            loadImage(NPC_IMAGE_DIR, type); // the villager has the one picture
            continue;
        }
        loadImage(NPC_IMAGE_DIR, type + "_0");
        loadImage(NPC_IMAGE_DIR, type + "_1");
    }
}

/** Preload the sprites for every projectile move the teacher sells. */
export function preloadMoveImages(moves){
    for (var key in moves){
        if (moves[key].type == "projectile"){
            loadDirectionalImage(PROJ_IMAGE_DIR, PROJ_SPRITE_ALIASES[key] || key);
        }
    }
}
