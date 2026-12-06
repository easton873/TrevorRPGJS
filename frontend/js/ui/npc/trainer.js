import { byId } from '../dom.js';
import { closeNpcScreen, getPlayer, openNpcScreen } from './session.js';

const HEALTH_COST = 10;
const MANA_COST = 10;
const REGEN_COST = 50;

const healthView = byId('trainerCurrHealth');
const manaView = byId('trainerCurrMana');
const regenView = byId('trainerCurrRegen');
const goldView = byId('trainerGold');

const healthBtn = byId('trainerHealthUpgradeBtn');
const manaBtn = byId('trainerManaUpgradeBtn');
const regenBtn = byId('trainerRegenUpgradeBtn');

function refresh() {
    const player = getPlayer();
    goldView.textContent = player.gold;
    healthView.textContent = player.totalHp;
    manaView.textContent = player.totalMana;
    regenView.textContent = player.manaRecharge;

    byId('trainerHealthCost').textContent = HEALTH_COST;
    byId('trainerManaCost').textContent = MANA_COST;
    byId('trainerRegenCost').textContent = REGEN_COST;

    healthBtn.disabled = player.gold < HEALTH_COST;
    manaBtn.disabled = player.gold < MANA_COST;
    regenBtn.disabled = player.gold < REGEN_COST;
}

function increaseHealth() {
    const player = getPlayer();
    if (player.gold >= HEALTH_COST) {
        player.gold -= HEALTH_COST;
        player.totalHp += 1;
        player.hp += 1;
        refresh();
    }
}

function increaseMana() {
    const player = getPlayer();
    if (player.gold >= MANA_COST) {
        player.gold -= MANA_COST;
        player.totalMana += 1;
        player.mana += 1;
        refresh();
    }
}

function increaseRegen() {
    const player = getPlayer();
    if (player.gold >= REGEN_COST) {
        player.gold -= REGEN_COST;
        player.manaRecharge += .1;
        player.manaRecharge = Math.round(player.manaRecharge * 10) / 10;
        refresh();
    }
}

export function initTrainer() {
    byId('trainerDoneBtn').addEventListener('click', closeNpcScreen);
    healthBtn.addEventListener('click', increaseHealth);
    manaBtn.addEventListener('click', increaseMana);
    regenBtn.addEventListener('click', increaseRegen);
}

export function openTrainer() {
    openNpcScreen('trainer');
    refresh();
}
