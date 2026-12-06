// Shared canvas / session state.
//
// These are ES module "live bindings": any module that imports `ctx`, `size`,
// etc. always sees the latest value. Only this file can assign them, so use the
// setters below.

export let canvas = null;
export let ctx = null;
export let size = 0;        // pixel size of one grid cell
export let bgColor = null;
export let clientId = null;
export let gameActive = false;

export function setCanvas(el) {
    canvas = el;
    ctx = el.getContext('2d');
}
export function setSize(value) { size = value; }
export function setBgColor(value) { bgColor = value; }
export function setClientId(value) { clientId = value; }
export function setGameActive(value) { gameActive = value; }
