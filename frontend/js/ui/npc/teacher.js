import { fetchStatic } from '../../net/static-data.js';
import { socket } from '../../net/socket.js';
import { byId, el } from '../dom.js';
import { startRearranging, stopRearranging } from '../inventory.js';
import { closeNpcScreen, getPlayer, openNpcScreen } from './session.js';

const moveList = byId('moveDiv');
const goldView = byId('teacherGold');

const views = { menu: byId('teacherMenu'), shop: byId('teacherShop'), rearrange: byId('teacherRearrange') };
const backBtn = byId('teacherBackBtn');

let rows = []; // { move, button }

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
}

let openCount = 0; // lets a slow response notice the screen was closed meanwhile

export async function openTeacher() {
    const thisOpen = ++openCount;
    showView('menu');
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
