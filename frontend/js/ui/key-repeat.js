// Mimic keyboard auto-repeat: fire once on press, then after a short delay
// keep firing at a steady rate until stopped.
const REPEAT_DELAY_MS = 400;
const REPEAT_INTERVAL_MS = 100;

/** `delayed: false` skips the pause after the first press and goes straight to the steady rate. */
export function startRepeat(fire, { delayed = true } = {}) {
    let delayTimer = null;
    let repeatTimer = null;

    const run = () => { repeatTimer = setInterval(fire, REPEAT_INTERVAL_MS); };

    fire();
    if (delayed) delayTimer = setTimeout(run, REPEAT_DELAY_MS);
    else run();

    return {
        running: () => repeatTimer !== null,
        stop() {
            clearTimeout(delayTimer);
            clearInterval(repeatTimer);
        },
    };
}
