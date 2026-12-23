// Cut scenes: a bit of story that plays inside a room. (They are not pre-recorded movies: the game keeps
// running the scene live, which is why a player who walks in half way just watches from where it has got to.)
//
// While a scene plays, the whole room holds still (see game.js): players, enemies, allies, projectiles,
// effects, everything. The scene moves the camera, walks characters around and pops speech bubbles over them.
//
// A room lists its scenes in `room.scenes` (add them with addScene). A scene is plain data:
//
//   addScene(room, {
//       id: 'summoner-intro',                          // a name, unique within the room
//       trigger: {x: 4, y: 8, w: 12, h: 3},            // walk into this area; or 'enter' to start as soon as someone is in the room
//       steps: [
//           {camera: 'summoner', duration: 1.5},        // pan the camera over to whoever is called 'summoner'
//           {say: 'summoner', text: 'Fresh meat!'},     // a bubble over them, until a player presses Continue
//           {parallel: [                                // these all happen at the same time
//               {move: 'summoner', to: {x: 9, y: 8}, duration: 2},
//               {camera: 'trigger', duration: 2},
//           ]},
//           {wait: 0.5},
//       ],
//   });
//
// Moves, camera moves and waits say how long they take in seconds (`duration`, or `wait`). Dialogue has no timer: a bubble
// stays up until any player presses Continue (Enter, or the button at the bottom of the screen), and the button only
// shows up a second after the bubble does, so players who press it together don't skip the next line by accident.
//
// Steps
//   {wait: seconds}
//   {camera: target, duration}      the camera moves to target a square at a time, like a character (see move)
//   {move: who, align: {with: name, axis: 'x'|'y'}, duration}   the same, but to wherever is level with `name` along that
//                                   axis ('x': the same column), found when the step begins; it stays put on the other axis
//   {move: who, to: {x, y}, duration}   who walks there one square at a time, like moving in the game (across first, then
//                                   up or down), the squares spread evenly over the duration, facing the way they are going
//   {follow: name, duration}        the camera stays on whoever it is (a square at a time as they walk, so it goes well with a
//                                   move in a parallel)
//   {shoot: who, at: target, duration, type}   who fires a bolt that flies to target (a name or a square), a square at a
//                                   time, and is gone when it gets there. `type` is how it looks (default 'evilbolt': a
//                                   white square with a dark one inside; see render/projectiles.js)
//   {say: who, text}                a speech bubble over who, until a player presses Continue
//   {title: text, on: 'white'}      the whole screen goes dark with `text` big in the middle, until a player presses Continue
//                                   (`on: 'white'`: white, with black letters, so it can follow a flash without a break)
//   {flash: 'white', hold}          the whole screen goes solid white for `hold` seconds, and the next step takes over from that (a title card on white)
//   {flash: 'white', hold, duration}   the whole screen goes solid white for `hold` seconds (none if left out), then fades back
//                                   to the room over `duration` seconds (a hit, a blast)
//   {remove: who}                   who disappears from the room (an enemy, ally or friend; never a player)
//   {parallel: [step | [steps...], ...]}   branches run together; the step lasts as long as the longest branch
//
// Names (`who`, and camera targets)
//   'trigger'  the player whose walking in started the scene     'players'  every player in the room (for `who`)
//   anything else is an actor: give an enemy, ally or friend a name with actor('summoner', createSummoner(...))
//   (a camera target, or the `at` of a shoot, can also be a plain {x, y} square, or {near: name, dx, dy}: the square
//   dx across and dy down from whoever `name` is when the step begins -- a square beside the player, say)
//
// A scene plays once, and starts again only when the room is reset (resetScenes: that happens when the map is
// rebuilt, after everyone has gone back to the safe place). Any player can skip it (Escape): the rest of the
// scene happens at once, so characters end up where it would have put them.

const { FRAME_RATE, UP, DOWN, LEFT, RIGHT } = require('./constants.js');
const { getHeroImage } = require('./animation.js');

// Escape skips the whole scene; Enter carries on past the line that is being said. Any player in a room that is
// playing a scene can send either.
const SKIP_KEY = 27;
const CONTINUE_KEY = 13;
// How long a line is up before its Continue button shows (and a press counts).
const CONTINUE_DELAY_SECONDS = 1;

module.exports = {
    actor,
    addScene,
    runScenes,
    skipScene,
    resetScenes,
    describeScene,
    rotateScenes,
    continueScene,
    SKIP_KEY,
    CONTINUE_KEY,
};

// ---- Setting scenes up ----

