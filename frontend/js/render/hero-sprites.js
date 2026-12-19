// Hero sprites are drawn once, in purple, and recolored here to whatever color the player picked.
// The robe uses exactly two template colors (a main one and a darker shade); every pixel matching
// one of them is swapped, and everything else (outline, staff, trim, face) is left alone.
import { UP, DOWN, LEFT, RIGHT, HERO_IMAGE_DIR } from '../config.js';
import { createImage } from './images.js';
import { shadeOf, clampLightness, hexToRgb } from '../util/color.js';

const DIRECTIONS = ["up", "down", "left", "right"];
const DIRECTION_NAMES = { [UP]: "up", [DOWN]: "down", [LEFT]: "left", [RIGHT]: "right" };
const TEMPLATE_MAIN = [221, 54, 255];
const TEMPLATE_SHADE = [168, 58, 190];

const recolored = {};

/**
 * The server names a hero frame like "hero_left_casting_0". Until each animation is drawn, every
 * frame is the same picture per direction, so only the direction matters. When real frames exist,
 * add them as e.g. wizard_left_casting_0.png and look them up here.
 */
function templateFile(image){
    const direction = (image || "").split("_")[1];
    return HERO_IMAGE_DIR + "wizard_" + (DIRECTIONS.includes(direction) ? direction : "down") + ".png";
}

/** The frame name for a hero standing still facing `direction` (the server's naming, see server/animation.js). */
export function heroStillImage(direction){
    return "hero_" + DIRECTION_NAMES[direction] + "_idle_0";
}

/** Start fetching the four template sprites (call early so the first frame isn't blank). */
export function preloadHeroSprites(){
    DIRECTIONS.forEach((dir) => createImage(templateFile("hero_" + dir)));
}

/** A canvas holding the hero sprite in the given "#rrggbb" color, or null if it hasn't loaded yet. */
export function getHeroSprite(image, color){
    const file = templateFile(image);
    const key = file + "|" + color;
    if (recolored[key]){
        return recolored[key];
    }
    const template = createImage(file);
    if (!template.complete || !template.naturalWidth){
        return null;
    }
    const canvas = document.createElement("canvas");
    canvas.width = template.naturalWidth;
    canvas.height = template.naturalHeight;
    const g = canvas.getContext("2d", { willReadFrequently: true });
    g.drawImage(template, 0, 0);
    const picture = g.getImageData(0, 0, canvas.width, canvas.height);
    const data = picture.data;
    const main = hexToRgb(clampLightness(color));
    const shade = hexToRgb(shadeOf(clampLightness(color)));
    for (let i = 0; i < data.length; i += 4){
        if (data[i + 3] === 0){
            continue;
        }
        let replacement = null;
        if (data[i] === TEMPLATE_MAIN[0] && data[i + 1] === TEMPLATE_MAIN[1] && data[i + 2] === TEMPLATE_MAIN[2]){
            replacement = main;
        }
        else if (data[i] === TEMPLATE_SHADE[0] && data[i + 1] === TEMPLATE_SHADE[1] && data[i + 2] === TEMPLATE_SHADE[2]){
            replacement = shade;
        }
        if (replacement){
            data[i] = replacement[0];
            data[i + 1] = replacement[1];
            data[i + 2] = replacement[2];
        }
    }
    g.putImageData(picture, 0, 0);
    recolored[key] = canvas;
    return canvas;
}
