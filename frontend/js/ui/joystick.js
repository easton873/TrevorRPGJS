// The phones' floating joystick: put a thumb down anywhere on the left half of the game screen and the stick appears
// under it; push it towards a direction to walk that way.
import { KEY } from '../config.js';
import { sendKey } from '../net/socket.js';
import { byId } from './dom.js';

// Fractions of the stick's radius: how far the thumb has to push before walking starts, and how close to the
// middle it has to come back to stop. The gap keeps a thumb resting on the edge from stuttering.
const ENGAGE = 0.4;
const RELEASE = 0.25;
// Near a diagonal, the other axis has to win by this much before the direction changes.
const AXIS_BIAS = 1.25;
// Time between steps: careful at first, then twice as fast once the stick has been walking for a while.
const WALK_INTERVAL_MS = 200;
const RUN_INTERVAL_MS = 100;
const RUN_AFTER_MS = 2000;

const isHorizontal = (key) => key === KEY.LEFT || key === KEY.RIGHT;

// Which arrow key a thumb (dx, dy) away from the stick's middle means, if any.
function direction(dx, dy, radius, held) {
    if (Math.hypot(dx, dy) < radius * (held ? RELEASE : ENGAGE)) return null;
    let x = Math.abs(dx);
    let y = Math.abs(dy);
    if (held) {
        if (isHorizontal(held)) x *= AXIS_BIAS;
        else y *= AXIS_BIAS;
    }
    if (x > y) return dx < 0 ? KEY.LEFT : KEY.RIGHT;
    return dy < 0 ? KEY.UP : KEY.DOWN;
}

export function initJoystick() {
    const screen = byId('gameScreen');
    const stick = byId('joystick');
    const knob = byId('joystickKnob');

    let pointerId = null;
    let originX = 0;
    let originY = 0;
    let held = null;   // the arrow key being walked, if any
    let stepTimer = null;
    let walkingSince = 0;

    const stopWalking = () => {
        clearTimeout(stepTimer);
        held = null;
    };

    const release = () => {
        stopWalking();
        pointerId = null;
        stick.classList.remove('joystick--active');
        stick.style.left = stick.style.top = '';
        knob.style.transform = '';
    };

    const step = () => {
        if (screen.hidden) { release(); return; } // e.g. died with the thumb still down
        sendKey(held);
        const running = performance.now() - walkingSince >= RUN_AFTER_MS;
        stepTimer = setTimeout(step, running ? RUN_INTERVAL_MS : WALK_INTERVAL_MS);
    };

    // Steps as soon as the stick is pushed. Turning carries on at the same pace; only stopping starts it slow again.
    const walk = (key) => {
        if (key === held) return;
        if (held === null) walkingSince = performance.now();
        stopWalking();
        if (key === null) return;
        held = key;
        step();
    };

    screen.addEventListener('pointerdown', (e) => {
        if (!document.body.classList.contains('is-mobile') || pointerId !== null) return;
        if (e.clientX > window.innerWidth / 2 || e.target.closest('button, input, .hud, .panel')) return;
        e.preventDefault();
        pointerId = e.pointerId;
        originX = e.clientX;
        originY = e.clientY;
        stick.style.left = originX + 'px';
        stick.style.top = originY + 'px';
        stick.classList.add('joystick--active');
    });

    // On the window, so a thumb that wanders off the screen it started on is still followed.
    window.addEventListener('pointermove', (e) => {
        if (e.pointerId !== pointerId) return;
        const radius = stick.offsetWidth / 2;
        let dx = e.clientX - originX;
        let dy = e.clientY - originY;
        const distance = Math.hypot(dx, dy);
        if (distance > radius) {
            // The stick is dragged along behind the thumb, so turning back never takes a long swipe.
            const excess = (distance - radius) / distance;
            originX += dx * excess;
            originY += dy * excess;
            dx -= dx * excess;
            dy -= dy * excess;
            stick.style.left = originX + 'px';
            stick.style.top = originY + 'px';
        }
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
        walk(direction(dx, dy, radius, held));
    });

    for (const type of ['pointerup', 'pointercancel']) {
        window.addEventListener(type, (e) => {
            if (e.pointerId === pointerId) release();
        });
    }
    window.addEventListener('blur', release);
    screen.addEventListener('contextmenu', (e) => {
        if (pointerId !== null) e.preventDefault();
    });
}
