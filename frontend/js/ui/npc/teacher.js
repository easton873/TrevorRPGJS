import { PLAYER_CLASSES } from '../../config.js';
import { ALL, classFilterOptions, matchesClassFilter } from '../class-filter.js';
import { fetchStatic } from '../../net/static-data.js';
import { byId, el } from '../dom.js';
import { startRearranging, stopRearranging } from '../inventory.js';
import { act, closeNpcScreen, getPlayer, openNpcScreen } from './session.js';

const moveList = byId('moveDiv');
const goldView = byId('teacherGold');
const savingsView = byId('teacherSavings');

const views = { menu: byId('teacherMenu'), shop: byId('teacherShop'), rearrange: byId('teacherRearrange') };
const backBtn = byId('teacherBackBtn');

const classFilter = byId('teacherClassFilter');

let rows = []; // { move, button, item, cost }

// A spell tagged with the player's own class costs half (rounded up). No tags = misc, no discount.
function priceFor(move) {
    const player = getPlayer();
    const discounted = player && (move.classes || []).includes(player.playerClass);
    return discounted ? Math.ceil(move.price / 2) : move.price;
}

function classLabels(move) {
    const tags = move.classes || [];
    const labels = tags.length
        ? tags.map((id) => (PLAYER_CLASSES.find((c) => c.id === id) || {}).label).filter(Boolean).join(", ")
        : "Misc";
    return move.prerequisite ? labels + " \u00b7 needs " + move.prerequisite : labels;
}

function matchesFilter(move) {
    return matchesClassFilter(move, classFilter.value);
}

function applyFilter() {
    rows.forEach(({ move, item }) => { item.hidden = !matchesFilter(move); });
}

function fillFilter() {
    classFilter.replaceChildren(...classFilterOptions().map(([value, text]) => el('option', { value, text })));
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
    if (startRearranging()) showView('rearrange');
}

function back() {
    stopRearranging();
    showView('menu');
}

function refresh() {
    const player = getPlayer();
    goldView.textContent = player.gold;
    savingsView.textContent = player.savings;
    rows.forEach(({ move, button, cost }) => {
        const owned = !!player.moves[move.name];
        const price = priceFor(move);
        cost.replaceChildren(...(price < move.price ? [el('span', { class: 'shop-row__was', text: String(move.price) })] : []), price + " gold");
        const locked = !owned && !!move.prerequisite && !player.moves[move.prerequisite];
        button.textContent = owned ? "Owned" : locked ? "Locked" : "Purchase";
        button.disabled = owned || locked || player.gold + player.savings < price; // savings can pay too
    });
}

// The server checks the price and the gold and does the real purchase, then sends the player back.
function buy(move) {
    act('buySpell', move.name);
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
    // the shop starts on the player's own class (rearranging has its own filter, which starts on all spells)
    const player = getPlayer();
    classFilter.value = String(player && player.playerClass);
    if (classFilter.value !== String(player && player.playerClass)) classFilter.value = ALL;
    openNpcScreen('teacher', refresh);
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
