// Entry point for the browser Web Worker that hosts the game engine.
// Bundled into frontend/js/engine.worker.js by scripts/build-engine.js.
//
// The page talks to this worker with three kinds of message:
//   { type: 'connect',    clientId }
//   { type: 'event',      clientId, event, args }
//   { type: 'disconnect', clientId }
// and the worker answers with { clientId, event, args } (args are JSON-safe).

const { createEngine } = require('./engine.js');
const { FRAME_RATE } = require('./constants.js');

const engine = createEngine();
const connections = new Map(); // clientId -> engine connection

function sendToClient(clientId, event, args) {
    if (event === 'gameState') {
        // Already a JSON string; pass it straight through.
        postMessage({ clientId, event, args });
    } else {
        // Game objects can hold functions, which can't be posted; JSON drops them
        // (same as socket.io does).
        postMessage({ clientId, event, args: JSON.parse(JSON.stringify(args)) });
    }
}

onmessage = function (e) {
    const { type, clientId, event, args } = e.data || {};
    if (typeof clientId !== 'string') return;

    if (type === 'connect') {
        if (!connections.has(clientId)) {
            connections.set(clientId, engine.connect(clientId, (ev, ...a) => sendToClient(clientId, ev, a)));
        }
    } else if (type === 'event') {
        const conn = connections.get(clientId);
        if (conn) conn.handle(event, ...(Array.isArray(args) ? args : []));
    } else if (type === 'disconnect') {
        const conn = connections.get(clientId);
        if (conn) {
            conn.disconnect();
            connections.delete(clientId);
        }
    }
};

setInterval(engine.tick, 1000 / FRAME_RATE);
