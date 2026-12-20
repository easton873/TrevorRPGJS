// "Routes" for data that doesn't change while the game runs.
//
// Instead of resending it inside every game frame, a client asks for it once:
//     client -> engine   'static', routeName
//     engine -> client   'staticData', routeName, data      (data is null for an unknown route)
// and caches the answer (see frontend/js/net/static-data.js).
//
// To add a route, add an entry to createStaticRoutes below.

const { HIRES } = require('./allies.js');
const { getTeacherMoves } = require('./friends.js');

module.exports = {
    createStaticRoutes,
    teacherCatalog,
};

/** Every move a teacher sells, by name. Also the only moves a client may add to itself. It doesn't depend on
 * a teacher being in the safe place: clients ask for it when they join, before the teacher has moved in. */
function teacherCatalog(game){
    return getTeacherMoves();
}

function createStaticRoutes(game){
    return {
        teacherMoves: () => teacherCatalog(game),
        hires: () => HIRES,
    };
}
