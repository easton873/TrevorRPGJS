// Optional Node host: serves the frontend and runs the engine over socket.io.
// (The deployed game doesn't need this - the browser tab hosts the engine itself.)

const express = require('express');
const app = express();

// add an s to http if you want https (on front and backend)
const server = require('http').Server(app);
const io = require('socket.io')(server, {
        cors: {
            origin: '*',
        }
    });

var path = require('path');

const PORT = process.env.PORT || 8080;

app.use( express.static(path.resolve('./frontend')));

app.get('/', function(req, res) {
    res.sendFile(path.resolve('./frontend/index.html'));
});

server.listen(PORT, ()=>{
    console.log("Up and at 'em");
});

const { createEngine } = require('./engine.js');
const { FRAME_RATE } = require('./constants.js');

const engine = createEngine();

setInterval(engine.tick, 1000 / FRAME_RATE);

io.on('connection', client => {
    const conn = engine.connect(client.id, (event, ...args) => client.emit(event, ...args));

    for (const event of ['joinGame', 'keydown', 'npc', 'hotbar', 'teleportRoom', 'setTier', 'death', 'static']) {
        client.on(event, (...args) => conn.handle(event, ...args));
    }
    client.on('disconnect', conn.disconnect);
});
