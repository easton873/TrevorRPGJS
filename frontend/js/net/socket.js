// `io` comes from the socket.io script tag in index.html.
export const socket = io();

export function sendKey(keyCode) {
    socket.emit('keydown', keyCode);
}
