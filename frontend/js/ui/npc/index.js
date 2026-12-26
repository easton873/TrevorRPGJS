import { initBanker, openBanker } from './banker.js';
import { isNpcScreenOpen, setPlayer, updatePlayer } from './session.js';
import { initHirer, openHirer } from './hirer.js';
import { initNurse, openNurse } from './nurse.js';
import { initRunner, openRunner } from './runner.js';
import { initTeacher, openTeacher } from './teacher.js';
import { initTrainer, openTrainer } from './trainer.js';
import { initUpgrader, openUpgrader } from './upgrader.js';

export function initNpcScreens() {
    initTrainer();
    initTeacher();
    initUpgrader();
    initBanker();
    initHirer();
    initNurse();
    initRunner();
}

/** Server says the player pressed 'h' next to an NPC. */
export function handleNpcTransaction(player) {
    if (isNpcScreenOpen()) {
        updatePlayer(player);
        return;
    }
    setPlayer(player);
    switch (player.npc.type) {
        case "trainer":
            openTrainer();
            break;
        case "teacher":
            openTeacher();
            break;
        case "upgrader":
            openUpgrader();
            break;
        case "banker":
            openBanker();
            break;
        case "nurse":
            openNurse();
            break;
        case "runner":
            openRunner();
            break;
        case "hirer":
            openHirer();
            break;
    }
}
