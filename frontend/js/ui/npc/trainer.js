import { byId } from '../dom.js';
import { act, closeNpcScreen, getPlayer, openNpcScreen } from './session.js';

const MAX_PARTY_CAP = 10; // matches the server

const healthView = byId('trainerCurrHealth');
const manaView = byId('trainerCurrMana');
const regenView = byId('trainerCurrRegen');
const partyView = byId('trainerCurrParty');
const pointsView = byId('trainerPoints');

const healthBtn = byId('trainerHealthUpgradeBtn');
const manaBtn = byId('trainerManaUpgradeBtn');
const regenBtn = byId('trainerRegenUpgradeBtn');
const partyBtn = byId('trainerPartyUpgradeBtn');
const respecBtn = byId('trainerRespecBtn');

// Every upgrade costs one skill point (earned by levelling up); how much it adds depends on the class,
// which the server sends as player.training.
function refresh() {
    const player = getPlayer();
    const gain = player.training;
    pointsView.textContent = player.skillPoints;
    healthView.textContent = player.totalHp;
    manaView.textContent = player.totalMana;
    regenView.textContent = player.manaRecharge;
    partyView.textContent = player.partyCap;

    byId('trainerHealthGain').textContent = gain.health;
    byId('trainerManaGain').textContent = gain.mana;
    byId('trainerRegenGain').textContent = gain.regen;
    byId('trainerPartyGain').textContent = gain.party;

    const noPoints = !(player.skillPoints >= 1);
    healthBtn.disabled = noPoints;
    manaBtn.disabled = noPoints;
    regenBtn.disabled = noPoints;
    partyBtn.disabled = noPoints || player.partyCap >= MAX_PARTY_CAP;
    respecBtn.disabled = !player.canRespec;
}

export function initTrainer() {
    byId('trainerDoneBtn').addEventListener('click', closeNpcScreen);
    healthBtn.addEventListener('click', () => act('trainHealth'));
    manaBtn.addEventListener('click', () => act('trainMana'));
    regenBtn.addEventListener('click', () => act('trainRegen'));
    partyBtn.addEventListener('click', () => act('trainParty'));
    respecBtn.addEventListener('click', () => act('respecTraining'));
}

export function openTrainer() {
    openNpcScreen('trainer', refresh);
    refresh();
}
