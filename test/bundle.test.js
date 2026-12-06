'use strict';
// frontend/js/engine.worker.js is generated from server/ and committed (GitHub Pages serves it as-is).
// If this fails, run `npm run build` and commit the result.
const { test } = require('node:test');
const assert = require('node:assert');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

test('the committed worker bundle is up to date with server/', () => {
    const result = spawnSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'build-engine.js'), '--check'], { encoding: 'utf8' });
    assert.strictEqual(result.status, 0, (result.stderr || result.stdout).trim());
});
