'use strict';
// Loaded before every test file (see the test script in package.json): the tests expect the rooms where
// the hand-built map puts them, not dealt out at random by the map generator.
process.env.HAND_BUILT_MAP = '1';
