const { removeItem } = require("./utils");

module.exports = {
    handleEffects,
    createSlowEffect,
    createFreezeEffect,
    createTransparentEffect,
    createRegenEffect,
    removeAllEffects,
}


function createEffect(name, target, effectFunc, duration, removeFunc){
    return {
        name: name,
        target: target,
        effectFunc: effectFunc,
        timer: 0,
        duration: duration,
        whenRemoved: removeFunc,
    }
}

function createSlowEffect(target, duration, magnitude){
    let slow = createEffect("slow", target, slowEffect, duration, restoreSpeed);
    slow.magnitude = magnitude;
    return slow;
}

function createFreezeEffect(target, duration){
    return createEffect("freeze", target, freezeEffect, duration, restoreSpeed)
}

function createTransparentEffect(target, duration){
    return createEffect("transparent", target, transparentEffect, duration, removeTransparent);
}

function createRegenEffect(target, duration, damage){
    let effect = createEffect("regen", target, regenEffect, duration, empytRemove);
    effect.damage = damage;
    return effect;
}

// helpers

function getEffectAttribute(guy, attribute){
    for (var key in guy.effects){
        if (guy.effects[key][attribute]){
            return guy.effects[key][attribute];
        }
    }
    return guy[attribute];
}

// effect funcs

function slowEffect(effect){
    if (!effect.used) {
        effect.speed = getEffectAttribute(effect.target, "speed");
        effect.target.speed += effect.magnitude + effect.speed;
        effect.used = true;
    }
}

function freezeEffect(effect){
    if (!effect.used){
        effect.speed = getEffectAttribute(effect.target, "speed");
        effect.target.speed = 2;
        effect.used = true;
    }
    effect.target.counter = 1;
}

function transparentEffect(effect){
    if (!effect.used){
        effect.transparent = effect.target.transparent;
        effect.target.transparent = true;
        effect.used = true;
    }
}

function regenEffect(effect){
    guy = effect.target
    if (guy.hp < guy.totalHp){
        guy.hp += effect.damage;
    }
}

// remove funcs

function empytRemove(effect){
    return
}

function restoreSpeed(effect){
    effect.target.speed = effect.speed;
}

function removeTransparent(effect){
    if (effect.transparent){
        effect.target.transparent = effect.transparent;
    }
    else {
        effect.target.transparent = false;
    }
}

function removeAllEffects(guy){
    for (var key in guy.effects){
        let effect = guy.effects[key];
        effect.whenRemoved(effect);
    }
    guy.effects = {};
}



function doEffect(effect){
    effect.effectFunc(effect);
    effect.timer += 1;
    if (effect.timer >= effect.duration){
        effect.whenRemoved(effect);
        delete effect.target.effects[effect.name];
    }
}




function handleEffects(state){
    state.all.forEach(function(guy){
        for (var key in guy.effects){
            doEffect(guy.effects[key]);
        }
    });
}