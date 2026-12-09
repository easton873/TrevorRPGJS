// The "Copy invite link" button, connection status text, and what the UI shows
// when joining a friend's game fails or the host leaves.

import { inviteLink } from '../net/protocol.js';
import { networkState, subscribeNetwork } from '../net/network-state.js';
import { byId } from './dom.js';
import { showScreen } from './screens.js';
import { showToast } from './toast.js';

const copyBtn = byId('copyLinkBtn');
const shareBtn = byId('shareBtn');
const inviteStatus = byId('inviteStatus');
const joinBtn = byId('joinGameButton');
const connectionNote = byId('connectionNote');
const soloLink = byId('soloLink');
const disconnectedMessage = byId('disconnectedMessage');

/** The link that brings a friend into this game, or null if there isn't one yet. */
function currentInviteLink() {
    if (networkState.role === 'server') return location.href;
    return networkState.hostId ? inviteLink(networkState.hostId) : null;
}

async function copyText(text) {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch (e) {
        const box = document.createElement('textarea');
        box.value = text;
        box.style.cssText = 'position:fixed;opacity:0;';
        document.body.append(box);
        box.select();
        let ok = false;
        try { ok = document.execCommand('copy'); } catch (err) { /* fall through */ }
        box.remove();
        return ok;
    }
}

// Mobile share icon: opens the native share sheet, falling back to copying.
async function shareInviteLink() {
    const link = currentInviteLink();
    if (!link) return;
    if (navigator.share) {
        try {
            await navigator.share({ title: 'Join my game', url: link });
        } catch (e) { /* share sheet dismissed */ }
        shareBtn.blur();
        return;
    }
    await copyInviteLink();
}

async function copyInviteLink() {
    const link = currentInviteLink();
    if (!link) return;
    if (await copyText(link)) {
        showToast('Invite link copied!');
    } else {
        window.prompt('Copy this link to invite friends:', link);
    }
    copyBtn.blur(); // otherwise the Space bar (shoot) would "click" this button again
}

function renderInvite(state) {
    const ready = currentInviteLink() !== null && (state.role !== 'host' || state.status === 'ready');
    copyBtn.disabled = !ready;
    shareBtn.disabled = !ready;
    copyBtn.textContent = ready ? 'Copy invite link'
        : state.status === 'unavailable' ? 'Invites unavailable'
        : 'Setting up invite…';

    let status = '';
    if (state.role === 'host') {
        if (state.status === 'unavailable') status = state.message;
        else if (state.status === 'ready') {
            status = state.guests === 0 ? 'Send the link to play with friends'
                : state.guests === 1 ? '1 friend connected' : state.guests + ' friends connected';
        }
    } else if (state.role === 'guest') {
        status = "You're in a friend's game";
    }
    inviteStatus.textContent = status;
}

function renderTitle(state) {
    let note = '';
    let canJoin = true;
    let showSolo = false;

    if (state.role === 'guest') {
        if (state.status === 'connecting') { note = 'Connecting to your friend…'; canJoin = false; }
        else if (state.status === 'connected') { note = 'Connected to your friend’s game'; }
        else if (state.status === 'failed' || state.status === 'full') { note = state.message; canJoin = false; showSolo = true; }
    } else if (state.role === 'host') {
        note = state.message && state.status === 'idle' ? state.message : '';
    }

    joinBtn.disabled = !canJoin;
    connectionNote.textContent = note;
    connectionNote.hidden = note === '';
    soloLink.hidden = !showSolo;
}

function renderDisconnected(state) {
    if (state.role === 'guest' && state.status === 'closed') {
        disconnectedMessage.textContent = state.message;
        showScreen('disconnected');
    }
}

export function initInvite() {
    copyBtn.addEventListener('click', copyInviteLink);
    shareBtn.addEventListener('click', shareInviteLink);
    soloLink.href = location.pathname;
    byId('playSoloBtn').addEventListener('click', () => { location.href = location.pathname; });
    subscribeNetwork((state) => {
        renderInvite(state);
        renderTitle(state);
        renderDisconnected(state);
    });
}
