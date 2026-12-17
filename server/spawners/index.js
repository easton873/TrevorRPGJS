// Loads every room spawner: each other file in this folder registers itself (see room-spawners.js).
// To add one, add a file here. Nothing else needs to change.

// @bundle-siblings
const files = typeof __siblings__ !== 'undefined' ? __siblings__ : listFiles();

files.forEach((name) => require('./' + name));

// Under Node the folder is read at startup. The browser bundle has no file system, so the build
// (scripts/build-engine.js) bundles the same files and hands over the list as __siblings__.
function listFiles(){
    const fs = require('fs'); // node-only
    return fs.readdirSync(__dirname).filter((name) => name.endsWith('.js') && name !== 'index.js').sort();
}
