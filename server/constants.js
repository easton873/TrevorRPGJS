const FRAME_RATE = 10;
const GRID_SIZE = 30;
const BOARD_LIMIT = 600;
// How many spells a player can have equipped at once (hot keys 1-9 and 0).
const HOTBAR_SIZE = 10;

const UP = 1;
const RIGHT = 2;
const DOWN = 3;
const LEFT = 4;

const SAFE_PLACE = 0;
const BATTLE_PLACE = 1;

const GOOD = 1;
const EVERYONE = 0;
const BAD = -1;

const MAGIC_BOLT_COST = 1;
const FIRE_BALL_COST = 5;
const CHAOS_BOLT_COST = 1;
const SHOCK_WAVE_COST = 8;
const SEEKER_COST = 6;
const LIGHTNING_COST = 7;
const ARMAGEDDON_COST = 20;

// How many people a player can hire to begin with, and the most the trainer can raise that to.
const START_PARTY_CAP = 3;
const MAX_PARTY_CAP = 10;

const CLASSIC_CLASS = 0;
const HEAL_CLASS = 1;
const EFFECT_CLASS = 2;
const SUMMON_CLASS = 3;
const NECRO_CLASS = 4;
const DEFENSE_CLASS = 5;

module.exports = {
    FRAME_RATE,
    GRID_SIZE,
    UP,
    LEFT,
    DOWN,
    RIGHT,
    BOARD_LIMIT,
    HOTBAR_SIZE,
    SAFE_PLACE,
    BATTLE_PLACE,
    GOOD,
    BAD,
    EVERYONE,
    MAGIC_BOLT_COST,
    FIRE_BALL_COST,
    CHAOS_BOLT_COST,
    SHOCK_WAVE_COST,
    SEEKER_COST,
    LIGHTNING_COST,
    ARMAGEDDON_COST,
    CLASSIC_CLASS,
    HEAL_CLASS,
    EFFECT_CLASS,
    SUMMON_CLASS,
    NECRO_CLASS,
    DEFENSE_CLASS,
    START_PARTY_CAP,
    MAX_PARTY_CAP,
}

