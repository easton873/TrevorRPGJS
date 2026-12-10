// Directions (must match server/constants.js)
export const UP = 1;
export const RIGHT = 2;
export const DOWN = 3;
export const LEFT = 4;

// Asset folders
export const RES_DIR = "./res/";
export const MUSIC_DIR = RES_DIR + "music/";
export const HERO_IMAGE_DIR = RES_DIR + "hero/";
export const PROJ_IMAGE_DIR = RES_DIR + "proj/";
export const NPC_IMAGE_DIR = RES_DIR + "npc/";
export const BACKGROUND_DIR = RES_DIR + "bg/";
export const ALLY_DIR = RES_DIR + "ally/";

// Player classes (ids must match the server)
export const PLAYER_CLASSES = [
    { id: 0, label: "Classic" },
    { id: 1, label: "Heal" },
    { id: 2, label: "Effect" },
    { id: 3, label: "Summon" },
    { id: 4, label: "Necromancer" },
];

// Spells that borrow another spell's projectile sprite: spell name -> sprite name
export const PROJ_SPRITE_ALIASES = { ghostseeker: "ghostbolt" };

// Projectiles that only allies shoot, so no teacher spell shares their name: preloaded anyway.
export const ALLY_PROJ_SPRITES = ["lichbolt"];

// Hero sprite animations: name -> frame count (must match server/animation.js)
export const HERO_ANIMATIONS = { idle: 3, casting: 5 };

export const PLAYER_COLORS = ["red", "blue", "green", "yellow", "orange", "gray", "white", "black", "maroon"];

// Key codes the server understands
export const KEY = {
    LEFT: 37,
    UP: 38,
    RIGHT: 39,
    DOWN: 40,
    SHOOT: 32,      // space
    TOGGLE_MOVE: 81, // q
    INTERACT: 72,    // h
    TRAVEL: 84,      // t
};

// How many spells can be equipped at once, on keys 1-9 and 0 (must match server/constants.js)
export const HOTBAR_SIZE = 10;

export const RESPAWN_SECONDS = 9;
