// Runs the game engine in a Web Worker and lets any number of "clients"
// (the local player now, remote players later) connect to it.

let worker = null;
const listeners = new Map(); // clientId -> onMessage(event, args)

function getWorker() {
    if (!worker) {
        worker = new Worker(new URL('../engine.worker.js', import.meta.url));
        worker.onmessage = (e) => {
            const { clientId, event, args } = e.data;
            const onMessage = listeners.get(clientId);
            if (onMessage) onMessage(event, args);
        };
    }
    return worker;
}

/**
 * Connect a client to the engine.
 * onMessage(event, args) receives everything the engine sends this client.
 * Returns { send(event, ...args), close() }.
 */
export function connectClient(clientId, onMessage) {
    const engine = getWorker();
    listeners.set(clientId, onMessage);
    engine.postMessage({ type: 'connect', clientId });
    return {
        send(event, ...args) {
            engine.postMessage({ type: 'event', clientId, event, args });
        },
        close() {
            engine.postMessage({ type: 'disconnect', clientId });
            listeners.delete(clientId);
        },
    };
}
