
module.exports = {
    createWall,
    createLava,
    createHole,
    createCorpse,
    handleObstacles,
    createObstacles,
    lookUpObstacle,
    addObstacle,
    removeObstacle,
}

function hurt(guy){
    guy.takeDamage(guy, 1);
}

function kill(guy){
    guy.hp = 0;
}

function createWall(pos, dimensions){
    return {
        pos: pos,
        dimensions: dimensions,
        unpassable: true,
        image: "stone",
    };
}

function createLava(pos, dimensions){
    return{
        pos: pos,
        dimensions: dimensions,
        actionFunc: hurt,
        unpassable: false,
        image: "fire",
    }
}

function createHole(pos, dimensions){
    return{
        pos: pos,
        dimensions: dimensions,
        actionFunc: kill,
        unpassable: false,
        image : "black",
    }
}

function createCorpse(pos, dimensions){
    return{
        pos: pos,
        dimensions: dimensions,
        actionFunc: function(guy){},
        unpassable: false,
        dead: true,
        image : "corpse",
    }
}

function lookUpObstacle(pos, obstacles){
    let lookup = obstacles.lookup;
    const x = pos.x;
    const y = pos.y;
    if (lookup[x] && lookup[x][y]){
        return lookup[x][y];
    }
    return null;
}

function addObstacleToHash(hash, obstacle){
    let data = {unpassable: obstacle.unpassable,
        actionFunc: obstacle.actionFunc,
        dead: obstacle.dead};
    const xLength = obstacle.dimensions.x;
    const yLength = obstacle.dimensions.y;
    const x = obstacle.pos.x;
    const y = obstacle.pos.y;
    for (let i = 0; i < xLength; ++i){
        if (!hash[x + i]){
            hash[x + i] = {};
        }
        for (let k = 0; k < yLength; ++k){
            hash[x + i][y + k] = data;
        }
    }
}

function obstacleHash(obstacles){
    let hash = {};
    obstacles.forEach(function(obstacle){
        addObstacleToHash(hash, obstacle)
    });
    return hash;
}

function createObstacles(obstacles){
    return {content: obstacles,
            lookup: obstacleHash(obstacles)};
}

function addObstacle(state, obstacle){
    state.obstacles.content.push(obstacle);
    addObstacleToHash(state.obstacles.lookup, obstacle);
}

function removeObstacle(state, obstacle){
    let obstacles = state.obstacles.content;
    let hash = state.obstacles.lookup;
    const xLength = obstacle.dimensions.x;
    const yLength = obstacle.dimensions.y;
    const x = obstacle.pos.x;
    const y = obstacle.pos.y;
    for (let i = 0; i < obstacles.length; ++i){
        if (obstacles[i] == obstacle){
            obstacles.splice(i, 1);
            break;
        }
    }
    for (let i = 0; i < xLength; ++i){
        for (let k = 0; k < yLength; ++k){
            delete hash[x + i][y + k];
        }
    }
}

function handleObstacles(state){
    state.all.forEach(function(guy){
        if (guy.pos){
            let obstacle = lookUpObstacle(guy.pos, state.obstacles);
            if (obstacle && obstacle.actionFunc){
                obstacle.actionFunc(guy);
            }
        }
    });
}