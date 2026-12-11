// Which spells the upgrader shows, and in what order.

/**
 * Only the spells on the player's hot keys, those with skill points to spend first. Otherwise they keep
 * hot key order.
 */
export function upgradableMoves(player) {
    const equipped = [];
    (player.hotbar || []).forEach((name) => {
        if (name && player.moves[name] && !equipped.includes(player.moves[name])) equipped.push(player.moves[name]);
    });
    const withPoints = equipped.filter((move) => move.skillPoints > 0);
    const without = equipped.filter((move) => !(move.skillPoints > 0));
    return [...withPoints, ...without];
}
