const { removeItem } = require("./utils");

module.exports = {
    handleEffects,
    createSlowEffect,
    createFreezeEffect,
    createTransparentEffect,
    createRegenEffect,
    removeAllEffects,
}


// An effect that changes a stat does it with `modifiers`: handlers it puts on one of the target's
// chains (see chain.js) while it is active. It never writes to the stat itself, so there is
// nothing to restore, and several effects can overlap in any order. When a higher priority modifier
// doesn't call `next`, it has the last word (freeze beats slow).
const SLOW_PRIORITY = 5;
const FREEZE_PRIORITY = 10;

function createEffect(name, target, effectFunc, duration, removeFunc, modifiers){
    return {
        name: name,
        target: target,
        effectFunc: effectFunc,
        timer: 0,
        duration: duration,
        whenRemoved: removeFunc,
        modifiers: modifiers || [],
    }
}

function createSlowEffect(target, duration, magnitude){
    let slow = createEffect("slow", target, null, duration, null, [{
        chain: "speed",
        priority: SLOW_PRIORITY,
        // twice as long between actions, plus the flat amount (players' base delay is 0)
        handler: (next, entity) => next(entity) * 2 + slow.magnitude,
    }]);
    slow.magnitude = magnitude;
    return slow;
}

function createFreezeEffect(target, duration){
    return createEffect("freeze", target, freezeEffect, duration, null, [{
        chain: "speed",
        priority: FREEZE_PRIORITY,
        handler: () => Infinity, // never ready to act again until this is removed
    }]);
}

function createTransparentEffect(target, duration){
    return createEffect("transparent", target, transparentEffect, duration, removeTransparent);
}

function createRegenEffect(target, duration, damage){
    let effect = createEffect("regen", target, regenEffect, duration, null);
    effect.damage = damage;
    return effect;
}

// modifiers

function addModifiers(effect){
    effect.modifiers.forEach(function(modifier){
        effect.target.chains[modifier.chain].add(effect.name, modifier.priority, modifier.handler);
    });
}

function removeModifiers(effect){
    effect.modifiers.forEach(function(modifier){
        effect.target.chains[modifier.chain].remove(effect.name);
    });
}

// effect funcs

function freezeEffect(effect){
    // a frozen thing's action counter stays low, so it has to count up again after it thaws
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

function removeTransparent(effect){
    if (effect.transparent){
        effect.target.transparent = effect.transparent;
    }
    else {
        effect.target.transparent = false;
    }
}

function endEffect(effect){
    removeModifiers(effect);
    if (effect.whenRemoved){
        effect.whenRemoved(effect);
    }
}

function removeAllEffects(guy){
    for (var key in guy.effects){
        endEffect(guy.effects[key]);
    }
    guy.effects = {};
}



function doEffect(effect){
    if (!effect.started){
        addModifiers(effect);
        effect.started = true;
    }
    if (effect.effectFunc){
        effect.effectFunc(effect);
    }
    effect.timer += 1;
    if (effect.timer >= effect.duration){
        endEffect(effect);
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