'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { rooms, gameLoop, resetRoom } = require('./helpers/world.js');

test('the game loop runs on an empty world', () => {
    rooms.forEach(resetRoom);
    assert.doesNotThrow(() => gameLoop(rooms));
});
