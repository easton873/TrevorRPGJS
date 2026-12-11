// Which effects are on the player, as the HUD shows them (top left of the map).

const LABELS = {
    speedboost: "Speed boost",
    fireward: "Fire ward",
};

/** "boost mana regen" -> "Boost mana regen"; a few have their own wording. */
export function effectLabel(name) {
    return LABELS[name] || name.charAt(0).toUpperCase() + name.slice(1);
}

/** The labels to list: each effect once, in the order they came. */
export function effectLabels(names) {
    return [...new Set(names || [])].map(effectLabel);
}
