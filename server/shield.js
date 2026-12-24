// Shields. A shield belongs to the entity it protects (entity.shield) and is never stored as a position: its
// ring is worked out from entity.pos whenever it is needed, so it moves with its owner however they move.
//
//   entity.shield = {hp, totalHp, range, move}
//     range: how far out the ring stands (1 is the 8 squares around the owner; more is a bigger ring)
//     move:  the spell that made it; it levels up each time something hits the shield
//
// Enemies walk through a shield (it is not an obstacle). Hostile projectiles are checked against it from the
// game loop (see applyShields): single shots are stopped (a shot with several uses left only loses one per
// tick it overlaps, so it can get through), waves and other area attacks only damage it.

const { EVERYONE } = require('./constants.js');

module.exports = {
    giveShield,
    clearShield,
    applyShields,
    paintableShield,
    onShieldRing,
}

function giveShield(entity, hp, range, move){
    entity.shield = {hp: hp, totalHp: hp, range: range, move: move};
}

function clearShield(entity){
    entity.shield = null;
}

// What clients are told: enough to draw the ring.
function paintableShield(entity){
    const shield = entity.shield;
    return shield ? {hp: shield.hp, totalHp: shield.totalHp, range: shield.range} : null;
}

// Is `pos` one of the squares of `holder`'s ring (the squares exactly `range` out, in every direction)?
function onShieldRing(holder, pos){
    const dx = Math.abs(pos.x - holder.pos.x);
    const dy = Math.abs(pos.y - holder.pos.y);
    return Math.max(dx, dy) === holder.shield.range;
}

function shieldHolders(state){
    return Object.values(state.players).concat(state.allies, state.enemies)
        .filter((guy) => guy.shield && guy.pos);
}

function teamOf(shooter){
    return typeof shooter === "number" ? shooter : (shooter ? shooter.team : undefined);
}

// Only what would hurt the holder counts: it has to be aimed at the holder's side, not heal, and not come
// from the holder's own side (a friend's boost or heal passes straight through, and so does your own fire).
function harmful(proj, holder){
    if (proj.targetTeam !== holder.team && proj.targetTeam !== EVERYONE){
        return false;
    }
    if (proj.damage < 0){
        return false;
    }
    return teamOf(proj.shooter) !== holder.team;
}

// Waves, rings, auras and the like (anything drawn as an area), and the magic orb, which keeps going
// through whatever it touches.
function isAreaAttack(proj){
    return Array.isArray(proj.area) || proj.type === "magicorb";
}

function touchesRing(proj, holder){
    if (Array.isArray(proj.area)){
        return proj.area.some((pos) => onShieldRing(holder, pos));
    }
    return onShieldRing(holder, proj.pos); // the orb, like a shot, is on a single square
}

// A shot that moves one square a tick is checked twice a tick, from the same square: remember where each
// shot last struck each shield so that counts as one overlap (one use) and not two.
const lastStrike = new WeakMap();

function strikeKey(proj, holder){
    return [proj.pos.x, proj.pos.y, holder.pos.x, holder.pos.y, holder.shield.range].join(",");
}

function alreadyStruck(proj, holder){
    const seen = lastStrike.get(proj);
    return !!seen && seen.get(holder) === strikeKey(proj, holder);
}

function noteStrike(proj, holder){
    let seen = lastStrike.get(proj);
    if (!seen){
        seen = new Map();
        lastStrike.set(proj, seen);
    }
    seen.set(holder, strikeKey(proj, holder));
}

function hurtShield(holder, damage){
    const shield = holder.shield;
    shield.hp = Math.round((shield.hp - damage) * 10) / 10;
    if (shield.move){
        require('./moves.js').xpBusiness(shield.move); // every hit levels the spell that made it
    }
    if (shield.hp <= 0){
        clearShield(holder);
    }
}

// Run for every projectile before it is checked against its targets. Each shield the projectile overlaps
// is hurt by it. A blockable shot (see `blockable` in projectile.js) also uses up one of its uses; when
// none are left it is gone, and the caller should skip its normal collisions.
function applyShields(state, proj){
    if (!proj.pos){
        return;
    }
    const blocks = proj.blockable === true;
    if (!blocks && !isAreaAttack(proj)){
        return;
    }
    shieldHolders(state).forEach(function(holder){
        if (!holder.shield || (blocks && !(proj.numUses > 0))){
            return;
        }
        if (!harmful(proj, holder) || !touchesRing(proj, holder)){
            return;
        }
        if (blocks){
            if (alreadyStruck(proj, holder)){
                return;
            }
            noteStrike(proj, holder);
            hurtShield(holder, proj.damage > 0 ? proj.damage : 1);
            proj.numUses -= 1;
            if (proj.numUses <= 0){
                proj.range = 0;
            }
        }
        else if (proj.damage > 0){
            hurtShield(holder, proj.damage);
        }
    });
}
