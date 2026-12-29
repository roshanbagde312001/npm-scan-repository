// Works out the full address of each router, and what runs before it.
//   app.use('/api', checkLogin, userRouter)  ->  prefix '/api', checkLogin runs first
const path = require('node:path');

// path.join('', '') gives '.', which is not a real address
function joinPaths(prefix, rest) {
  return prefix || rest ? path.posix.join(prefix, rest) : '';
}

// Middleware added with use() on this router before a certain point
function middlewareBefore(uses, owner, index, routePath) {
  return uses
    .filter((use) => use.owner === owner && use.index < index && use.routers.length === 0 && routePath.startsWith(use.path))
    .flatMap((use) => use.handlers.filter((handler) => !handler.handlesErrors));
}

function errorHandlersAfter(uses, owner, index) {
  return uses
    .filter((use) => use.owner === owner && use.index > index)
    .flatMap((use) => use.handlers.filter((handler) => handler.handlesErrors));
}

// A router can be mounted in several places, so this gives a list
function findPlaces(uses, owner, seen = []) {
  const mounts = uses.filter((use) => use.routers.includes(owner));
  if (mounts.length === 0 || seen.includes(owner)) return [{ prefix: '', before: [], after: [] }];

  return mounts.flatMap((mount) =>
    findPlaces(uses, mount.owner, [...seen, owner]).map((parent) => ({
      prefix: joinPaths(parent.prefix, mount.path),
      before: [...parent.before, ...middlewareBefore(uses, mount.owner, mount.index, mount.path), ...mount.handlers],
      after: [...errorHandlersAfter(uses, mount.owner, mount.index), ...parent.after],
    })));
}

module.exports = { joinPaths, findPlaces, middlewareBefore, errorHandlersAfter };
