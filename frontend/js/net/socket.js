// The game's connection, with the small socket.io-style interface the UI uses:
//   socket.on(event, handler)   socket.emit(event, ...args)
//
// Three ways to run, chosen by the page URL:
//   (default)     'host'    the engine runs in this page (engine-host.js); friends can join over PeerJS
//   ?join=<id>    'guest'   join a friend's game over PeerJS (guest.js)
//   ?server       'server'  talk to a Node server over socket.io (npm start)

import { connectClient } from './engine-host.js';
import { createGuestSocket } from './guest.js';
import { setNetworkState } from './network-state.js';
import { isValidHostId } from './protocol.js';

const LOCAL_CLIENT_ID = 'local';

function createLocalSocket() {
    const handlers = new Map();
    const connection = connectClient(LOCAL_CLIENT_ID, (event, args) => {
        const handler = handlers.get(event);
        if (handler) handler(...args);
    });
    return {
        on(event, handler) { handlers.set(event, handler); },
        emit(event, ...args) { connection.send(event, ...args); },
    };
}

async function createServerSocket() {
    await new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = '/socket.io/socket.io.js'; // served by the Node server
        script.onload = resolve;
        script.onerror = () => reject(new Error("Couldn't load socket.io - is the Node server running?"));
        document.head.append(script);
    });
    return io();
}

const params = new URLSearchParams(location.search);
const joinId = params.get('join');

export const role = params.has('server') ? 'server'
    : isValidHostId(joinId) ? 'guest'
    : 'host';

setNetworkState({ role, hostId: role === 'guest' ? joinId : null });
if (role === 'server') setNetworkState({ status: 'ready' });
if (role === 'host' && params.has('join')) {
    setNetworkState({ message: "That invite link looks broken, so you're playing solo." });
}

export const socket =
    role === 'server' ? await createServerSocket()
    : role === 'guest' ? createGuestSocket(joinId)
    : createLocalSocket();

export function sendKey(keyCode, shift = false) {
    socket.emit('keydown', keyCode, shift);
}
