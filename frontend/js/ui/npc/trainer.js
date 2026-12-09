import { byId } from '../dom.js';
import { act, closeNpcScreen, getPlayer, openNpcScreen } from './session.js';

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

export function initTrainer() {
    byId('trainerDoneBtn').addEventListener('click', closeNpcScreen);
    healthBtn.addEventListener('click', () => act('trainHealth'));
    manaBtn.addEventListener('click', () => act('trainMana'));
    regenBtn.addEventListener('click', () => act('trainRegen'));
}

export function openTrainer() {
    openNpcScreen('trainer', refresh);
    refresh();
}
