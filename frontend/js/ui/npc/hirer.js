import { fetchStatic } from '../../net/static-data.js';
import { byId, el } from '../dom.js';
import { act, closeNpcScreen, getPlayer, isNpcScreenOpen, openNpcScreen } from './session.js';

const hireList = byId('hirerList');
const goldView = byId('hirerGold');
const partyView = byId('hirerParty');
const manageList = byId('hirerManage');
const views = { menu: byId('hirerMenu'), hire: hireList, manage: manageList };
const backBtn = byId('hirerBackBtn');

let hires = null; // what the hirer sells, from the server
let rows = [];    // { hire, button }

// The hirer offers two things: hiring, and choosing which of your hires are in your party.
function showView(name) {
    for (const [viewName, node] of Object.entries(views)) {
        node.hidden = viewName !== name;
    }
    backBtn.hidden = name === 'menu';
}

function memberRow(member, label, disabled, action, index) {
    const button = el('button', {
        class: 'btn btn--sm', type: 'button', text: label, disabled,
        onclick: () => act(action, index),
    });
    const health = member.hp > 0 ? member.hp + ' / ' + member.totalHp + ' HP' : 'Fallen';
    return el('div', { class: 'heal-row' }, [
        el('div', {}, [el('div', { class: 'heal-row__name', text: member.name }), el('div', { class: 'heal-row__health', text: health })]),
        button,
    ]);
}

function section(title, rows, emptyText) {
    return [
        el('div', { class: 'hire__name', text: title }),
        ...(rows.length ? rows : [el('div', { class: 'hire__stats', text: emptyText })]),
    ];
}

function refresh() {
    const player = getPlayer();
    const { party, bench } = player.manage;
    const full = party.length >= player.partyCap; // fallen members still take a place
    const funds = player.gold + player.savings; // savings can pay too, so it is all one amount here
    goldView.textContent = funds;
    partyView.textContent = party.length + " / " + player.partyCap;
    rows.forEach(({ hire, row, button }) => {
        row.hidden = !player.forSale.includes(hire.name); // the rest come with later bosses
        button.disabled = funds < hire.cost;
        // with a full party they wait in your pool: say so, as nothing else on this view will change
        button.textContent = 'Hire for ' + hire.cost + (full ? ' (to pool)' : '');
    });
    manageList.replaceChildren(
        ...section('In your party', party.map((m, i) => memberRow(m, 'Remove', false, 'benchMember', i)), 'Nobody yet.'),
        ...section('Waiting', bench.map((m, i) => memberRow(m, 'Add', full, 'equipMember', i)), 'Nobody is waiting.'),
    );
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
    byId('hirerHireBtn').addEventListener('click', () => showView('hire'));
    byId('hirerManageBtn').addEventListener('click', () => showView('manage'));
    backBtn.addEventListener('click', () => showView('menu'));
}

export async function openHirer() {
    try {
        hires = await fetchStatic('hires');
    } catch (error) {
        closeNpcScreen();
        return;
    }
    if (!getPlayer() || isNpcScreenOpen()) return; // closed, or already opened, while loading
    showView('menu');
    openNpcScreen('hirer', refresh);
    createRows();
    refresh();
}
