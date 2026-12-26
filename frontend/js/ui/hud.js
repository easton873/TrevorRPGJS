import { byId, el, setMeter } from './dom.js';
import { keyLabel } from './hotbar.js';
import { effectLabels } from './effects.js';
import { FRAME_RATE } from '../config.js';

const playerInfo = byId('playerInfo');
const levelBar = byId('levelBar');
const healthBar = byId('healthBar');
const manaBar = byId('manaBar');
const goldNum = byId('goldNum');
const moveView = byId('moveView');
const prompt = byId('currentText');
const currentSpell = byId('currentSpell');
const currentSpellName = byId('currentSpellName');
const currentSpellPoints = byId('currentSpellPoints');
const effectList = byId('effectList');

// ---- Context prompt ("Press 'h' to talk to the trainer") ----

let promptText = "";

export function setPrompt(text) {
    if (text === promptText) return;
    promptText = text;
    prompt.textContent = text;
    prompt.hidden = !text;
}

// ---- Steering a scout ----
// Also says how your own body is doing: it is off screen, and can still be hurt.

const scoutBar = byId('scoutBar');
const scoutStatus = byId('scoutStatus');

export function renderScout(player) {
    const scout = player.scout;
    scoutBar.hidden = !scout;
    if (!scout) return;
    const seconds = Math.ceil(scout.duration / FRAME_RATE);
    const text = "Scout " + seconds + "s · Your health " + player.hp + "/" + player.totalHp;
    if (scoutStatus.textContent !== text) scoutStatus.textContent = text;
}

// ---- Player stats ----

export function drawPlayerDisplay(player) {
    playerInfo.textContent = player.name + " | Level " + player.level + (player.skillPoints > 0 ? " | " + player.skillPoints + " skill points" : "");
    setMeter(levelBar, player.xp, player.nextLevel, "XP " + player.xp + " / " + player.nextLevel);
    setMeter(healthBar, player.hp, player.totalHp, player.hp + " / " + player.totalHp);
    const mana = Math.floor(player.mana * 10) / 10;
    setMeter(manaBar, player.mana, player.totalMana, mana + " / " + player.totalMana);
    goldNum.textContent = player.gold;
}

// ---- Active effects ----
// One line per kind of effect, however many hits of it are active. Only redrawn when the list changes.

let shownEffects = "";

export function renderEffects(player) {
    const labels = effectLabels(player.effects);
    const key = labels.join("|");
    if (key === shownEffects) return;
    shownEffects = key;
    effectList.replaceChildren(...labels.map((label) => el('li', { class: 'effects__item', text: label })));
    effectList.hidden = labels.length === 0;
}

// ---- Move list ----
// Rows are created once per move and updated in place (this runs every frame).

const moveRows = new Map();

function createMoveRow() {
    const name = el('span', { class: 'move-card__name' });
    const meta = el('span', { class: 'move-card__meta' });
    const meter = el('div', { class: 'meter meter--move meter--thin' }, [
        el('div', { class: 'meter__fill' }),
        el('span', { class: 'meter__text' }),
    ]);
    const root = el('div', { class: 'move-card' }, [
        el('div', { class: 'move-card__top' }, [name, meta]),
        meter,
    ]);
    return { root, name, meta, meter };
}

// Only equipped spells are listed, in hot key order (1-9, then 0).
export function renderMoves(player) {
    const slots = [];
    (player.hotbar || []).forEach((name, slot) => {
        if (name && player.moves[name]) slots.push({ name, slot });
    });

    for (const [name, row] of moveRows) {
        if (!slots.some((entry) => entry.name === name)) {
            row.root.remove();
            moveRows.delete(name);
        }
    }

    // Compact "current spell" badge for the mobile layout.
    const active = slots.find((entry) => entry.name === player.currentMove);
    const badgeText = active ? keyLabel(active.slot) + ": " + active.name : "";
    if (currentSpellName.textContent !== badgeText) currentSpellName.textContent = badgeText;
    currentSpell.hidden = !active;
    // unspent skill points of that spell, in a little circle that only shows when there are some
    const points = active ? player.moves[active.name].skillPoints : 0;
    currentSpellPoints.hidden = !(points > 0);
    if (points > 0 && currentSpellPoints.textContent !== String(points)) currentSpellPoints.textContent = points;

    slots.forEach(({ name, slot }, index) => {
        const move = player.moves[name];
        let row = moveRows.get(name);
        if (!row) {
            row = createMoveRow();
            moveRows.set(name, row);
        }
        if (moveView.children[index] !== row.root) {
            moveView.insertBefore(row.root, moveView.children[index] || null);
        }
        row.root.classList.toggle('is-current', move.name == player.currentMove);
        row.name.textContent = keyLabel(slot) + ": " + move.name;
        row.meta.textContent = "Lv " + move.level + " · " + move.skillPoints + " SP";
        setMeter(row.meter, move.xp - move.last, move.nextLevel - move.last, move.xp + "/" + move.nextLevel);
    });
}
