// "#rrggbb" helpers for recoloring hero sprites.

// Keep robes readable: not so dark they vanish into the black outline, nor so pale the shading is lost.
// (The server applies the same limits to what a player picks; see server/validate.js.)
export const MIN_LIGHTNESS = 0.25;
export const MAX_LIGHTNESS = 0.85;

export function hexToRgb(hex){
    return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

function hexToHsl(hex){
    const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const l = (max + min) / 2;
    const d = max - min;
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    let h = 0;
    if (d !== 0){
        if (max === r) h = ((g - b) / d) % 6;
        else if (max === g) h = (b - r) / d + 2;
        else h = (r - g) / d + 4;
    }
    return [((h * 60) + 360) % 360, s, l];
}

function hslToHex(h, s, l){
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs((h / 60) % 2 - 1));
    const m = l - c / 2;
    const sector = Math.floor(h / 60) % 6;
    const [r, g, b] = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][sector];
    const byte = (v) => Math.round((v + m) * 255).toString(16).padStart(2, "0");
    return "#" + byte(r) + byte(g) + byte(b);
}

export function clampLightness(hex){
    const [h, s, l] = hexToHsl(hex);
    const clamped = Math.min(MAX_LIGHTNESS, Math.max(MIN_LIGHTNESS, l));
    return clamped === l ? hex.toLowerCase() : hslToHex(h, s, clamped);
}

/** The darker shade used for the robe's shadows: same hue, a bit darker and duller. */
export function shadeOf(hex){
    const [h, s, l] = hexToHsl(hex);
    return hslToHex(h, s * 0.8, l * 0.78);
}
