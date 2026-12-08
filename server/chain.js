// A "chain" wraps a function so effects (slow, freeze, armor, invincible...) can change what it
// returns without ever touching the underlying stat. Nothing is saved or restored: while an
// effect is active it has a handler on the chain, and when it ends the handler is removed, so the
// function simply goes back to its normal answer, whatever order effects came and went in.
//
//   const speed = createChain((entity) => entity.speed);
//   speed.add("slow", 5, (next, entity) => next(entity) * 2);   // call the rest, then change it
//   speed.add("freeze", 10, () => Infinity);                    // never calls next: has the last word
//   speed(entity);   // freeze runs first (higher priority); it ends the chain, slow is never asked
//   speed.remove("freeze");
//   speed(entity);   // now slow runs, then the base function
//
// A handler is (next, ...args). `next(...newArgs)` runs the handlers below it and finally the base
// function; `next()` with no arguments passes along the original ones. Not calling next stops the
// chain there. Higher priority runs first.
//
// A priority is a slot: when several handlers share one, only the most recently added is active
// (it shadows the older ones). If it is removed, the next most recent takes over again. So two
// freezes don't stack, and a speed boost and a slow at the same priority fight it out by whichever
// hit last. Adding a name that is already on the chain replaces that handler (as the newest).

module.exports = {
    createChain,
    getSpeed,
    isTransparent,
    getRegen,
};

function createChain(base) {
    const handlers = []; // { name, priority, fn }, highest priority first

    function run(index, args) {
        if (index >= handlers.length) return base(...args);
        const current = handlers[index];
        // older handlers at the same priority are shadowed by this one
        let after = index + 1;
        while (after < handlers.length && handlers[after].priority === current.priority) after++;
        return current.fn((...passed) => run(after, passed.length ? passed : args), ...args);
    }

    function chain(...args) {
        // the common case (nothing active) skips all the wrapping
        return handlers.length === 0 ? base(...args) : run(0, args);
    }

    chain.add = function (name, priority, fn) {
        chain.remove(name);
        // before anything at the same priority: the newest comes first
        let at = handlers.findIndex((handler) => handler.priority <= priority);
        if (at < 0) at = handlers.length;
        handlers.splice(at, 0, { name, priority, fn });
    };

    chain.remove = function (name) {
        const at = handlers.findIndex((handler) => handler.name === name);
        if (at >= 0) handlers.splice(at, 1);
    };

    chain.has = (name) => handlers.some((handler) => handler.name === name);

    return chain;
}

/**
 * How many ticks an entity waits between actions (bigger = slower), with effects applied.
 * `entity.speed` is only the base value. Entities not made by makeEntity have no chains.
 */
function getSpeed(entity) {
    return entity.chains ? entity.chains.speed(entity) : entity.speed;
}

/** Whether enemies ignore this entity, with effects applied. `entity.transparent` is the base value. */
function isTransparent(entity) {
    return entity.chains ? entity.chains.transparent(entity) : entity.transparent === true;
}

/** How much health an entity gets back each tick, with effects applied. The base is 0. */
function getRegen(entity) {
    return entity.chains ? entity.chains.regen(entity) : 0;
}
