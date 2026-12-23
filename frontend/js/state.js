import { VIEW_SIZE } from './config.js';

// Shared canvas / session state.
//
// These are ES module "live bindings": any module that imports `ctx`, `size`,
// etc. always sees the latest value. Only this file can assign them, so use the
// setters below.

export let canvas = null;
export let ctx = null;
export let size = 0;        // pixel size of one grid cell
export let cameraX = 0;     // grid position of the view's top left corner (can be negative or past the room)
export let cameraY = 0;
export let viewSize = VIEW_SIZE; // how many squares the camera shows across and down (the options menu changes it)
export let bgColor = null;
export let clientId = null;
export let gameActive = false;

export function setCanvas(el) {
    canvas = el;
    ctx = el.getContext('2d');
}
export function setSize(value) { size = value; }
export function setCamera(x, y) { cameraX = x; cameraY = y; }
export function setViewSize(value) { viewSize = value; }
export function setBgColor(value) { bgColor = value; }
export function setClientId(value) { clientId = value; }
export function setGameActive(value) { gameActive = value; }
