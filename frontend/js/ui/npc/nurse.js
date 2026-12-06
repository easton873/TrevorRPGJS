import { commitPlayer, getPlayer } from './session.js';

// The nurse has no screen: pressing 'h' heals instantly.

function moneyToHealth(money) {
    return Math.pow(money, 2);
}

function calcHealthToHeal(player) {
    return player.totalHp - player.hp;
}

function calcHealCost(health) {
    return Math.floor(Math.sqrt(health));
}

export function nurseText(player) {
    return "Press 'h' to heal for " +
        calcHealCost(calcHealthToHeal(player)) +
        " Gold";
}

export function nurseHeal() {
    const player = getPlayer();
    const goldCost = calcHealCost(calcHealthToHeal(player));
    if (player.gold >= goldCost) {
        player.hp = player.totalHp;
        player.gold -= goldCost;
    }
    else {
        player.hp += moneyToHealth(player.gold);
        player.gold = 0;
    }
    commitPlayer();
}
