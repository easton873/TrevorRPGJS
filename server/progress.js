// How far the people in this game have got. It is shared by everyone in the game and lasts as long as the
// game is hosted (reloading the page starts over). Bosses set the flags when they die; the safe place and
// the map are laid out from them every time everyone is back in the safe place.

const progress = {
    firstBossBeaten: false,  // the summoner after the basic spawner: unlocks the banker, teacher and hirer (with dogs and bank runners)
    secondBossBeaten: false, // the boss at the end of the difficulty 2 rooms: unlocks the hirer's soldiers
};

function resetProgress(){
    progress.firstBossBeaten = false;
    progress.secondBossBeaten = false;
}

module.exports = { progress, resetProgress };
