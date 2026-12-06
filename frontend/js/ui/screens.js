// Screen manager: exactly one <section data-screen="..."> is visible at a time.

const screens = new Map(
    Array.from(document.querySelectorAll('[data-screen]')).map((node) => [node.dataset.screen, node])
);

export function showScreen(name) {
    if (!screens.has(name)) throw new Error('Unknown screen: ' + name);
    for (const [screenName, node] of screens) {
        node.hidden = screenName !== name;
    }
}
