import { byId, el } from '../dom.js';
import { act, closeNpcScreen, getPlayer, openNpcScreen } from './session.js';

const bankerDiv = byId('bankerDiv');
const goldView = byId('bankerGold');
const savingsView = byId('bankerSavings');

function refresh() {
    const player = getPlayer();
    goldView.textContent = player.gold;
    savingsView.textContent = player.savings;
}

function createControls() {
    const amountInput = el('input', {
        class: 'input', type: 'number', min: 0, placeholder: 'Amount', 'aria-label': 'Amount',
    });
    const amount = () => parseInt(amountInput.value);

    const deposit = () => { if (amount() > 0) act('deposit', amount()); };
    const withdraw = () => { if (amount() > 0) act('withdraw', amount()); };
    const depositAll = () => act('depositAll');
    const withdrawAll = () => act('withdrawAll');

    const button = (text, onclick) => el('button', { class: 'btn btn--sm', type: 'button', text, onclick });

    bankerDiv.append(
        amountInput,
        el('div', { class: 'bank-actions__row' }, [button('Deposit', deposit), button('Withdraw', withdraw)]),
        el('div', { class: 'bank-actions__row' }, [button('Deposit All', depositAll), button('Withdraw All', withdrawAll)]),
    );
}

function close() {
    bankerDiv.replaceChildren();
    closeNpcScreen();
}

export function initBanker() {
    byId('bankerDoneBtn').addEventListener('click', close);
}

export function openBanker() {
    openNpcScreen('banker', refresh);
    createControls();
    refresh();
}
