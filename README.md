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
    render/             canvas drawing (board, entities, projectiles, images, colors, cut scene speech bubbles)
    ui/                 DOM screens: hud, character-creation, death, fullscreen,
                        mobile-controls, screens (show/hide), inventory (rearrange spells, shown by the
                        teacher), npc/ (trainer, teacher, upgrader, banker, nurse)
```

To restyle the UI, start with `css/tokens.css`.

## Cut scenes

`server/scenes.js` (read its header for every step and option) lets a room tell a story. Add scenes to a room
with `addScene(room, {id, trigger, steps})`: the trigger is `'enter'` or an area `{x, y, w, h}` to walk into, and the
steps run one after another:

| Step | What it does |
| --- | --- |
| `{camera: target, duration}` | the camera moves to a name or `{x, y}`, a square at a time |
| `{follow: name, duration}` | the camera stays on someone as they walk |
| `{move: who, to: {x, y}, duration}` | who walks there one square at a time, like in game (across first, then up or down) |
| `{say: who, text}` | a speech bubble that stays up until a player presses Continue |
| `{shoot: who, at: target, duration}` | who fires a bolt that flies to the target and is gone when it gets there |
| `{remove: who}` | who disappears from the room |
| `{wait: seconds}` | nothing happens for a while |
| `{parallel: [...]}` | the steps inside happen at the same time |

Moves, camera moves, shots and waits take their length in seconds. Dialogue has no timer: a bubble waits for any
player to press Continue (Enter, or the button at the bottom of the screen). The button shows a second after the
bubble, and a press before then is ignored, so players pressing together don't skip a line by accident.

Name an enemy, ally or friend with `actor('name', thing)` so steps can talk about it; `'trigger'` is the player who
set the scene off and `'players'` is everyone in the room. While a scene plays the whole room is frozen. Anyone who
walks in mid-scene just watches from where it has got to, and any player can skip the scene (Esc or the Skip button).
A scene plays once, and again only when the map is rebuilt (the rooms are reset).

The start of the game is a chain of cut scenes in rooms made for just one player (see `INSTANCE_ROOMS` in
`server/db.js`; a door with `instance: '<name>'` leads to one): the starting village (a villager tells the story of
the castle as you walk up the road), then the tutorial, then the intro (a black hexagon, a short talk and a shot),
and then the shared town. The first boss room has a small example too.

## The bank runner

A hire for people who want to save their gold without walking back. Stand next to him, talk to him and he takes all
the gold you are carrying to your savings. Out in the field he is then gone until you are back in a safe place, so it
is one deposit per runner per trip. You can hire more than one (you talk to the nearest), and each takes a place in your
party. A runner doesn't fight: until you
send him, he side steps shots, hides from enemies and stays near you (`server/runner.js`). If he falls, the nurse can
bring him back.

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
