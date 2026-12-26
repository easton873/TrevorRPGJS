// Directions (must match server/constants.js)
export const UP = 1;
export const RIGHT = 2;
export const DOWN = 3;
export const LEFT = 4;

// How many grid squares the camera shows across and down. The player stays in the middle of the view;
// whatever lies past the edge of the room is drawn as empty space.
export const VIEW_SIZE = 20;
// The most zoomed out the options menu lets a player on a computer go (VIEW_SIZE is the most zoomed in).
export const MAX_VIEW_SIZE = 40;

// Asset folders
export const RES_DIR = "./res/";
export const MUSIC_DIR = RES_DIR + "music/";
export const HERO_IMAGE_DIR = RES_DIR + "hero/";
export const PROJ_IMAGE_DIR = RES_DIR + "proj/";
export const NPC_IMAGE_DIR = RES_DIR + "npc/";
export const ENEMY_IMAGE_DIR = RES_DIR + "enemy/";
export const BACKGROUND_DIR = RES_DIR + "bg/";
export const ALLY_DIR = RES_DIR + "ally/";
export const DECOR_DIR = RES_DIR + "decor/";

// Player classes (ids must match the server)
export const PLAYER_CLASSES = [
    { id: 0, label: "Classic" },
    { id: 1, label: "Heal" },
    { id: 2, label: "Effect" },
    { id: 3, label: "Summon" },
    { id: 4, label: "Necromancer" },
    { id: 5, label: "Defense" },
];

// Spells that borrow another spell's projectile sprite: spell name -> sprite name
export const PROJ_SPRITE_ALIASES = { ghostseeker: "ghostbolt", "siphon health": "lichbolt" };

// Robe colors offered as one-click presets in character creation (any color can be picked)
export const PLAYER_COLORS = ["#dd36ff", "#e02828", "#2f6bff", "#2fbf4a", "#ffd21f", "#ff8a1f", "#9a9a9a", "#f2f2f2", "#8a2a2a"];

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
    END_SCOUT: 88,   // x: stops steering a scout (must match END_SCOUT_KEY in server/engine.js)
    SKIP_SCENE: 27,  // escape: skips a cut scene (must match SKIP_KEY in server/scenes.js)
    CONTINUE_SCENE: 13, // enter: carries on past a line of a cut scene's dialogue (must match CONTINUE_KEY there)
};

// The game's ticks a second (must match server/constants.js)
export const FRAME_RATE = 10;

// How many spells can be equipped at once, on keys 1-9 and 0 (must match server/constants.js)
export const HOTBAR_SIZE = 10;

export const RESPAWN_SECONDS = 9;
