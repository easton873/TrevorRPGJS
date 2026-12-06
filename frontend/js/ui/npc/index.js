import { initBanker, openBanker } from './banker.js';
import { nurseHeal } from './nurse.js';
import { isNpcScreenOpen, setPlayer } from './session.js';
import { initTeacher, openTeacher } from './teacher.js';
import { initTrainer, openTrainer } from './trainer.js';
import { initUpgrader, openUpgrader } from './upgrader.js';

export function initNpcScreens() {
    initTrainer();
    initTeacher();
    initUpgrader();
    initBanker();
}

/** Server says the player pressed 'h' next to an NPC. */
export function handleNpcTransaction(player) {
    setPlayer(player);
    if (isNpcScreenOpen()) {
        return;
    }
    switch (player.npc.type) {
        case "trainer":
            openTrainer();
            break;
        case "teacher":
            openTeacher();
            break;
        case "nurse":
            nurseHeal();
            break;
        case "upgrader":
            openUpgrader();
            break;
        case "banker":
            openBanker();
            break;
    }
}