// Names an enemy, ally or friend so that scenes can talk about it. Returns it, so it can wrap where it is made.
function actor(name, entity){
    entity.actorId = name;
    return entity;
}

function isPoint(point){
    return !!point && Number.isFinite(point.x) && Number.isFinite(point.y);
}

function checkDuration(seconds, what){
    if (!(Number.isFinite(seconds) && seconds > 0)){
        throw new Error("scene step '" + what + "' needs a duration in seconds above 0");
    }
}

function checkName(name, what){
    if (typeof name !== 'string' || name === ''){
        throw new Error("scene step '" + what + "' needs the name of who it is for");
    }
}

function isNear(target){
    return !!target && typeof target.near === 'string' && target.near !== '' &&
        Number.isFinite(target.dx) && Number.isFinite(target.dy);
}

function checkTarget(target, what){
    if (!(typeof target === 'string' && target !== '') && !isPoint(target) && !isNear(target)){
        throw new Error("scene step '" + what + "' needs a name, an {x, y} or a {near, dx, dy} to look at");
    }
}

// Throws as soon as a scene is added, so a typo is found when the game starts and not when a player gets there.
function checkStep(step){
    if (!step || typeof step !== 'object'){
        throw new Error("a scene step has to be an object");
    }
    if ('wait' in step){
        checkDuration(step.wait, 'wait');
    }
    else if ('camera' in step){
        checkTarget(step.camera, 'camera');
        checkDuration(step.duration, 'camera');
    }
    else if ('follow' in step){
        checkName(step.follow, 'follow');
        checkDuration(step.duration, 'follow');
    }
    else if ('shoot' in step){
        checkName(step.shoot, 'shoot');
        checkTarget(step.at, 'shoot');
        checkDuration(step.duration, 'shoot');
    }
    else if ('move' in step){
        checkName(step.move, 'move');
        const align = step.align;
        if (align){
            if (typeof align.with !== 'string' || align.with === '' || (align.axis !== 'x' && align.axis !== 'y')){
                throw new Error("scene step 'move' needs align: {with: name, axis: 'x' or 'y'}");
            }
        }
        else if (!isPoint(step.to)){
            throw new Error("scene step 'move' needs a place to go: to: {x, y}");
        }
        checkDuration(step.duration, 'move');
    }
    else if ('say' in step){
        checkName(step.say, 'say');
        if (typeof step.text !== 'string' || step.text === ''){
            throw new Error("scene step 'say' needs some text");
        }
        if ('duration' in step){
            throw new Error("scene step 'say' has no duration: it stays up until a player presses Continue");
        }
    }
    else if ('title' in step){
        if (typeof step.title !== 'string' || step.title === ''){
            throw new Error("scene step 'title' needs some text");
        }
        if ('on' in step && step.on !== 'white'){
            throw new Error("scene step 'title' only knows on: 'white'");
        }
    }
    else if ('remove' in step){
        checkName(step.remove, 'remove');
    }
    else if ('flash' in step){
        if (step.flash !== 'white'){
            throw new Error("scene step 'flash' only knows 'white'");
        }
        if ('duration' in step || !(step.hold > 0)){ // with no duration it does not fade: it is white for `hold` and that is all
            checkDuration(step.duration, 'flash');
        }
        if ('hold' in step && !(Number.isFinite(step.hold) && step.hold >= 0)){
            throw new Error("scene step 'flash' needs a hold in seconds, 0 or more");
        }
    }
    else if ('parallel' in step){
        if (!Array.isArray(step.parallel) || step.parallel.length == 0){
            throw new Error("scene step 'parallel' needs a list of steps");
        }
        step.parallel.forEach(checkBranch);
    }
    else {
        throw new Error("unknown scene step: " + JSON.stringify(step));
    }
}

function checkBranch(branch){
    (Array.isArray(branch) ? branch : [branch]).forEach(checkStep);
}

function checkTrigger(trigger){
    if (trigger === 'enter'){
        return;
    }
    if (!trigger || !Number.isFinite(trigger.x) || !Number.isFinite(trigger.y) ||
        !(trigger.w > 0) || !(trigger.h > 0)){
        throw new Error("a scene's trigger is 'enter' or an area {x, y, w, h}");
    }
}

// Adds a scene to a room and returns the room. See the top of this file for what a scene looks like.
function addScene(room, scene){
    if (!scene || typeof scene.id !== 'string' || scene.id === ''){
        throw new Error("a scene needs an id");
    }
    if ((room.scenes || []).some((other) => other.id === scene.id)){
        throw new Error("this room already has a scene called " + scene.id);
    }
    checkTrigger(scene.trigger);
    if (!Array.isArray(scene.steps) || scene.steps.length == 0){
        throw new Error("scene " + scene.id + " needs a list of steps");
    }
    scene.steps.forEach(checkStep);
    room.scenes = room.scenes || [];
    room.scenes.push(scene);
    return room;
}

