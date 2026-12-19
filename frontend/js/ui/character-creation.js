import { PLAYER_CLASSES, PLAYER_COLORS } from '../config.js';
import { socket } from '../net/socket.js';
import { isMobile } from '../util/device.js';
import { byId, el } from './dom.js';
import { enterFullscreen } from './fullscreen.js';
import { showScreen } from './screens.js';
import { getHeroSprite } from '../render/hero-sprites.js';
import { clampLightness } from '../util/color.js';

const heroPreview = byId('heroPreview');
const nameInput = byId('userNameSelect');
const colorOptions = byId('colorOptions');
const classOptions = byId('classOptions');

// The native color picker (a color wheel / spectrum on most browsers), plus one-click presets.
const colorPicker = el('input', { type: 'color', id: 'colorPicker', class: 'color-picker', value: PLAYER_COLORS[0], title: 'Pick any color' });

function showPreview() {
    const sprite = getHeroSprite('hero_down_idle_0', colorPicker.value);
    if (sprite) {
        heroPreview.src = sprite.toDataURL();
    } else {
        setTimeout(showPreview, 50); // the template sprite is still loading
    }
}

function buildColorChoices() {
    colorOptions.append(colorPicker);
    PLAYER_COLORS.forEach((color) => {
        const preset = el('button', { type: 'button', class: 'swatch', title: color, 'aria-label': 'Use color ' + color });
        preset.style.setProperty('--swatch', color);
        preset.addEventListener('click', () => {
            colorPicker.value = color;
            showPreview();
        });
        colorOptions.append(preset);
    });
    colorPicker.addEventListener('input', showPreview);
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
    socket.emit('joinGame', clampLightness(colorPicker.value), nameInput.value, parseInt(selected('playerClass').value));
}

export function initCharacterCreation() {
    buildColorChoices();
    buildClassCards();
    showPreview();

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
