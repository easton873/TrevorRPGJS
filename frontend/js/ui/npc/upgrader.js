import { DOWN, UP } from '../../config.js';
import { byId, el } from '../dom.js';
import { closeNpcScreen, getPlayer, openNpcScreen } from './session.js';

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

function applyUpgrade(move, upgrade) {
    if (!canUpgrade(move, upgrade)) return;
    const { amount } = limits(upgrade);
    if (upgrade.direction == UP) {
        move[upgrade.attribute] += amount;
    } else {
        move[upgrade.attribute] -= amount;
    }
    move.skillPoints -= 1;
    upgrade.tier += 1;
    move[upgrade.attribute] = Math.round(move[upgrade.attribute] * 10) / 10;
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
    (move.upgrades || []).forEach((upgrade) => {
        const current = el('span', { class: 'shop-row__value' });
        const button = el('button', {
            class: 'btn btn--sm', type: 'button', text: 'Upgrade',
            onclick: () => { applyUpgrade(move, upgrade); refresh(); },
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

export function openUpgrader() {
    openNpcScreen('upgrader');
    const player = getPlayer();
    goldView.textContent = player.gold;
    const moves = player.moves;
    for (const key in moves) {
        upgradeList.append(createMoveCard(moves[key]));
    }
}
