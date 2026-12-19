const { getDirStr } = require("./utils");

module.exports = {
    getHeroImage,
    doPlayerAnmiation,
    createPlayerIdleAnimation,
    createPlayerCastingAnimation,
}

function doPlayerAnmiation(player){
    player.animation.counter++;
    if (player.animation.counter == player.animation.speed){
        player.animation.frame += 1;
        player.animation.counter = 0;
        if (player.animation.currAnimation.numFrames == player.animation.frame){
            player.animation = createPlayerIdleAnimation();
        }
    }
    player.image = getHeroImage(player.pos.direction, player.animation);
}

// The hero's sprite name, e.g. "hero_left_casting_0". The client recolors the player's wizard sprite
// (see frontend/js/render/hero-sprites.js); until the animations are drawn, every frame of every
// animation is the same picture, so each animation is a single held frame.
function getHeroImage(direction, animation){
    return "hero_" + getDirStr(direction) + "_" + animation.currAnimation.name + "_" + animation.frame;
}

function createAnimation(name, numFrames, speed){
    return {
        speed : speed,
        counter : 0,
        frame : 0,
        currAnimation : {
            name : name,
            numFrames : numFrames
        }
    }
}

function createPlayerIdleAnimation(){
    return createAnimation("idle", 1, 2);
}

function createPlayerCastingAnimation(){
    return createAnimation("casting", 1, 2);
}