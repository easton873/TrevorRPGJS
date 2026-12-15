import { DOWN, UP } from '../../config.js';
import { byId, el } from '../dom.js';
import { upgradableMoves } from './upgrade-order.js';
import { act, closeNpcScreen, getPlayer, openNpcScreen } from './session.js';

const upgradeList = byId('upgradeDiv');
const goldView = byId('upgraderGold');

/** How far an upgrade may go, and how much each purchase changes it. */
function limits(upgrade) {
    let max = 10000; // default if there is no max
    if (upgrade.direction == DOWN) {
        max *= -1; // flip it to negative if it upgrades down
    }
    let amount = 1; // default amount
    if (upgrade.max) {
        max = upgrade.max;
    }
    if (upgrade.amount) {
        amount = upgrade.amount;
    }
    return { max, amount };
}

function canUpgrade(move, upgrade) {
    if (move.skillPoints <= 0) return false;
    const { max } = limits(upgrade);
    if (upgrade.direction == UP) return move[upgrade.attribute] < max;
    if (upgrade.direction == DOWN) return move[upgrade.attribute] > max;
    return false;
}

function createMoveCard(move) {
    const points = el('span', { class: 'upgrade-card__points' });
    const rows = [];

    function refresh() {
        points.textContent = "Skill Points: " + move.skillPoints;
        rows.forEach(({ upgrade, current, button }) => {
            current.textContent = Math.abs(move[upgrade.attribute]);
            button.disabled = !canUpgrade(move, upgrade);
        });
    }

    const list = el('ul', { class: 'upgrade-card__list' });
    (move.upgrades || []).forEach((upgrade, index) => {
        const current = el('span', { class: 'shop-row__value' });
        const button = el('button', {
            class: 'btn btn--sm', type: 'button', text: 'Upgrade',
            onclick: () => act('upgradeMove', move.name, index),
        });
        rows.push({ upgrade, current, button });
        list.append(el('li', { class: 'shop-row' }, [
            el('span', { class: 'shop-row__name', text: upgrade.attribute.replace(/([A-Z])/g, ' $1').toUpperCase() }),
            current,
            button,
        ]));
    });

    refresh();
    return el('section', { class: 'upgrade-card' }, [
        el('header', { class: 'upgrade-card__header' }, [
            el('h3', { class: 'upgrade-card__name', text: move.name }),
            points,
            el('button', {
                class: 'btn btn--sm', type: 'button', text: 'Respec',
                title: 'Take back every upgrade on this spell and get its skill points back',
                onclick: () => act('respecMove', move.name),
            }),
        ]),
        list,
    ]);
}

function close() {
    upgradeList.replaceChildren();
    closeNpcScreen();
}

export function initUpgrader() {
    byId('upgraderDoneBtn').addEventListener('click', close);
}

// Spell order, fixed when the screen opens so cards don't jump around as skill points are spent.
let order = [];

// Draws a card for each spell in the fixed order from the newest copy of the player.
function render() {
    const player = getPlayer();
    goldView.textContent = player.gold;
    const cards = order.filter((name) => player.moves[name]).map((name) => createMoveCard(player.moves[name]));
    upgradeList.replaceChildren(...cards);
}

export function openUpgrader() {
    order = upgradableMoves(getPlayer()).map((move) => move.name);
    openNpcScreen('upgrader', render);
    render();
}
