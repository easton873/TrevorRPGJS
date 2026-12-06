// Host side of multiplayer: lets friends join this tab's game over PeerJS (WebRTC).
//
// Each friend that connects becomes a client of the same engine the local
// player uses (see engine-host.js). Everything a friend sends is untrusted: it is
// size-checked, parsed defensively, limited to a few event names and rate-limited
// here, then validated again by the engine itself (server/validate.js).

import { encodeFrame } from './compress.js';
import { connectClient } from './engine-host.js';
import { setNetworkState } from './network-state.js';
import { loadPeerJS } from './peerjs-loader.js';
import { GUEST_EVENTS, MAX_GUESTS, MAX_GUEST_MESSAGE_CHARS, randomPeerId } from './protocol.js';

const MAX_MALFORMED_MESSAGES = 50;
const MAX_MESSAGES_PER_SECOND = 400;
const MAX_BUFFERED_BYTES = 1_000_000; // skip game frames for a guest that can't keep up

let started = false;
let guestCounter = 0;
const guests = new Map(); // clientId -> guest

// ---------- starting ----------

export async function startHosting() {
    if (started) return;
    started = true;
    setNetworkState({ status: 'connecting', message: '' });

    let Peer;
    try {
        Peer = await loadPeerJS();
    } catch (e) {
        setNetworkState({ status: 'unavailable', message: 'Invite links need an internet connection.' });
        return;
    }

    // A fresh random id every time: the invite link changes on each page load.
    openPeer(Peer, randomPeerId());
}

function openPeer(Peer, id) {
    const peer = new Peer(id);
    let opened = false;

    peer.on('open', () => {
        opened = true;
        setNetworkState({ status: 'ready', hostId: id, message: '' });
    });

    peer.on('connection', onConnection);

    peer.on('disconnected', () => {
        // Lost the introduction server. Friends already connected stay connected;
        // reconnect so new friends can still join.
        if (peer.destroyed) return;
        setNetworkState({ status: 'connecting' });
        setTimeout(() => {
            try { peer.reconnect(); } catch (e) { /* peer was destroyed */ }
        }, 2000);
    });

    peer.on('error', (err) => {
        if (!opened) {
            setNetworkState({ status: 'unavailable', message: "Couldn't reach the invite service." });
        } else {
            console.warn('PeerJS:', err.type);
        }
    });

    window.addEventListener('pagehide', () => peer.destroy());
}

// ---------- friends connecting ----------

function onConnection(conn) {
    if (guests.size >= MAX_GUESTS) {
        conn.on('open', () => {
            conn.send(JSON.stringify({ e: 'full', a: [] }));
            setTimeout(() => conn.close(), 300);
        });
        return;
    }

    const guest = {
        conn,
        clientId: 'guest-' + (++guestCounter),
        engine: null,
        queue: Promise.resolve(), // keeps messages to this guest in order
        closed: false,
        malformed: 0,
        windowStart: 0,
        windowCount: 0,
    };

    conn.on('open', () => {
        // We only speak raw text/gzip frames; refuse anything else.
        if (conn.serialization !== 'raw') {
            conn.close();
            return;
        }
        guest.engine = connectClient(guest.clientId, (event, args) => deliver(guest, event, args));
        guests.set(guest.clientId, guest);
        setNetworkState({ guests: guests.size });
    });
    conn.on('data', (data) => onGuestData(guest, data));
    conn.on('close', () => dropGuest(guest));
    conn.on('error', () => dropGuest(guest));
}

function dropGuest(guest) {
    if (guest.closed) return;
    guest.closed = true;
    if (guest.engine) guest.engine.close();
    guests.delete(guest.clientId);
    try { guest.conn.close(); } catch (e) { /* already closed */ }
    setNetworkState({ guests: guests.size });
}

// ---------- guest -> host ----------

function onGuestData(guest, data) {
    if (guest.closed || !guest.engine) return;

    const now = Date.now();
    if (now - guest.windowStart >= 1000) {
        guest.windowStart = now;
        guest.windowCount = 0;
    }
    if (++guest.windowCount > MAX_MESSAGES_PER_SECOND) {
        dropGuest(guest); // flooding
        return;
    }

    let message = null;
    if (typeof data === 'string' && data.length <= MAX_GUEST_MESSAGE_CHARS) {
        try { message = JSON.parse(data); } catch (e) { message = null; }
    }
    const wellFormed = message !== null && typeof message === 'object' &&
        typeof message.e === 'string' && GUEST_EVENTS.has(message.e) &&
        Array.isArray(message.a) && message.a.length <= 5;

    if (!wellFormed) {
        if (++guest.malformed > MAX_MALFORMED_MESSAGES) dropGuest(guest);
        return;
    }
    guest.engine.send(message.e, ...message.a);
}

// ---------- host -> guest ----------

let lastFrame = { text: null, encoded: null };

// Every guest gets the same game frame, so compress it once.
function encodeOnce(text) {
    if (lastFrame.text !== text) lastFrame = { text, encoded: encodeFrame(text) };
    return lastFrame.encoded;
}

function hostMessage(event, args) {
    if (event === 'gameState' && typeof args[0] === 'string') {
        // args[0] is already JSON text; embed it instead of escaping it into a string.
        return '{"e":"gameState","a":[' + args[0] + ']}';
    }
    return JSON.stringify({ e: event, a: args });
}

function backedUp(conn) {
    return !!conn.dataChannel && conn.dataChannel.bufferedAmount > MAX_BUFFERED_BYTES;
}

function deliver(guest, event, args) {
    const encoded = encodeOnce(hostMessage(event, args));
    guest.queue = guest.queue
        .then(() => encoded)
        .then((data) => {
            if (guest.closed) return;
            if (event === 'gameState' && backedUp(guest.conn)) return; // slow guest: skip stale frames
            guest.conn.send(data);
        })
        .catch(() => { /* the connection is going away */ });
}
