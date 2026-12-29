// Finds the real function behind a route handler
const { resolve, originOf, returnValueOf, textOf, placeOf, isFunction, isCall } = require('@backend-flow/code-reader');

// function allow(role) { return (req, res, next) => ... }  ->  the inner function
function returnedFunction(value) {
  const result = returnValueOf(value);
  const inner = resolve(result.node, result);
  return isFunction(inner?.node) ? inner : null;
}

function findFunction(value, steps = 0) {
  if (!value?.node || steps > 5) return null;
  if (isFunction(value.node)) return value;
  if (!isCall(value.node)) return null;

  // asyncHandler(controller.list)  ->  controller.list
  // But in methodOverride((req) => ...) the function is only a setting: it has no res.
  const given = value.node.arguments.map((argument) => findFunction(resolve(argument, value), steps + 1)).filter(Boolean);
  const wrapped = given.findLast(({ node }) => /^_*(res|response|reply)?$/i.test(node.params[1]?.name ?? 'none'));
  if (wrapped) return wrapped;

  const maker = resolve(value.node.callee, value);
  return isFunction(maker?.node) ? returnedFunction(maker) ?? given.at(-1) ?? null : null;
}

function describeHandler({ node, module, scope }, type) {
  const value = findFunction(resolve(node, { module, scope }));
  const place = value ? placeOf(value.node, value.module) : placeOf(node, module);
  const name = isFunction(node) ? 'inline handler' : textOf(node, module, 60);
  const origin = value ? null : originOf(node, { module, scope });

  return {
    // allow('admin') and allow('buyer') share code, but they are different steps
    id: value ? `${place.file}:${value.node.start}${isCall(node) ? name : ''}` : name,
    name,
    type,
    ...place,
    value,
    note: value ? undefined : origin ? `From the package ${origin.name}` : 'The code of this function was not found',
  };
}

module.exports = { describeHandler };
