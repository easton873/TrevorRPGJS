import { fetchStatic } from '../../net/static-data.js';
import { byId, el } from '../dom.js';
import { act, closeNpcScreen, getPlayer, isNpcScreenOpen, openNpcScreen } from './session.js';

const hireList = byId('hirerList');
const goldView = byId('hirerGold');
const partyView = byId('hirerParty');

let hires = null; // what the hirer sells, from the server
let rows = [];    // { hire, button }

function refresh() {
    const player = getPlayer();
    goldView.textContent = player.gold;
    // fallen members still count: they come back when you reach a safe place
    partyView.textContent = player.roster.length + " / " + getPlayer().partyCap;
    const full = player.roster.length >= getPlayer().partyCap;
    rows.forEach(({ hire, row, button }) => {
        row.hidden = !player.forSale.includes(hire.name); // the rest come with later bosses
        button.disabled = full || player.gold < hire.cost;
    });
}

function createRows() {
    rows = Object.values(hires).map((hire) => {
        const button = el('button', {
            class: 'btn btn--sm', type: 'button', text: 'Hire for ' + hire.cost,
            onclick: () => act('hire', hire.name),
        });
        const does = hire.runner
            ? "doesn't fight \u00b7 takes your gold to the bank when you tell him to"
            : hire.damage + " damage \u00b7 fights enemies within " + hire.range + " squares of you";
        const stats = hire.hp + " HP \u00b7 " + does;
        const row = el('div', { class: 'hire' }, [
            el('div', {}, [el('div', { class: 'hire__name', text: hire.name }), el('div', { class: 'hire__stats', text: stats })]),
            button,
        ]);
        hireList.append(row);
        return { hire, row, button };
    });
}

function close() {
    hireList.replaceChildren();
    closeNpcScreen();
}

export function initHirer() {
    byId('hirerDoneBtn').addEventListener('click', close);
}

export async function openHirer() {
    try {
        hires = await fetchStatic('hires');
    } catch (error) {
        closeNpcScreen();
        return;
    }
    if (!getPlayer() || isNpcScreenOpen()) return; // closed, or already opened, while loading
    openNpcScreen('hirer', refresh);
    createRows();
    refresh();
}
