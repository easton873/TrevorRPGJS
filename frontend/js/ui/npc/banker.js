import { byId, el } from '../dom.js';
import { closeNpcScreen, getPlayer, openNpcScreen } from './session.js';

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

    const deposit = () => {
        const player = getPlayer();
        const money = amount();
        if (money > 0 && player.gold >= money) {
            player.gold -= money;
            player.savings += money;
        }
        refresh();
    };
    const withdraw = () => {
        const player = getPlayer();
        const money = amount();
        if (money > 0 && player.savings >= money) {
            player.savings -= money;
            player.gold += money;
        }
        refresh();
    };
    const depositAll = () => {
        const player = getPlayer();
        player.savings += player.gold;
        player.gold = 0;
        refresh();
    };
    const withdrawAll = () => {
        const player = getPlayer();
        player.gold += player.savings;
        player.savings = 0;
        refresh();
    };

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
    openNpcScreen('banker');
    createControls();
    refresh();
}
