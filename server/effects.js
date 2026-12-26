const { removeItem } = require("./utils");
const { getRegen } = require("./chain");

module.exports = {
    handleEffects,
    createSlowEffect,
    createFreezeEffect,
    createSpeedBoostEffect,
    createInvincibleEffect,
    createTransparentEffect,
    createRegenEffect,
    createFireWardEffect,
    createHealthBoostEffect,
    createManaBoostEffect,
    createManaRegenBoostEffect,
    giveEffect,
    hasEffect,
    removeAllEffects,
}


// An effect that changes a stat does it with `modifiers`: handlers it puts on one of the target's
// chains (see chain.js) while it is active. It never writes to the stat itself, so there is
// nothing to restore, and effects can overlap in any order.
//
// Every hit is its own effect, with its own id and timer, and its handlers go on the chain when it
// starts and come off when it ends. How they combine comes from the chain: a higher priority
// handler that doesn't call `next` has the last word (freeze beats slow), and at the same priority
// the most recent hit is the one in force. So a second freeze while frozen just means the target
// stays frozen until that newer one runs out, instead of the time adding up.
const SLOW_PRIORITY = 5;
const FREEZE_PRIORITY = 10;
const TRANSPARENT_PRIORITY = 10;
const REGEN_PRIORITY = 5;
const INVINCIBLE_PRIORITY = 10;

let nextEffectId = 1;

