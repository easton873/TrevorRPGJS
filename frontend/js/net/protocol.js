// Shared constants and helpers for hosting and joining over PeerJS.

export const PEER_ID_PREFIX = 'trevorrpg-v1-';
export const MAX_GUESTS = 7;

// Messages are JSON text: { e: eventName, a: [args...] }
// Only these events are accepted, in each direction.
export const GUEST_EVENTS = new Set(['joinGame', 'keydown', 'npc', 'hotbar', 'teleportRoom', 'setTier', 'death', 'static']);
export const HOST_EVENTS = new Set(['init', 'changeRoom', 'gameState', 'gameOver', 'npcTransaction', 'roomPicker', 'tierPicker', 'changeMove', 'staticData', 'full']);

export const MAX_GUEST_MESSAGE_CHARS = 200_000;
export const MAX_HOST_MESSAGE_BYTES = 5_000_000;

/** 128 bits of randomness as 32 hex characters, e.g. trevorrpg-v1-3f9a... */
export function randomPeerId(prefix = PEER_ID_PREFIX) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return prefix + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

const HOST_ID_PATTERN = new RegExp('^' + PEER_ID_PREFIX + '[0-9a-f]{32}$');

export function isValidHostId(id) {
    return typeof id === 'string' && HOST_ID_PATTERN.test(id);
}

/** The shareable link for a host, e.g. https://multiplayertrevor.eastongibson.com/?join=trevorrpg-v1-... */
export function inviteLink(hostId) {
    const url = new URL(location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('join', hostId);
    return url.toString();
}
