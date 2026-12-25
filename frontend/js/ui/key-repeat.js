// Mimic keyboard auto-repeat: fire once on press, then after a short delay
// keep firing at a steady rate until stopped.
const REPEAT_DELAY_MS = 400;
const REPEAT_INTERVAL_MS = 100;

export function startRepeat(fire) {
    let repeatTimer = null;

    fire();
    const delayTimer = setTimeout(() => {
        repeatTimer = setInterval(fire, REPEAT_INTERVAL_MS);
    }, REPEAT_DELAY_MS);

    return {
        stop() {
            clearTimeout(delayTimer);
            clearInterval(repeatTimer);
        },
    };
}
