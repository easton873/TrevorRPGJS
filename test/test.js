var assert = require('assert');
var gameTest = require("../server/game.js");
const {states} = require('../server/db.js');

describe('Test test', function() {
  it('a test', function() {
    assert.strictEqual(1, 1 + 0);
  });
});

describe('Run game test', function() {
    it('ensure game launches', function(){
        gameTest.gameLoop(states);
    })
})