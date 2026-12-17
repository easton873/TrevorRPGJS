// "Routes" for data that doesn't change while the game runs.
//
// Instead of resending it inside every game frame, a client asks for it once:
//     client -> engine   'static', routeName
//     engine -> client   'staticData', routeName, data      (data is null for an unknown route)
// and caches the answer (see frontend/js/net/static-data.js).
//
// To add a route, add an entry to createStaticRoutes below.

const { HIRES, PARTY_CAP } = require('./allies.js');

module.exports = {
    createStaticRoutes,
    teacherCatalog,
};

/** Every move a teacher sells, by name. Also the only moves a client may add to itself. */
function teacherCatalog(game){
    const catalog = {};
    game.states.forEach(function(state){
        state.friends.forEach(function(friend){
            if (friend.type == "teacher" && friend.moves){
                Object.assign(catalog, friend.moves);
            }
        });
    });
    return catalog;
}

function createStaticRoutes(game){
    return {
        teacherMoves: () => teacherCatalog(game),
        hires: () => ({ hires: HIRES, partyCap: PARTY_CAP }),
    };
}
