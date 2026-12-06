// Guest side: joins a friend's game over PeerJS and looks like a socket to the UI
// (socket.on / socket.emit), same as the local and Node-server transports.
//
// The host is not fully trusted either: only known event names are accepted,
// frames have a size cap, and the UI renders everything as text.

import { decodeFrame } from './compress.js';
import { setNetworkState } from './network-state.js';
import { loadPeerJS } from './peerjs-loader.js';
import { HOST_EVENTS, randomPeerId } from './protocol.js';

const CONNECT_TIMEOUT_MS = 20_000;
const MAX_QUEUED_BEFORE_OPEN = 20;

export function createGuestSocket(hostId) {
    const handlers = new Map();
    const outbox = [];
    let conn = null;
    let connected = false;
    let settled = false;      // connected, failed or full: stop the timeout from firing
    let incoming = Promise.resolve(); // keeps decoded messages in order

    setNetworkState({ status: 'connecting', message: '' });

    const fail = (message) => {
        if (settled) return;
        settled = true;
        setNetworkState({ status: 'failed', message });
    };

    const timeout = setTimeout(() => fail("Couldn't reach the host. Is the game still open?"), CONNECT_TIMEOUT_MS);

    function dispatch(message) {
        if (!message || typeof message.e !== 'string' || !HOST_EVENTS.has(message.e) || !Array.isArray(message.a)) return;
        if (message.e === 'full') {
            settled = true;
            clearTimeout(timeout);
            setNetworkState({ status: 'full', message: 'That game is full.' });
            return;
        }
        const handler = handlers.get(message.e);
        if (handler) handler(...message.a);
    }

    function onData(data) {
        incoming = incoming
            .then(() => decodeFrame(data))
            .then((text) => dispatch(JSON.parse(text)))
            .catch(() => { /* ignore a bad frame */ });
    }

    function wire(connection) {
        connection.on('open', () => {
            connected = true;
            settled = true;
            clearTimeout(timeout);
            setNetworkState({ status: 'connected', message: '' });
            for (const text of outbox.splice(0)) connection.send(text);
        });
        connection.on('data', onData);
        const closed = () => {
            if (connected) {
                connected = false;
                setNetworkState({ status: 'closed', message: 'The host left the game.' });
            } else {
                fail("Couldn't connect to the host.");
            }
        };
        connection.on('close', closed);
        connection.on('error', closed);
    }

    loadPeerJS().then((Peer) => {
        const peer = new Peer(randomPeerId('trevorrpg-guest-'));
        peer.on('open', () => {
            conn = peer.connect(hostId, { reliable: true, serialization: 'raw' });
            wire(conn);
        });
        peer.on('error', (err) => {
            if (err.type === 'peer-unavailable') {
                fail("Couldn't find that game. The host may have closed it.");
            } else if (!connected) {
                fail("Couldn't connect to the host (" + err.type + ").");
            }
        });
        window.addEventListener('pagehide', () => peer.destroy());
    }).catch(() => fail('Joining needs an internet connection.'));

    return {
        on(event, handler) { handlers.set(event, handler); },
        emit(event, ...args) {
            const text = JSON.stringify({ e: event, a: args });
            if (connected) conn.send(text);
            else if (outbox.length < MAX_QUEUED_BEFORE_OPEN) outbox.push(text);
        },
    };
}
