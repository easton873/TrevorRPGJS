import { UP, DOWN, LEFT, RIGHT, HERO_IMAGE_DIR, PROJ_IMAGE_DIR, PROJ_SPRITE_ALIASES, ALLY_PROJ_SPRITES, NPC_IMAGE_DIR, PLAYER_COLORS, HERO_ANIMATIONS } from '../config.js';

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

const DIRECTION_NAMES = { [UP]: "up", [DOWN]: "down", [LEFT]: "left", [RIGHT]: "right" };

/** A still frame of a hero, e.g. image "red_hero" facing UP -> red_hero_up_idle_0.png */
export function getHeroStillFileName(position, image){
    return HERO_IMAGE_DIR + image + "_" + DIRECTION_NAMES[position.direction] + "_idle_0.png";
}

/**
 * Preload every hero sprite (all colors x directions x animation frames) so
 * nothing flickers the first time a frame is drawn. ~290 small files.
 */
export function preloadHeroFrames(){
    const directions = ["up", "down", "left", "right"];
    PLAYER_COLORS.forEach(function(color){
        directions.forEach(function(dir){
            for (const [animation, numFrames] of Object.entries(HERO_ANIMATIONS)){
                for (let frame = 0; frame < numFrames; ++frame){
                    createImage(HERO_IMAGE_DIR + color + "_hero_" + dir + "_" + animation + "_" + frame + ".png");
                }
            }
        });
    });
}

export function loadAllImages(gameState){
    for (let i = 0; i < gameState.friends.length; ++i){
        let type = gameState.friends[i].type;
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
    ALLY_PROJ_SPRITES.forEach((sprite) => loadDirectionalImage(PROJ_IMAGE_DIR, sprite));
}
