// gzip for game frames (frontend/js/net/compress.js).
import { describe, it } from 'node:test';
import assert from 'node:assert';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const front = (file) => pathToFileURL(path.join(import.meta.dirname, '..', 'frontend', 'js', file)).href;
const { encodeFrame, decodeFrame } = await import(front('net/compress.js'));

const bigFrame = JSON.stringify({ e: 'gameState', a: [{ players: Array.from({ length: 60 }, (_, i) => ({ name: 'Player ' + i, hp: i, pos: { x: i, y: i } })) }] });

describe('frame compression', () => {
    it('leaves small messages as plain text', async () => {
        assert.strictEqual(await encodeFrame('{"e":"keydown","a":[39]}'), '{"e":"keydown","a":[39]}');
    });

    it('gzips large messages into something much smaller', async () => {
        const encoded = await encodeFrame(bigFrame);
        assert.ok(encoded instanceof ArrayBuffer);
        assert.ok(encoded.byteLength < bigFrame.length / 3, encoded.byteLength + ' vs ' + bigFrame.length);
    });

    it('round-trips text, including non-ASCII', async () => {
        const text = bigFrame + ' héllo 世界 🎮';
        assert.strictEqual(await decodeFrame(await encodeFrame(text)), text);
    });

    it('passes plain text through decode unchanged', async () => {
        assert.strictEqual(await decodeFrame('plain'), 'plain');
    });

    it('rejects things that are not messages', async () => {
        for (const bad of [42, {}, null, undefined]) {
            await assert.rejects(() => decodeFrame(bad));
        }
    });

    it('rejects garbage that is not gzip', async () => {
        await assert.rejects(() => decodeFrame(new Uint8Array([1, 2, 3, 4, 5]).buffer));
    });

    it('refuses a gzip bomb (tiny input that inflates past the size cap)', async () => {
        const stream = new Blob([new Uint8Array(20_000_000)]).stream().pipeThrough(new CompressionStream('gzip'));
        const bomb = await new Response(stream).arrayBuffer();
        assert.ok(bomb.byteLength < 100_000, 'the bomb is small on the wire');
        await assert.rejects(() => decodeFrame(bomb), /too large/i);
    });
});
