// Tiny DOM helpers so UI code reads as structure instead of createElement noise.

export const byId = (id) => document.getElementById(id);

/**
 * el('button', { class: 'btn', text: 'Go', onclick: fn }, [child, child])
 * Props: class, text, and anything else is set as a property (onclick, disabled, ...).
 * `data-*` / `aria-*` props are set as attributes.
 */
export function el(tag, props = {}, children = []) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
        if (key === 'class') node.className = value;
        else if (key === 'text') node.textContent = value;
        else if (key.startsWith('data-') || key.startsWith('aria-')) node.setAttribute(key, value);
        else node[key] = value;
    }
    for (const child of [].concat(children)) {
        if (child != null) node.append(child);
    }
    return node;
}

/** Fill a .meter element ( .meter__fill + .meter__text ) */
export function setMeter(meter, value, max, text) {
    const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
    meter.querySelector('.meter__fill').style.width = (ratio * 100) + '%';
    if (text !== undefined) meter.querySelector('.meter__text').textContent = text;
}
