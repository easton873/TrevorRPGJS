// What an enemy's death pays out: gold and experience, the same amount of each, to every player in the room.
// Experience levels the player up (the bar in the corner), and each level is a skill point to spend at the trainer.

const { xpNeeded } = require('./moves.js');

module.exports = {
    payPlayers,
    gainXp,
};

/** Gives every player in the room `amount` gold and `amount` experience. */
function payPlayers(state, amount){
    for (const key in state.players){
        const player = state.players[key];
        player.gold += amount;
        gainXp(player, amount);
    }
}

// Like a spell's levels, `nextLevel` is the total experience for the next level (10, then 21 more, then 34 more...).
// A big payout (a boss) can be worth several levels at once.
function gainXp(player, amount){
    if (!(amount > 0)) return;
    player.xp += amount;
    while (player.xp >= player.nextLevel){
        player.level += 1;
        player.skillPoints += 1;
        player.nextLevel += xpNeeded(null, player.level);
    }
}
