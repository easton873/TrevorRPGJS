// The nurse has no screen: pressing 'h' makes the server heal you. This only prices the offer.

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
