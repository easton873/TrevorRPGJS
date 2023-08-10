const { getDirStr } = require("./utils");

module.exports = {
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
    player.image = player.color + "_hero_" + getDirStr(player.pos.direction) + "_" + player.animation.currAnimation.name + "_" + player.animation.frame;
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
    return createAnimation("idle", 3, 2);
}

function createPlayerCastingAnimation(){
    return createAnimation("casting", 5, 2);
}