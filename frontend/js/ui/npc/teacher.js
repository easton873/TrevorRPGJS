import { fetchStatic } from '../../net/static-data.js';
import { byId, el } from '../dom.js';
import { closeNpcScreen, getPlayer, openNpcScreen } from './session.js';

const moveList = byId('moveDiv');
const goldView = byId('teacherGold');

let rows = []; // { move, button }

function refresh() {
    const player = getPlayer();
    goldView.textContent = player.gold;
    rows.forEach(({ move, button }) => {
        const owned = !!player.moves[move.name];
        button.textContent = owned ? "Owned" : "Purchase";
        button.disabled = owned || player.gold < move.price;
    });
}

function buy(move) {
    const player = getPlayer();
    if (player.gold >= move.price) {
        player.gold -= move.price;
        player.moves[move.name] = move;
    }
    refresh();
}

function createRow(move) {
    const button = el('button', { class: 'btn btn--sm', type: 'button', onclick: () => buy(move) });
    rows.push({ move, button });
    return el('li', { class: 'shop-row' }, [
        el('span', { class: 'shop-row__name', text: move.name }),
        el('span', { class: 'shop-row__cost', text: move.price + " gold" }),
        button,
    ]);
}

function close() {
    openCount++; // cancel any load still in flight
    moveList.replaceChildren();
    rows = [];
    closeNpcScreen();
}

export function initTeacher() {
    byId('teacherDoneBtn').addEventListener('click', close);
}

let openCount = 0; // lets a slow response notice the screen was closed meanwhile

export async function openTeacher() {
    const thisOpen = ++openCount;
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
    refresh();
}
