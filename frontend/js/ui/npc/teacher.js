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
    moveList.replaceChildren();
    rows = [];
    closeNpcScreen();
}

export function initTeacher() {
    byId('teacherDoneBtn').addEventListener('click', close);
}

export function openTeacher() {
    openNpcScreen('teacher');
    const moves = getPlayer().npc.moves;
    for (const key in moves) {
        moveList.append(createRow(moves[key]));
    }
    refresh();
}
