// What the UI needs to know about the connection, in one observable object.
//
//   role:    'host'   this tab runs the game (solo, or with friends joined over PeerJS)
//            'guest'  this tab joined someone else's game via ?join=
//            'server' this tab talks to a Node server (?server)
//   status:  host:  'idle' | 'connecting' | 'ready' | 'unavailable'
//            guest: 'connecting' | 'connected' | 'failed' | 'full' | 'closed'
//            server: 'ready'
//   hostId:  the PeerJS id friends join (host: ours, guest: theirs)
//   guests:  number of friends connected to us (host only)
//   message: a human-readable note for the UI

export const networkState = { role: 'host', status: 'idle', hostId: null, guests: 0, message: '' };

const listeners = new Set();

export function setNetworkState(patch) {
    Object.assign(networkState, patch);
    for (const listener of listeners) listener(networkState);
}

export function subscribeNetwork(listener) {
    listeners.add(listener);
    listener(networkState);
    return () => listeners.delete(listener);
}
