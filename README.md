# TrevorRPGJS
Javascript version of TrevorRPG

## Frontend layout

Plain ES modules and CSS served as-is by Express from `frontend/` (no build step).

```
frontend/
  index.html            all screens as <section data-screen="...">
  css/                  tokens (colors/fonts) -> base -> components -> screens -> mobile
  js/
    main.js             entry point: wires sockets and UI together
    config.js           constants (directions, asset dirs, classes, key codes)
    state.js            shared canvas/session state (live-binding exports + setters)
    net/                socket connection
    audio/              music
    game/session.js     server events: init, room change, per-frame paint
    render/             canvas drawing (board, entities, projectiles, images, colors)
    ui/                 DOM screens: hud, character-creation, death, fullscreen,
                        mobile-controls, screens (show/hide), inventory (rearrange spells, shown by the
                        teacher), npc/ (trainer, teacher, upgrader, banker, nurse)
```

To restyle the UI, start with `css/tokens.css`.

## Architecture: the browser tab hosts the game

The game engine (`server/`) doesn't care how players connect:

- `server/engine.js` - the game itself: `engine.connect(clientId, send)` + `engine.tick()`.
- `server/paint.js` - turns live state into what clients receive.
- `server/server.js` - optional Node host: socket.io wrapper around the engine (`npm start`).
- `server/worker-entry.js` - wraps the engine for a Web Worker. `npm run build` bundles it
  (and everything it requires) into `frontend/js/engine.worker.js`.
- `frontend/js/net/engine-host.js` - starts that worker; `net/socket.js` gives the UI a
  socket.io-style `on`/`emit` backed by it.

**Run it:** open `frontend/index.html` from any static server. The page runs the engine in a worker,
so single player needs no backend. Open the page with `?server` to talk to `npm start` over socket.io instead.

`frontend/js/engine.worker.js` is generated and not committed. **Run `npm run build` once after cloning,
and again after changing anything in `server/`** (`npm start` does it for you). The Pages workflow
builds it before deploying.

## Rooms

Every room in a game is in one registry, `game.rooms`, under a numeric id (`server/rooms.js`). Clients, doors
and the painter all name a room by its id. A room's `lifetime` is `permanent` (the world's rooms in
`db.js`) or `temporary` (made for one cast of a spell; its id is never reused). A player can only respawn in
a permanent room.

Every room looks after itself with three hooks, all optional and all set when the room is made (see
`server/room-factories.js`, `server/room-behaviors.js`):

| Hook | When | Default |
|---|---|---|
| `onTick(room)` | every frame, after the shared steps; for what happens inside the room | battle rooms run enemies, obstacles and effects; safe rooms cleanse effects |
| `afterTick(room, world)` | after the frame; the one place a room may move players to other rooms | none |
| `onEmpty(room, world)` | when the last player leaves | a permanent room resets, a temporary one is thrown away |

A spell that needs a new room (rest wave, duel) queues a request, `state.transfers.push({kind: "duel", ...})`,
and the engine runs it between frames by calling the room spawner registered for that kind
(`server/room-spawners.js`). **To add one, add a file to `server/spawners/`** that calls
`registerRoomSpawner(kind, spawner)` (`rest.js` and `duel.js` are the examples), build its room with
`server/room-factories.js` and give it the hooks it needs, and have the spell queue its kind. Nothing else
changes. Rooms made by a spawner have `allowsSpawnedRooms: false`, so a spell that makes a room does nothing
inside one. (Under Node the folder is read at startup; the browser build bundles the same files.)

## What a room does each frame

`server/game.js` ticks every room that has a player in it: first the steps every room shares (projectiles,
friends, allies, players, obstacles expiring), in a fixed order, then the room's own `onTick(room)`. A room
gets its `onTick` when it is made (`server/room-behaviors.js`: battle rooms run enemies, obstacles and
effects; safe rooms cleanse effects). A room that behaves differently just has a different `onTick`; the
game loop doesn't change. (`onTick` is for what happens inside the room. Moving players between rooms is
`afterTick`'s job, done after the frame.)

## Effects and chains

