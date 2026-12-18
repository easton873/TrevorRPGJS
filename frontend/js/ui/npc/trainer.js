import { byId } from '../dom.js';
import { act, closeNpcScreen, getPlayer, openNpcScreen } from './session.js';

const HEALTH_COST = 10;
const MANA_COST = 10;
const REGEN_COST = 50;
const MAX_PARTY_CAP = 10; // matches the server

const healthView = byId('trainerCurrHealth');
const manaView = byId('trainerCurrMana');
const regenView = byId('trainerCurrRegen');
const partyView = byId('trainerCurrParty');
const goldView = byId('trainerGold');

const healthBtn = byId('trainerHealthUpgradeBtn');
const manaBtn = byId('trainerManaUpgradeBtn');
const regenBtn = byId('trainerRegenUpgradeBtn');
const partyBtn = byId('trainerPartyUpgradeBtn');

function refresh() {
    const player = getPlayer();
    goldView.textContent = player.gold;
    healthView.textContent = player.totalHp;
    manaView.textContent = player.totalMana;
    regenView.textContent = player.manaRecharge;

    byId('trainerHealthCost').textContent = HEALTH_COST;
    byId('trainerManaCost').textContent = MANA_COST;
    byId('trainerRegenCost').textContent = REGEN_COST;

    partyView.textContent = player.partyCap;
    const maxedParty = player.partyCap >= MAX_PARTY_CAP;
    byId('trainerPartyCost').textContent = maxedParty ? '-' : player.partyCapCost;
    partyBtn.disabled = maxedParty || player.gold < player.partyCapCost;

    healthBtn.disabled = player.gold < HEALTH_COST;
    manaBtn.disabled = player.gold < MANA_COST;
    regenBtn.disabled = player.gold < REGEN_COST;
}

export function initTrainer() {
    byId('trainerDoneBtn').addEventListener('click', closeNpcScreen);
    healthBtn.addEventListener('click', () => act('trainHealth'));
    manaBtn.addEventListener('click', () => act('trainMana'));
    regenBtn.addEventListener('click', () => act('trainRegen'));
    partyBtn.addEventListener('click', () => act('trainParty'));
}

export function openTrainer() {
    openNpcScreen('trainer', refresh);
    refresh();
}
