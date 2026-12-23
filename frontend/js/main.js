import { handleChangeRoom, handleGameOver, handleGameState, init } from './game/session.js';
import { startHosting } from './net/host.js';
import { role, socket } from './net/socket.js';
import { preloadHeroSprites } from './render/hero-sprites.js';
import { initCharacterCreation } from './ui/character-creation.js';
import { initDeathScreen } from './ui/death.js';
import { initFullscreen } from './ui/fullscreen.js';
import { initInventory } from './ui/inventory.js';
import { initInvite } from './ui/invite.js';
import { initMobileControls } from './ui/mobile-controls.js';
import { handleNpcTransaction, initNpcScreens } from './ui/npc/index.js';
import { initOptions } from './ui/options.js';
import { initRoomPicker, openRoomPicker, openTierPicker } from './ui/room-picker.js';
import { showScreen } from './ui/screens.js';
import { isMobile } from './util/device.js';

// Start fetching hero sprites now, while the player is on the title screen.
preloadHeroSprites();

document.body.classList.toggle('is-mobile', isMobile);

initFullscreen();
initCharacterCreation();
initMobileControls();
initNpcScreens();
initDeathScreen();
initInvite();
initInventory();
initRoomPicker();
initOptions();

socket.on('init', (...args) => {
    init(...args);
    // Start accepting friends once the game is running (not for visitors who never play).
    if (role === 'host') startHosting();
});
socket.on('changeRoom', handleChangeRoom);
socket.on('gameState', handleGameState);
socket.on('gameOver', handleGameOver);
socket.on('npcTransaction', handleNpcTransaction);
socket.on('roomPicker', openRoomPicker);
socket.on('tierPicker', openTierPicker);

showScreen('title');