// Makes the room forget which scenes it has played, and stops one that is playing. Called when the room is reset.
function resetScenes(room){
    room.scene = null;
    room.scenesSeen = {};
}

// ---- Turning a room ----
// Rooms are turned to face each other (rotate.js), and everything in a scene that is a place turns with them.

function turnPoint(point, size){
    return {x: size - point.y - 1, y: point.x};
}

// A place in a step, turned: a square turns like a square, and a {near, dx, dy} turns its offset.
function turnPlace(place, size){
    if (isPoint(place)){
        return turnPoint(place, size);
    }
    if (isNear(place)){
        return {near: place.near, dx: 0 - place.dy, dy: place.dx};
    }
    return place;
}

function turnStep(step, size){
    if (isPoint(step.to)){
        step.to = turnPoint(step.to, size);
    }
    if (step.align){
        step.align = {with: step.align.with, axis: step.align.axis === 'x' ? 'y' : 'x'};
    }
    if (step.camera !== undefined){
        step.camera = turnPlace(step.camera, size);
    }
    if (step.at !== undefined){
        step.at = turnPlace(step.at, size);
    }
    if (step.parallel){
        step.parallel.forEach((branch) => (Array.isArray(branch) ? branch : [branch]).forEach((s) => turnStep(s, size)));
    }
}

// Turns every scene in `room` a quarter turn clockwise (a room is a square of `size`).
function rotateScenes(room, size){
    (room.scenes || []).forEach(function(scene){
        const trigger = scene.trigger;
        if (trigger !== 'enter'){
            scene.trigger = {x: size - trigger.y - trigger.h, y: trigger.x, w: trigger.h, h: trigger.w};
        }
        scene.steps.forEach((step) => turnStep(step, size));
    });
}

// ---- The timeline ----
// A scene's steps are laid out once, when it starts, as a flat list of "parts", each with the frame it starts
// on and the frame it ends on. Everything that is in `parallel` just starts on the same frame.

function framesFor(seconds){
    return Math.max(1, Math.round(seconds * FRAME_RATE));
}

function layOut(steps, start, parts){
    let at = start;
    steps.forEach(function(step){
        if (step.parallel){
            let latest = at;
            step.parallel.forEach(function(branch){
                latest = Math.max(latest, layOut(Array.isArray(branch) ? branch : [branch], at, parts));
            });
            at = latest;
            return;
        }
        // taking someone away is instant, and a line of dialogue is only on its own until its Continue button shows
        // (a flash is a frame longer than it looks: the frame a scene ends on is not painted)
        const length = 'remove' in step ? 1 : 'say' in step || 'title' in step ? framesFor(CONTINUE_DELAY_SECONDS) :
            'flash' in step ? framesFor((step.hold || 0) + (step.duration || 0)) + (step.duration ? 1 : 0) : framesFor('wait' in step ? step.wait : step.duration);
        parts.push({step: step, start: at, end: at + length, done: false});
        at += length;
    });
    return at;
}

// ---- Who is who ----

function playersOf(room){
    return Object.values(room.players);
}

// The things in the room that a name stands for.
function whoIs(room, name){
    if (name === 'players'){
        return playersOf(room);
    }
    if (name === 'trigger'){
        const player = room.players[room.scene.triggerId] || playersOf(room)[0];
        return player ? [player] : [];
    }
    return room.enemies.concat(room.allies, room.friends).filter((guy) => guy.actorId === name);
}

// A camera target is a name (the first one it stands for) or a square.
function placeOf(room, target){
    if (isNear(target)){
        const place = placeOf(room, target.near);
        return place ? {x: place.x + target.dx, y: place.y + target.dy} : null;
    }
    if (typeof target !== 'string'){
        return {x: target.x, y: target.y};
    }
    const guy = whoIs(room, target).find((one) => one.pos);
    return guy ? {x: guy.pos.x, y: guy.pos.y} : null; // null: they are not here (dead before the scene began, say)
}

// ---- Playing ----

function inside(area, pos){
    return pos.x >= area.x && pos.x < area.x + area.w && pos.y >= area.y && pos.y < area.y + area.h;
}

function triggered(room, scene){
    if (scene.trigger === 'enter'){
        return playersOf(room)[0] || null;
    }
    return playersOf(room).find((player) => inside(scene.trigger, player.pos)) || null;
}

