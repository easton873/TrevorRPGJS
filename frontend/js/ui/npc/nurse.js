import { byId, el } from '../dom.js';
import { act, closeNpcScreen, getPlayer, openNpcScreen } from './session.js';

const list = byId('nurseList');
const goldView = byId('nurseGold');
const savingsView = byId('nurseSavings');
const healAllBtn = byId('nurseHealAllBtn');

const healLabel = (cost) => 'Heal for ' + cost + ' gold';

// One row per person the nurse can heal: you first, then each party member (fallen ones too).
function row(name, healthText, cost, canHeal, label, who) {
    const button = el('button', {
        class: 'btn btn--sm', type: 'button', text: label, disabled: !canHeal,
        onclick: () => act('heal', who),
    });
    return el('div', { class: 'heal-row' }, [
        el('div', {}, [el('div', { class: 'heal-row__name', text: name }), el('div', { class: 'heal-row__health', text: healthText })]),
        button,
    ]);
}

function refresh() {
    const player = getPlayer();
    const offer = player.nurse;
    goldView.textContent = player.gold;
    savingsView.textContent = player.savings;

    const rows = [];
    // gold buys some healing even when it can't pay in full, so only no money (or nothing to heal) disables a button
    const canPay = player.gold + player.savings > 0;
    rows.push(row('You', offer.self.hp + ' / ' + offer.self.totalHp, offer.self.cost,
        canPay && offer.self.hp < offer.self.totalHp, healLabel(offer.self.cost), 'self'));
    offer.members.forEach((member, i) => {
        const health = member.fallen ? 'Fallen' : member.hp + ' / ' + member.totalHp;
        const label = member.fallen ? 'Revive for ' + member.cost + ' gold' : healLabel(member.cost);
        rows.push(row(member.name, health, member.cost, canPay && member.hp < member.totalHp, label, i));
    });
    list.replaceChildren(...rows);

    healAllBtn.textContent = 'Heal all for ' + offer.all + ' gold';
    healAllBtn.disabled = !canPay || (offer.self.hp >= offer.self.totalHp && offer.members.every((m) => m.hp >= m.totalHp));
}

export function initNurse() {
    byId('nurseDoneBtn').addEventListener('click', closeNpcScreen);
    healAllBtn.addEventListener('click', () => act('healAll'));
}

export function openNurse() {
    openNpcScreen('nurse', refresh);
    refresh();
}
