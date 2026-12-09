import { PLAYER_CLASSES } from '../../config.js';
import { fetchStatic } from '../../net/static-data.js';
import { socket } from '../../net/socket.js';
import { byId, el } from '../dom.js';
import { startRearranging, stopRearranging } from '../inventory.js';
import { closeNpcScreen, getPlayer, openNpcScreen } from './session.js';

const moveList = byId('moveDiv');
const goldView = byId('teacherGold');

const views = { menu: byId('teacherMenu'), shop: byId('teacherShop'), rearrange: byId('teacherRearrange') };
const backBtn = byId('teacherBackBtn');

const classFilter = byId('teacherClassFilter');
const ALL = 'all';
const MISC = 'misc';

let rows = []; // { move, button, item, cost }

// A spell tagged with the player's own class costs half (rounded up). No tags = misc, no discount.
function priceFor(move) {
    const player = getPlayer();
    const discounted = player && (move.classes || []).includes(player.playerClass);
    return discounted ? Math.ceil(move.price / 2) : move.price;
}

function classLabels(move) {
    const tags = move.classes || [];
    if (!tags.length) return "Misc";
    return tags.map((id) => (PLAYER_CLASSES.find((c) => c.id === id) || {}).label).filter(Boolean).join(", ");
}

function matchesFilter(move) {
    const choice = classFilter.value;
    if (choice === ALL) return true;
    const tags = move.classes || [];
    return choice === MISC ? tags.length === 0 : tags.includes(parseInt(choice));
}

function applyFilter() {
    rows.forEach(({ move, item }) => { item.hidden = !matchesFilter(move); });
}

function fillFilter() {
    const options = [[ALL, "All spells"], ...PLAYER_CLASSES.map((c) => [String(c.id), c.label]), [MISC, "Misc"]];
    classFilter.replaceChildren(...options.map(([value, text]) => el('option', { value, text })));
    classFilter.value = ALL;
}

// The teacher offers two things: buying spells, and rearranging the ones you own.
function showView(name) {
    for (const [viewName, node] of Object.entries(views)) {
        node.hidden = viewName !== name;
    }
    backBtn.hidden = name === 'menu';
}

function openRearrange() {
    // Spells bought so far are only on our local copy of the player. Send them now so
    // the server owns (and auto-equips) them before they show up in the rearrange view.
    socket.emit('upgrade', getPlayer());
    if (startRearranging()) showView('rearrange');
}

function back() {
    stopRearranging();
    showView('menu');
}

function refresh() {
    const player = getPlayer();
    goldView.textContent = player.gold;
    rows.forEach(({ move, button, cost }) => {
        const owned = !!player.moves[move.name];
        const price = priceFor(move);
        cost.replaceChildren(...(price < move.price ? [el('span', { class: 'shop-row__was', text: String(move.price) })] : []), price + " gold");
        button.textContent = owned ? "Owned" : "Purchase";
        button.disabled = owned || player.gold < price;
    });
}

function buy(move) {
    const player = getPlayer();
    const price = priceFor(move);
    if (player.gold >= price) {
        player.gold -= price;
        player.moves[move.name] = move;
    }
    refresh();
}

function createRow(move) {
    const button = el('button', { class: 'btn btn--sm', type: 'button', onclick: () => buy(move) });
    const cost = el('span', { class: 'shop-row__cost' });
    const item = el('li', { class: 'shop-row' }, [
        el('span', { class: 'shop-row__name' }, [
            move.name,
            el('div', { class: 'shop-row__classes', text: classLabels(move) }),
        ]),
        cost,
        button,
    ]);
    rows.push({ move, button, item, cost });
    return item;
}

function close() {
    openCount++; // cancel any load still in flight
    stopRearranging();
    moveList.replaceChildren();
    rows = [];
    showView('menu');
    closeNpcScreen();
}

export function initTeacher() {
    byId('teacherDoneBtn').addEventListener('click', close);
    byId('teacherBuyBtn').addEventListener('click', () => showView('shop'));
    byId('teacherRearrangeBtn').addEventListener('click', openRearrange);
    backBtn.addEventListener('click', back);
    fillFilter();
    classFilter.addEventListener('change', applyFilter);
}

let openCount = 0; // lets a slow response notice the screen was closed meanwhile

export async function openTeacher() {
    const thisOpen = ++openCount;
    showView('menu');
    classFilter.value = ALL;
    openNpcScreen('teacher');
    refresh(); // shows gold straight away
    let moves;
    try {
        moves = await fetchStatic('teacherMoves');
    } catch (e) {
        if (thisOpen === openCount) {
            moveList.replaceChildren(el('li', { class: 'shop-row', text: "The teacher isn't available right now." }));
        }
        return;
    }
    if (thisOpen !== openCount || !getPlayer()) return; // screen was closed while loading
    for (const key in moves) {
        moveList.append(createRow(moves[key]));
    }
    applyFilter();
    refresh();
}