function start(room, scene, player){
    const parts = [];
    const total = layOut(scene.steps, 0, parts);
    room.scenesSeen[scene.id] = true; // seen from the moment it starts: nobody gets to start it a second time
    room.scene = {
        id: scene.id,
        triggerId: player.id,
        time: 0,
        total: total,
        parts: parts,
        camera: {x: player.pos.x, y: player.pos.y},
    };
}

function turn(guy, direction){
    guy.pos.direction = direction;
    if (guy.animation && guy.hotbar){ // a player: turn the picture too, since nobody is running their animation now
        guy.image = getHeroImage(direction, guy.animation);
    }
}

// How many of `squares` have been walked by the time a step is `progress` (0 to 1) of the way through: they are spread
// evenly, so with as many frames as squares it is exactly one a frame. (The little extra keeps a sum like 7 / 18 * 18,
// which comes out a hair under 7, from taking that square a frame late.)
function squaresTaken(progress, squares){
    return progress >= 1 ? squares : Math.floor(progress * squares + 1e-9);
}

// Where someone is when they have taken `taken` of the squares from `from` to `to`, and which way they face. They
// walk the way they would in the game: across first, then up or down, one square at a time.
function walkedTo(from, to, taken){
    const across = Math.abs(to.x - from.x);
    const down = Math.abs(to.y - from.y);
    const sideways = to.x > from.x ? RIGHT : LEFT;
    const vertical = to.y > from.y ? DOWN : UP;
    const x = from.x + Math.sign(to.x - from.x) * Math.min(taken, across);
    const y = from.y + Math.sign(to.y - from.y) * Math.min(Math.max(taken - across, 0), down);
    // facing the square they are about to step to, or the last one they stepped to when they have arrived
    const heading = Math.min(taken, across + down - 1) < across ? sideways : vertical;
    return {x: x, y: y, direction: across + down == 0 ? null : heading};
}

// Does a part's work for this frame; `progress` is how far through it is, 0 to 1.
function doPart(room, part, progress){
    const scene = room.scene;
    const step = part.step;
    if ('move' in step){
        if (!part.from){
            part.from = new Map(); // where each of them was when it began
            part.goal = new Map(); // and where they are going
            const level = step.align ? placeOf(room, step.align.with) : null;
            whoIs(room, step.move).forEach(function(guy){
                const from = {x: guy.pos.x, y: guy.pos.y};
                part.from.set(guy, from);
                // level with someone: their column or row, and where it already is on the other axis
                part.goal.set(guy, !step.align ? step.to : !level ? from :
                    {x: step.align.axis === 'x' ? Math.round(level.x) : from.x, y: step.align.axis === 'y' ? Math.round(level.y) : from.y});
            });
        }
        part.from.forEach(function(from, guy){
            const to = part.goal.get(guy);
            const squares = Math.abs(to.x - from.x) + Math.abs(to.y - from.y);
            const here = walkedTo(from, to, squaresTaken(progress, squares));
            guy.pos.x = here.x;
            guy.pos.y = here.y;
            if (here.direction){
                turn(guy, here.direction);
            }
        });
    }
    else if ('follow' in step){
        const place = placeOf(room, step.follow);
        if (place){
            scene.camera.x = Math.round(place.x);
            scene.camera.y = Math.round(place.y);
        }
    }
    else if ('shoot' in step){
        if (!part.ready){
            part.ready = true;
            const shooter = whoIs(room, step.shoot).find((guy) => guy.pos);
            const target = placeOf(room, step.at);
            if (shooter && target){
                part.from = {x: Math.round(shooter.pos.x), y: Math.round(shooter.pos.y)};
                part.to = {x: Math.round(target.x), y: Math.round(target.y)};
                part.bolt = {pos: {x: part.from.x, y: part.from.y, direction: null}, type: step.type || 'evilbolt'};
            }
        }
        if (part.bolt){
            const squares = Math.abs(part.to.x - part.from.x) + Math.abs(part.to.y - part.from.y);
            const here = walkedTo(part.from, part.to, squaresTaken(progress, squares));
            part.bolt.pos.x = here.x;
            part.bolt.pos.y = here.y;
            const at = room.projectiles.indexOf(part.bolt);
            if (progress >= 1){
                if (at >= 0) room.projectiles.splice(at, 1); // it has hit
            }
            else if (at < 0){
                room.projectiles.push(part.bolt);
            }
        }
    }
    else if ('remove' in step){
        if (progress >= 1){
            whoIs(room, step.remove).filter((guy) => !Object.values(room.players).includes(guy)).forEach(function(guy){
                [room.enemies, room.allies, room.friends].forEach(function(list){
                    const at = list.indexOf(guy);
                    if (at >= 0) list.splice(at, 1);
                });
            });
        }
    }
    else if ('camera' in step){
        part.from = part.from || {x: Math.round(scene.camera.x), y: Math.round(scene.camera.y)};
        const target = placeOf(room, step.camera);
        if (target){
            // the camera moves a square at a time too, the same way a character does
            const to = {x: Math.round(target.x), y: Math.round(target.y)};
            const squares = Math.abs(to.x - part.from.x) + Math.abs(to.y - part.from.y);
            const here = walkedTo(part.from, to, squaresTaken(progress, squares));
            scene.camera.x = here.x;
            scene.camera.y = here.y;
        }
    }
}

