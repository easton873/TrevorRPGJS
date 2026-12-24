import { UP, DOWN, LEFT, RIGHT, PROJ_IMAGE_DIR, PROJ_SPRITE_ALIASES } from '../config.js';
import { ctx, size, clientId } from '../state.js';
import {
    RED_COLOR, BLUE_COLOR, YELLOW_COLOR, CYAN_COLOR, CHAOS_COLOR, OFF_WHITE_COLOR,
    WHITE_COLOR, LIGHT_GRAY_COLOR, ICE_BLUE, PINK_COLOR, OLIVE_COLOR, LIME_COLOR, PURPLE_COLOR, SALMON_COLOR
} from './colors.js';
import { createImage, getDirectionInFileName } from './images.js';

export function drawMagicbolt(proj, color){
    let pos = proj.pos;
    let x = pos.x * size;
    let y = pos.y * size;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, size, size);
}

export function drawFireball(proj){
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

export function drawChaosbolt(proj){
    let pos = proj.pos;
    let x = pos.x * size;
    let y = pos.y * size
    ctx.fillStyle = CHAOS_COLOR;
    ctx.fillRect(x, y, size, size);
}

export function drawLightning(proj, color){
    if (!proj.targetPos){
        return; // no end point to draw to
    }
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

export function drawAreaPiece(image, proj, color){
    let x = proj.x * size;
    let y = proj.y * size;
    try {
        ctx.drawImage(createImage(PROJ_IMAGE_DIR + image + ".png"), x, y, size, size);
    } catch(error){
        ctx.fillStyle = color;
        ctx.fillRect(x, y, size, size);
    }
}

export function drawArea(proj){
    let color;
    switch(proj.type){
        case "explosion":
        case "firewall":
        case "ring of fire":
        case "firewave":
        case "armageddon":
            color = RED_COLOR;
            break;
        case "fireaura":
            color = SALMON_COLOR;
            break;
        case "damageaura":
            color = PURPLE_COLOR;
            break;
        case "shockwave":
            color = CYAN_COLOR;
            break;
        case "energystream":
            color = YELLOW_COLOR;
            break;
        case "lichblast":
            color = OLIVE_COLOR;
            break;
        case "boost health wave":
            color = LIME_COLOR;
            break;
        case "boost mana wave":
            color = BLUE_COLOR;
            break;
        case "boost mana regen wave":
            color = ICE_BLUE;
            break;
        case "healwave":
        case "healaura":
        case "skeleton wave":
            color = WHITE_COLOR;
            break;
        case "remove wall wave":
            color = LIGHT_GRAY_COLOR;
            break;
        case "chainlightning":
            color = OFF_WHITE_COLOR;
            break;
    }
    proj.area.forEach(function(item){
        drawAreaPiece(proj.type, item, color);
    });
}

export function drawProjectile(proj){
    try{
        let x = proj.pos.x * size;
        let y = proj.pos.y * size;
        const sprite = PROJ_SPRITE_ALIASES[proj.type] || proj.type;
        let fileName = proj.pos.direction ? getDirectionInFileName(proj.pos, PROJ_IMAGE_DIR + sprite) : PROJ_IMAGE_DIR + sprite + ".png";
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
            case "speedboost":
                drawMagicbolt(proj, YELLOW_COLOR);
                break;
            case "slow":
                drawMagicbolt(proj, LIGHT_GRAY_COLOR);
                break;
            case "freeze":
                drawMagicbolt(proj, ICE_BLUE);
                break;
            case "healthboost":
                drawMagicbolt(proj, LIME_COLOR);
                break;
            case "manaboost":
                drawMagicbolt(proj, BLUE_COLOR);
                break;
            case "regen":
                drawMagicbolt(proj, PINK_COLOR);
                break;
            case "give shield":
                drawMagicbolt(proj, YELLOW_COLOR);
                break;
            case "damageauraproj":
                drawMagicbolt(proj, PURPLE_COLOR);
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

// The evil hexagon's bolt in the intro cut scene: a white square with a smaller dark one inside it.
export function drawEvilBolt(proj){
    const x = proj.pos.x * size;
    const y = proj.pos.y * size;
    ctx.fillStyle = WHITE_COLOR;
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = "#000000";
    ctx.fillRect(x + size * .25, y + size * .25, size * .5, size * .5);
}

export function paintProjectiles(proj){
    switch(proj.type){
        case "evilbolt":
            drawEvilBolt(proj);
            break;
        case "explosion":
        case "lichblast":
        case "shockwave":
        case "energystream":
        case "healwave":
        case "firewave":
        case "healaura":
        case "boost health wave":
        case "boost mana wave":
        case "boost mana regen wave":
        case "damageaura":
        case "fireaura":
        case "chainlightning":
        case "armageddon":
        case "firewall":
        case "ring of fire":
        case "skeleton wave":
        case "remove wall wave":
            drawArea(proj);
            break;
        case "wall wave":
            break; // nothing flies; the walls it raises are what you see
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
