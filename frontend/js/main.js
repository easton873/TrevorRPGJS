import { handleChangeRoom, handleGameOver, handleGameState, init } from './game/session.js';
import { socket } from './net/socket.js';
import { preloadHeroFrames } from './render/images.js';
import { initCharacterCreation } from './ui/character-creation.js';
import { initDeathScreen } from './ui/death.js';
import { initFullscreen } from './ui/fullscreen.js';
import { initMobileControls } from './ui/mobile-controls.js';
import { handleNpcTransaction, initNpcScreens } from './ui/npc/index.js';
import { showScreen } from './ui/screens.js';
import { isMobile } from './util/device.js';

// Start fetching hero sprites now, while the player is on the title screen.
preloadHeroFrames();

document.body.classList.toggle('is-mobile', isMobile);

initFullscreen();
initCharacterCreation();
initMobileControls();
initNpcScreens();
initDeathScreen();

socket.on('init', init);
socket.on('changeRoom', handleChangeRoom);
socket.on('gameState', handleGameState);
socket.on('gameOver', handleGameOver);
socket.on('npcTransaction', handleNpcTransaction);

showScreen('title');