Effects (slow, freeze...) never overwrite a stat. Every entity made by `makeEntity` has `chains` (see
`server/chain.js`): a function like `speed` or `takeDamage` wrapped in a list of handlers. An effect adds a
handler when it starts and removes it when it ends, so the stat goes back to normal whatever order effects
came and went in. Every hit is its own effect with its own timer. Handlers have a priority (freeze 10 beats
slow 5); a handler can call `next` to let the rest of the chain run and change the result (slow, armor), or
not call it to have the last word (freeze, invincible). A priority is a slot: of the handlers sharing one,
only the most recent is in force (a second freeze just refreshes the first; a speed boost at slow's priority
overrides it until it ends, then the slow is back). Read an entity's speed with `getSpeed(entity)`; `entity.speed` is only the base value.
`entity.takeDamage(entity, damage)` is called as before and goes through its chain.

## Playing with friends

Every page load hosts its own game, so solo play is just hosting with nobody connected. Once you're
in the game, the **Copy invite link** button in the HUD gives a link like
`https://multiplayertrevor.eastongibson.com/?join=trevorrpg-v1-<32 hex characters>`.
Anyone who opens it joins your game (up to 7 friends), and they get the same button to pass it on.

- **How it connects:** PeerJS (WebRTC). The public PeerJS server only introduces browsers to each
  other; game traffic goes directly from your tab to your friends' tabs. It works across the internet.
  The host's tab must stay open, and the game ends for everyone if it closes.
- **Link:** your host id is random (128 bits) and generated fresh on every page load, so the link
  changes each time. Nothing is stored in the browser.
- **Bandwidth:** each game frame is gzipped once and sent to every friend.
- **Untrusted input:** everything a friend sends is checked twice: size, format, event names and rate in
  `frontend/js/net/host.js`, then field by field in `server/validate.js` (names are sanitized, only
  whitelisted player fields can change, new moves must come from a teacher's catalog, and so on).
  Friends' browsers render the host's data as text only.
- **Files:** `frontend/js/net/` - `host.js`, `guest.js`, `protocol.js`, `compress.js`,
  `peerjs-loader.js` (PeerJS 1.5.4 from jsDelivr with an integrity hash), `network-state.js`.

## Static data routes

Data that doesn't change while you play is not repeated in every game frame. A client asks for it once and
caches the answer:

```
client -> engine   'static', 'teacherMoves'
engine -> client   'staticData', 'teacherMoves', { ...25 moves... }     (null for an unknown route)
```

- Routes live in `server/static-data.js` (`createStaticRoutes`). To add one, add an entry there.
- On the client, `fetchStatic(name)` in `frontend/js/net/static-data.js` returns a cached promise.
  It works the same over every transport (local worker, PeerJS, socket.io).
- Currently served this way: the teacher's move catalog (`teacherMoves`), used by the teacher screen and
  to preload projectile sprites.
- `server/paint.js` also keeps frames small: players send only the six move fields the HUD shows, and NPC
  objects are sent without their `moves`. NPC screens still get a player's full moves when you talk to an NPC.

## Tests

```
npm test
```

Uses Node's built-in test runner (no dependencies; needs a recent Node, 20+). The whole suite takes under a
second and doesn't open a browser or touch the network.

| File | Covers |
|---|---|
| `engine.test.js` | joining, broadcasting frames, keys, disconnecting, garbage events |
| `validate.test.js` | everything a client sends is untrusted: names, upgrades, prototype pollution, respawn, flooding |
| `static-data.test.js` | static routes, and that game frames stay small |
| `spells.test.js` | every spell x every room x several enemy distances must not crash; repaired spells do their jobs |
| `healing.test.js` | every heal spell heals players and allies, never past max health |
| `survival.test.js` | players take damage and can die; casting spends mana, which regenerates at the class rate |
| `respawn.test.js` | the full loop: through the door, killed in a battle room, respawn in town at full health and mana |
| `protocol.test.mjs`, `compress.test.mjs`, `beams.test.mjs` | invite links and ids, frame compression (including a gzip bomb), drawing lightning-style beams |

`test/helpers/world.js` has the shared setup (reset a room, add a player, cast, tick).
