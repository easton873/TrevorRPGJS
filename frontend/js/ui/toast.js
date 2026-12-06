import { byId } from './dom.js';

const toast = byId('toast');
let timer = null;

export function showToast(text, ms = 2200) {
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => { toast.hidden = true; }, ms);
}
