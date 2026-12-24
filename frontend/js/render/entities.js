import { UP, DOWN, LEFT, RIGHT, NPC_IMAGE_DIR, ENEMY_IMAGE_DIR, DECOR_DIR, BACKGROUND_DIR, ALLY_DIR } from '../config.js';
import { ctx, size, bgColor } from '../state.js';
import { RED_COLOR, BLUE_COLOR, LIME_COLOR, WHITE_COLOR, YELLOW_COLOR } from './colors.js';
import { createImage, getDirectionInFileName } from './images.js';
import { getHeroSprite, heroStillImage } from './hero-sprites.js';
import { isMobile } from '../util/device.js';
import { setPrompt } from '../ui/hud.js';
import { setupInteractBtn, resetInteractBtn } from '../ui/mobile-controls.js';

export function writeText(text, x, y){
    ctx.fillStyle = WHITE_COLOR;
    ctx.fillText(text, x, y);
}

export function drawPlayer(player){
    const x = player.pos.x * size;
    const y = player.pos.y * size;
    const sprite = getHeroSprite(player.image, player.color);
    if (sprite){
        ctx.drawImage(sprite, x, y, size, size);
    }
}

// A shield: yellow squares in a ring `range` squares out from whoever has it (the 8 squares around them
// at range 1). It fades as its health runs down.
export function drawShield(guy){
    const shield = guy.shield;
    if (!shield || !guy.pos){
        return;
    }
    const range = shield.range;
    const strength = Math.max(0, Math.min(1, shield.hp / shield.totalHp));
    ctx.save();
    ctx.globalAlpha = 0.3 + 0.5 * strength;
    ctx.fillStyle = YELLOW_COLOR;
    for (let dy = -range; dy <= range; ++dy){
        for (let dx = -range; dx <= range; ++dx){
            if (Math.max(Math.abs(dx), Math.abs(dy)) === range){
                ctx.fillRect((guy.pos.x + dx) * size, (guy.pos.y + dy) * size, size, size);
            }
        }
    }
    ctx.restore();
}

export function paintMyPlayer(state, playerState){
    setPrompt("");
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
            setPrompt(message);
        }
    }
    else if (playerState.npc != null){
        let npc = playerState.npc;
        let message = "to talk to the " + npc.type;
        if (isMobile){
            message = "Tap " + message;
        }
        else {
            message = "Press 'h' " + message;
        }
        if (isMobile){
            setupInteractBtn(message, 72, playerState.pos.y);
        }
        else {
            ctx.fillStyle = WHITE_COLOR;
            writeText(message, x, y);
            setPrompt(message);
        }
    }
    else{
        if (isMobile){
            resetInteractBtn();
        }
    }
}

export function drawName(position, name){
    const x = position.x * size;
    const y = position.y * size;
    const nameY = y - size * .1;
    writeText(name, x, nameY);
}

