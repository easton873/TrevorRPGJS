// Invite links and host ids (frontend/js/net/protocol.js).
import { describe, it } from 'node:test';
import assert from 'node:assert';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const front = (file) => pathToFileURL(path.join(import.meta.dirname, '..', 'frontend', 'js', file)).href;
const { PEER_ID_PREFIX, randomPeerId, isValidHostId, inviteLink, GUEST_EVENTS, HOST_EVENTS } = await import(front('net/protocol.js'));

describe('host ids', () => {
    it('are the prefix plus 128 random bits as 32 hex characters', () => {
        assert.match(randomPeerId(), /^trevorrpg-v1-[0-9a-f]{32}$/);
    });

    it('do not repeat', () => {
        const ids = new Set(Array.from({ length: 2000 }, () => randomPeerId()));
        assert.strictEqual(ids.size, 2000);
    });

    it('can use another prefix (for guests)', () => {
        assert.match(randomPeerId('trevorrpg-guest-'), /^trevorrpg-guest-[0-9a-f]{32}$/);
    });

    it('are validated strictly', () => {
        assert.ok(isValidHostId(randomPeerId()));
        const good = PEER_ID_PREFIX + 'a'.repeat(32);
        assert.ok(isValidHostId(good));
        for (const bad of [
            '', null, undefined, 42, {}, [], good + 'a', good.slice(0, -1), good.toUpperCase(),
            PEER_ID_PREFIX + 'g'.repeat(32), 'other-prefix-' + 'a'.repeat(32), ' ' + good, good + '\n',
            good + '&server', good + '#x', 'javascript:alert(1)',
        ]) {
            assert.strictEqual(isValidHostId(bad), false, JSON.stringify(bad));
        }
    });
});

describe('invite links', () => {
    it('keep the page address and carry only the host id', () => {
        globalThis.location = { href: 'https://multiplayertrevor.eastongibson.com/play/?server&x=1#frag' };
        const id = randomPeerId();
        const url = new URL(inviteLink(id));
        assert.strictEqual(url.origin + url.pathname, 'https://multiplayertrevor.eastongibson.com/play/');
        assert.strictEqual(url.searchParams.get('join'), id);
        assert.deepStrictEqual([...url.searchParams.keys()], ['join'], 'no other parameters');
        assert.strictEqual(url.hash, '');
    });
});

describe('message allow-lists', () => {
    it('let guests send only what the engine understands', () => {
        assert.deepStrictEqual([...GUEST_EVENTS].sort(), ['death', 'hotbar', 'joinGame', 'keydown', 'npc', 'setTier', 'static', 'teleportRoom']);
    });

    it('let the host send the game events plus static data', () => {
        for (const event of ['init', 'changeRoom', 'gameState', 'npcTransaction', 'staticData', 'full']) {
            assert.ok(HOST_EVENTS.has(event), event);
        }
    });
});
