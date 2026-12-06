// Asks the game for data that never changes while playing (see server/static-data.js).
// Each route is requested once and the answer is cached.

import { socket } from './socket.js';

const REQUEST_TIMEOUT_MS = 10_000;

const cache = new Map();    // name -> Promise of the data
const waiting = new Map();  // name -> { resolve, reject, timer }

socket.on('staticData', (name, data) => {
    const request = waiting.get(name);
    if (!request) return;
    waiting.delete(name);
    clearTimeout(request.timer);
    if (data === null || data === undefined) request.reject(new Error('Unknown static data: ' + name));
    else request.resolve(data);
});

/** fetchStatic('teacherMoves') -> Promise of the data. Rejects on timeout or unknown route. */
export function fetchStatic(name) {
    if (!cache.has(name)) {
        const promise = new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
                waiting.delete(name);
                cache.delete(name); // allow a retry
                reject(new Error('Timed out loading ' + name));
            }, REQUEST_TIMEOUT_MS);
            waiting.set(name, { resolve, reject, timer });
        });
        // A failed request shouldn't stay cached.
        promise.catch(() => cache.delete(name));
        cache.set(name, promise);
        socket.emit('static', name);
    }
    return cache.get(name);
}
