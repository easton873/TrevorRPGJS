// What one skill point buys at the trainer. Every class gets something different out of a point: the standard
// is +3 health, +3 mana, +0.1 mana regeneration and +1 party size, and a class leans toward what it is for.

const { CLASSIC_CLASS, HEAL_CLASS, EFFECT_CLASS, SUMMON_CLASS, NECRO_CLASS, DEFENSE_CLASS } = require('./constants.js');

const STANDARD_TRAINING = {health: 3, mana: 3, regen: .1, party: 1};

const CLASS_TRAINING = {
    [CLASSIC_CLASS]: STANDARD_TRAINING,
    [HEAL_CLASS]: {health: 2, mana: 4, regen: .2, party: 1},
    [EFFECT_CLASS]: {health: 3, mana: 4, regen: .1, party: 1},
    [SUMMON_CLASS]: {health: 2, mana: 5, regen: .1, party: 1},
    [NECRO_CLASS]: {health: 2, mana: 4, regen: .1, party: 1},
    [DEFENSE_CLASS]: {health: 5, mana: 2, regen: .1, party: 1},
};

/** How much each stat goes up by for one skill point, for this player's class. */
function trainingFor(player){
    return CLASS_TRAINING[player.playerClass] || STANDARD_TRAINING;
}

module.exports = {
    STANDARD_TRAINING,
    trainingFor,
};
