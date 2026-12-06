import { HERO_IMAGE_DIR, PLAYER_CLASSES, PLAYER_COLORS } from '../config.js';
import { socket } from '../net/socket.js';
import { isMobile } from '../util/device.js';
import { byId, el } from './dom.js';
import { enterFullscreen } from './fullscreen.js';
import { showScreen } from './screens.js';

const heroPreview = byId('heroPreview');
const nameInput = byId('userNameSelect');
const colorOptions = byId('colorOptions');
const classOptions = byId('classOptions');

const previewImage = (color) => HERO_IMAGE_DIR + color + '_hero.png';

function buildColorSwatches() {
    PLAYER_COLORS.forEach((color, index) => {
        const input = el('input', {
            type: 'radio', name: 'playerColor', value: color, id: 'color-' + color,
            class: 'choice__input', checked: index === 0,
        });
        const swatch = el('label', { class: 'swatch', htmlFor: input.id, title: color }, [
            el('span', { class: 'visually-hidden', text: color }),
        ]);
        swatch.style.setProperty('--swatch', color);
        colorOptions.append(el('span', { class: 'choice' }, [input, swatch]));
    });
}

function buildClassCards() {
    PLAYER_CLASSES.forEach((playerClass, index) => {
        const input = el('input', {
            type: 'radio', name: 'playerClass', value: playerClass.id, id: 'class-' + playerClass.id,
            class: 'choice__input', checked: index === 0,
        });
        const card = el('label', { class: 'class-card', htmlFor: input.id, text: playerClass.label });
        classOptions.append(el('span', { class: 'choice' }, [input, card]));
    });
}

function selected(name) {
    return document.querySelector('input[name="' + name + '"]:checked');
}

function joinGame() {
    if (isMobile && window.innerHeight > window.innerWidth) {
        alert("Please use Landscape!");
        return;
    }
    socket.emit('joinGame', selected('playerColor').value, nameInput.value, parseInt(selected('playerClass').value));
}

export function initCharacterCreation() {
    buildColorSwatches();
    buildClassCards();
    heroPreview.src = previewImage(PLAYER_COLORS[0]);

    colorOptions.addEventListener('change', () => {
        heroPreview.src = previewImage(selected('playerColor').value);
    });

    byId('creationForm').addEventListener('submit', (event) => {
        event.preventDefault();
        joinGame();
    });

    byId('joinGameButton').addEventListener('click', () => {
        showScreen('creation');
        if (!isMobile) nameInput.focus();
        enterFullscreen();
    });
}
