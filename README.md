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
                        mobile-controls, screens (show/hide), npc/ (trainer, teacher,
                        upgrader, banker, nurse)
```

To restyle the UI, start with `css/tokens.css`.