export function paintPlayer(playerState){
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

// A picture over one square (a crack in a wall).
export function drawDecoration(decoration){
    const picture = createImage(DECOR_DIR + decoration.image + ".png");
    if (!picture.complete || !picture.naturalWidth) return; // not loaded yet
    ctx.drawImage(picture, decoration.x * size, decoration.y * size, size, size);
}

export function drawObstacle(obstacle, player){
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
    const picture = obstacle.picture; // part of a bigger picture stretched over a building: each square shows its slice
    const whole = picture ? createImage(BACKGROUND_DIR + picture.name + ".png") : null;
    for (let i = 0; i < yLength; ++i){
        for (let k = 0; k < xLength; ++k){
            if (whole){
                if (!whole.naturalWidth) continue; // not loaded yet
                const slice = whole.naturalWidth / picture.size;
                ctx.drawImage(whole, (obstacle.pos.x + k - picture.x) * slice, (obstacle.pos.y + i - picture.y) * slice,
                    slice, slice, x + (k * size), y + (i * size), size, size);
                continue;
            }
            ctx.drawImage(createImage(image), x + (k * size), y + (i * size), size, size);
        }
    }
}

// Draw Methods

export function drawPlayerHealthBar(guy, x, currY){
    const y = currY - size * .4;
    drawHealthBar(guy, x, y);
}

export function drawHealthBarTemplate(guy, x, y, width){
    if (guy.hp != guy.totalHp && guy.hp >= 0){
        const healthY = y - size * .2;
        const height = size * .2;
        ctx.fillStyle = RED_COLOR;
        ctx.fillRect(x, healthY, width, height);
        ctx.fillStyle = LIME_COLOR;
        ctx.fillRect(x, healthY, (guy.hp / guy.totalHp) * width, height);
    }
}

export function drawHealthBar(guy, x, y){
    drawHealthBarTemplate(guy, x, y, size);
}

export function drawDurationBar(guy, x, y,){
    if (Number.isFinite(guy.duration) && guy.duration >= 0){ // hired party members never run out, so they get no bar
        const durationY = y - size * .4;
        const height = size * .2;
        ctx.fillStyle = RED_COLOR;
        ctx.fillRect(x, durationY, size, height);
        ctx.fillStyle = BLUE_COLOR;
        ctx.fillRect(x, durationY, (guy.duration / guy.totalDuration) * size, height);
    }
}

export function drawDirection(pos, size){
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

// A flat-topped hexagon that fills the square, with no outline.
function drawHexagon(color, x, y){
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y + size / 2);
    ctx.lineTo(x + size * .25, y);
    ctx.lineTo(x + size * .75, y);
    ctx.lineTo(x + size, y + size / 2);
    ctx.lineTo(x + size * .75, y + size);
    ctx.lineTo(x + size * .25, y + size);
    ctx.closePath();
    ctx.fill();
}

export function drawEnemy(enemy){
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
        if (enemy.picture){
            const picture = createImage(ENEMY_IMAGE_DIR + enemy.picture + ".png");
            if (picture.complete && picture.naturalWidth > 0){
                ctx.drawImage(picture, x, y, size, size);
                return;
            }
        }
        if (enemy.shape == "hexagon"){
            drawHexagon(enemy.color, x, y);
            return;
        }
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
export function drawAlly(ally){
    const position = ally.pos;
    // ctx.fillStyle = ally.color;
    const x = position.x * size;
    const y = position.y * size;
    if (ally.type == "dog"){
        // no sprite yet: a brown square
        ctx.fillStyle = "#8B4513";
        ctx.fillRect(x, y, size, size);
        drawHealthBar(ally, x, y);
        return;
    }
    if (ally.type == "turret"){
        // no sprite yet: a light gray square
        ctx.fillStyle = "#cfcfcf";
        ctx.fillRect(x, y, size, size);
        drawHealthBar(ally, x, y);
        drawDurationBar(ally, x, y);
        return;
    }
    if (ally.type == "afterimage" || ally.type == "decoy" || ally.type == "healer" || ally.type == "mage"){
        // the wizard sprite, in the ally's color (the caster's own, for copies of the caster)
        const sprite = getHeroSprite(heroStillImage(position.direction), ally.color);
        if (sprite){
            ctx.drawImage(sprite, x, y, size, size);
        }
    }
    else {
        ctx.drawImage(createImage(getDirectionInFileName(position, ALLY_DIR + ally.image)), x, y, size, size);
    }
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

export function drawDoor(door){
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
            // a door in the outside of a building is turned the other way round from one in the wall of a room
            ctx.drawImage(createImage(BACKGROUND_DIR + (door.building ? "door_right.png" : "door_left.png")), x, y, size, size * 2);
            // ctx.fillRect(x, y, size / 2, size * 2);
            break; 
        case RIGHT:
            ctx.drawImage(createImage(BACKGROUND_DIR + (door.building ? "door_left.png" : "door_right.png")), x, y, size, size * 2);
            // ctx.fillRect(x + size / 2, y, size / 2, size * 2);
            break; 
    }
    
}

export function drawNPC(npc){
    const position = npc.pos;
    ctx.fillStyle = npc.color;
    const x = position.x * size;
    const y = position.y * size;
    // the villager has the one picture; the others have two, one for each step of their animation
    let filePath = NPC_IMAGE_DIR + npc.type + (npc.type == "villager" ? "" : "_" + npc.animation) + ".png";
    let image = createImage(filePath);
    try {
        ctx.drawImage(image, x, y, size, size);
    } catch(error){
    }
    //ctx.fillRect(x, y, size, size);
}

export function drawFriend(friend){
    switch(friend.type){
        case "door":
            drawDoor(friend);
            break;
        default:
            drawNPC(friend);
            break;
    }
}