function finish(room){
    room.scene = null;
}

// The lines being said whose Continue button is showing: time stands still until a player presses it.
function lineWaiting(scene){
    return scene.parts.filter((part) => ('say' in part.step || 'title' in part.step) && !part.continued && scene.time >= part.end);
}

// One frame. Returns true while the scene is on.
function advance(room){
    const scene = room.scene;
    if (lineWaiting(scene).length > 0){
        return true;
    }
    scene.time += 1;
    scene.parts.forEach(function(part){
        if (part.done || scene.time <= part.start){
            return;
        }
        const progress = Math.min(1, (scene.time - part.start) / (part.end - part.start));
        doPart(room, part, progress);
        part.done = progress >= 1;
    });
    if (scene.time >= scene.total && lineWaiting(scene).length == 0){
        finish(room);
        return false;
    }
    return true;
}

// A player pressed Continue: the lines waiting for it are done and the scene carries on. (A press before the button
// has shown does nothing.)
function continueScene(room){
    if (!room.scene){
        return;
    }
    lineWaiting(room.scene).forEach((part) => { part.continued = true; });
}

// Called every frame for a room with players in it. Returns true if a scene is playing (or has just begun),
// which means the room must not do anything else this frame.
function runScenes(room){
    if (!room.scene){
        const scenes = room.scenes || [];
        for (let i = 0; i < scenes.length; ++i){
            if (room.scenesSeen && room.scenesSeen[scenes[i].id]){
                continue;
            }
            const player = triggered(room, scenes[i]);
            if (player){
                start(room, scenes[i], player);
                break;
            }
        }
        if (!room.scene){
            return false;
        }
    }
    advance(room);
    return true;
}

// Plays the rest of the scene at once: everyone and the camera end up where it would have left them.
function skipScene(room){
    const scene = room.scene;
    if (!scene){
        return;
    }
    scene.parts.forEach(function(part){
        if (!part.done){
            doPart(room, part, 1);
            part.done = true;
        }
    });
    finish(room);
}

// ---- What clients are told ----

// The camera and the speech bubbles of the scene that is playing (nothing if none is).
function describeScene(room){
    const scene = room.scene;
    if (!scene){
        return undefined;
    }
    const bubbles = [];
    scene.parts.forEach(function(part){
        if (!('say' in part.step) || scene.time <= part.start || scene.time > part.end || part.continued){
            return;
        }
        whoIs(room, part.step.say).forEach(function(guy){
            if (guy.pos){
                bubbles.push({x: guy.pos.x, y: guy.pos.y, text: part.step.text});
            }
        });
    });
    // a title card that is up: until a player continues
    const card = scene.parts.find((part) => 'title' in part.step && scene.time > part.start && scene.time <= part.end && !part.continued);
    const described = {camera: {x: scene.camera.x, y: scene.camera.y}, bubbles: bubbles, canContinue: lineWaiting(scene).length > 0};
    if (card){
        described.title = card.step.title;
        if (card.step.on === 'white'){
            described.titleOnWhite = true;
        }
    }
    // a flash that is going on: full white when it starts, fading out to nothing by its end
    const flashing = scene.parts.find((part) => 'flash' in part.step && scene.time > part.start && scene.time <= part.end);
    if (flashing){
        // solid white for the hold, then a straight fade down to nothing by the last frame
        const held = flashing.step.hold ? framesFor(flashing.step.hold) : 0;
        if (!flashing.step.duration){
            described.flash = 1; // no fade: white all the way to its end
        }
        else {
            const fading = flashing.end - flashing.start - 1 - held;
            const into = scene.time - flashing.start - 1; // 0 on the first frame of the flash
            described.flash = into < held ? 1 : Math.max(0, 1 - (into - held + 1) / fading);
        }
    }
    return described;
}