function createEffect(name, target, effectFunc, duration, removeFunc, modifiers){
    return {
        id: name + "#" + nextEffectId++,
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

// Shares slow's priority, so whichever of the two hit most recently is in force (a boost shadows a
// slow, and the slow is back if the boost ends first). It shortens the wait between actions, but
// never below 0, so it does nothing for players, whose base wait is already 0. Freeze still beats it.
function createSpeedBoostEffect(target, duration, magnitude){
    let boost = createEffect("speedboost", target, null, duration, null, [{
        chain: "speed",
        priority: SLOW_PRIORITY,
        handler: (next, entity) => Math.max(0, next(entity) - boost.magnitude),
    }]);
    boost.magnitude = magnitude;
    return boost;
}

function createFreezeEffect(target, duration){
    return createEffect("freeze", target, freezeEffect, duration, null, [{
        chain: "speed",
        priority: FREEZE_PRIORITY,
        handler: () => Infinity, // never ready to act again until this is removed
    }]);
}

// Damage does nothing while this is on. It sits at the top of the takeDamage chain and doesn't call
// next for damage, so it beats armor and anything else beneath it. Healing (negative damage) still
// goes through.
function createInvincibleEffect(target, duration){
    return createEffect("invincible", target, null, duration, null, [{
        chain: "takeDamage",
        priority: INVINCIBLE_PRIORITY,
        handler: (next, entity, damage) => damage > 0 ? undefined : next(entity, damage),
    }]);
}

function createTransparentEffect(target, duration){
    return createEffect("transparent", target, null, duration, null, [{
        chain: "transparent",
        priority: TRANSPARENT_PRIORITY,
        handler: () => true, // enemies ignore the target
    }]);
}

// Kept up by standing in a fire aura (see fireaura in projectile.js). While it is on, `blocks` stops
// those effects from being given (see giveEffect), and giving it thaws anything already frozen.
// It is short, so it fades almost as soon as its owner steps out of the aura.
function createFireWardEffect(target, duration){
    let ward = createEffect("fireward", target, null, duration, null, []);
    ward.blocks = ["freeze"];
    return ward;
}

// The boost spells. Unlike the effects above, these change a plain stat (max health, max mana, mana
// regen) by an exact amount when they start and take exactly that amount back when they end, so
// whatever else changes the stat in between (training, other boosts) is left alone. A second boost
// of the same kind doesn't stack: it refreshes the timer and keeps the bigger of the two amounts.
function createBoostEffect(name, target, duration, amount, apply, revert){
    let boost = createEffect(name, target, null, duration, null, []);
    boost.amount = amount;
    boost.apply = apply;
    boost.whenStarted = (effect) => effect.apply(effect.target, effect.amount);
    boost.whenRemoved = (effect) => { if (effect.started) revert(effect.target, effect.amount); };
    boost.refresh = function(present, fresh){
        present.timer = 0;
        present.duration = Math.max(present.duration, fresh.duration);
        if (fresh.amount > present.amount){
            if (present.started){
                present.apply(present.target, fresh.amount - present.amount);
            }
            present.amount = fresh.amount;
        }
    };
    return boost;
}

// Max health goes up and the health goes up with it (5/10 + 5 = 10/15). When it ends only the max
// drops, and health is cut back only if it is now above the new max.
function createHealthBoostEffect(target, duration, amount){
    return createBoostEffect("boost health", target, duration, amount,
        (guy, n) => { guy.totalHp += n; guy.hp += n; },
        (guy, n) => { guy.totalHp -= n; guy.hp = Math.min(guy.hp, guy.totalHp); });
}

function createManaBoostEffect(target, duration, amount){
    return createBoostEffect("boost mana", target, duration, amount,
        (guy, n) => { guy.totalMana += n; guy.mana += n; },
        (guy, n) => { guy.totalMana -= n; guy.mana = Math.min(guy.mana, guy.totalMana); });
}

// Mana regained per frame. Rounded so adding and taking back 0.1s doesn't drift.
function createManaRegenBoostEffect(target, duration, amount){
    const add = (guy, n) => { guy.manaRecharge = Math.round((guy.manaRecharge + n) * 1000) / 1000; };
    return createBoostEffect("boost mana regen", target, duration, amount, add, (guy, n) => add(guy, -n));
}

function createRegenEffect(target, duration, damage){
    let regen = createEffect("regen", target, null, duration, null, [{
        chain: "regen",
        priority: REGEN_PRIORITY,
        // health per tick; a newer regen at this priority replaces it rather than adding to it
        handler: (next, entity) => next(entity) + regen.damage,
    }]);
    regen.damage = damage;
    return regen;
}

// modifiers

function addModifiers(effect){
    effect.modifiers.forEach(function(modifier){
        effect.target.chains[modifier.chain].add(effect.id, modifier.priority, modifier.handler);
    });
}

function removeModifiers(effect){
    effect.modifiers.forEach(function(modifier){
        effect.target.chains[modifier.chain].remove(effect.id);
    });
}

// effect funcs

function freezeEffect(effect){
    // a frozen thing's action counter stays low, so it has to count up again after it thaws
    effect.target.counter = 1;
}

function endEffect(effect){
    removeModifiers(effect);
    if (effect.whenRemoved){
        effect.whenRemoved(effect);
    }
}

/** Put an effect on its target. Every hit adds another. Things without `effects` (the boss) are immune.
 *  An effect another active effect `blocks` (a fire ward blocks freeze) is not given at all. A ward
 *  already on the target is refreshed instead of stacking one every tick, and thaws the target. */
function giveEffect(target, effect){
    if (!target.effects){
        return;
    }
    for (var key in target.effects){
        const blocks = target.effects[key].blocks;
        if (blocks && blocks.includes(effect.name)){
            return;
        }
    }
    if (effect.refresh){
        for (var key in target.effects){
            const present = target.effects[key];
            if (present.name == effect.name){
                effect.refresh(present, effect);
                return;
            }
        }
    }
    if (effect.blocks){
        for (var key in target.effects){
            const present = target.effects[key];
            if (present.name == effect.name){
                present.timer = 0;
                return;
            }
            if (effect.blocks.includes(present.name)){
                endEffect(present);
                delete target.effects[key];
            }
        }
    }
    target.effects[effect.id] = effect;
}

function hasEffect(guy, name){
    for (var key in guy.effects){
        if (guy.effects[key].name == name){
            return true;
        }
    }
    return false;
}

function removeAllEffects(guy){
    for (var key in guy.effects){
        endEffect(guy.effects[key]);
    }
    guy.effects = {};
}



// Health back each tick: the regen chain's answer, never past full health.
function regenerate(guy){
    if (guy.hp < guy.totalHp){
        const amount = getRegen(guy);
        if (amount){
            guy.hp = Math.min(guy.hp + amount, guy.totalHp);
            creditRegen(guy);
        }
    }
}

// The newest regen is the one healing (see createRegenEffect): its caster is credited, once.
function creditRegen(guy){
    const regen = Object.values(guy.effects).filter((effect) => effect.name == "regen").pop();
    if (regen && regen.onHeal){
        regen.onHeal();
        regen.onHeal = null;
    }
}

function startEffect(effect){
    if (!effect.started){
        addModifiers(effect);
        if (effect.whenStarted){
            effect.whenStarted(effect);
        }
        effect.started = true;
    }
}

function doEffect(effect){
    startEffect(effect);
    if (effect.effectFunc){
        effect.effectFunc(effect);
    }
    effect.timer += 1;
    if (effect.timer >= effect.duration){
        endEffect(effect);
        delete effect.target.effects[effect.id];
    }
}




function handleEffects(state){
    state.all.forEach(function(guy){
        // everything starts first, so an effect's handlers count on its first and last ticks
        for (var key in guy.effects){
            startEffect(guy.effects[key]);
        }
        regenerate(guy);
        for (var key in guy.effects){
            doEffect(guy.effects[key]);
        }
    });
}