// Finds every Express route in the given files
const { readModule, readText, resolve, memberOf, originOf, textOf, placeOf, childrenOf, propertyName, isMember, isCall, isFunction } = require('@backend-flow/code-reader');
const { joinPaths, findPlaces, middlewareBefore, errorHandlersAfter } = require('./mounts');

const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete', 'options', 'head', 'all'];

// The names a loop gives to one item:  (route) => ...  or  ({ path, router }) => ...
function bindItem(pattern, item, module, scope) {
  const names = new Map(scope);
  const value = resolve(item, { module, scope });
  if (pattern?.type === 'Identifier') names.set(pattern.name, { bound: value });
  if (pattern?.type === 'ObjectPattern') {
    for (const { key, value: target } of pattern.properties) {
      if (key && target.type === 'Identifier') names.set(target.name, { bound: memberOf(value, key.name) });
    }
  }
  return names;
}

// list.forEach((item) => ...)  or  for (const item of list) ...   when the list is written in the code
function findLoop(node, context) {
  let list;
  let pattern;
  let body;
  if (node.type === 'ForOfStatement' && node.left.type === 'VariableDeclaration') {
    list = node.right;
    pattern = node.left.declarations[0].id;
    body = node.body;
  } else if (isCall(node) && isMember(node.callee) && propertyName(node.callee) === 'forEach' && isFunction(node.arguments[0])) {
    list = node.callee.object;
    [pattern] = node.arguments[0].params;
    body = node.arguments[0].body;
  }
  const value = list && resolve(list, context);
  return value?.node?.type === 'ArrayExpression' ? { items: value.node.elements.filter(Boolean), from: value.module, pattern, body } : null;
}

// addRoutes(app)  ->  the function addRoutes, with its parameter set to our app
function findSetup(call, context) {
  const value = resolve(call.callee, context);
  if (!isFunction(value?.node)) return null;
  const scope = new Map(value.scope);
  let hasOwner = false;
  value.node.params.forEach((param, i) => {
    const given = call.arguments[i];
    if (param.type !== 'Identifier' || !given || !findOwner(given, context)) return;
    scope.set(param.name, { bound: resolve(given, context) ?? { module: context.module } });
    hasOwner = true;
  });
  return hasOwner ? { node: value.node, body: value.node.body, module: value.module, scope } : null;
}

// Every call in the code, in the order it runs, with the names it can use
function findCalls(node, context, skip, calls = [], depth = 0) {
  if (skip.has(node) && depth === 0) return calls;

  const loop = findLoop(node, context);
  if (loop) {
    for (const item of loop.items) {
      const scope = bindItem(loop.pattern, item, loop.from, context.scope);
      findCalls(loop.body, { ...context, scope }, skip, calls, depth);
    }
    return calls;
  }
  const call = node.type === 'ExpressionStatement' && isCall(node.expression) ? node.expression : null;
  if (call) {
    const setup = depth < 5 ? findSetup(call, context) : null;
    if (setup) {
      skip.add(setup.node);
      findCalls(setup.body, { module: setup.module, scope: setup.scope }, skip, calls, depth + 1);
      return calls;
    }
    calls.push({ call, context });
  }
  childrenOf(node).forEach((child) => findCalls(child, context, skip, calls, depth));
  return calls;
}

// The router or app that a name stands for. Two files using the same router get the same answer.
function findOwner(node, context) {
  if (node.type !== 'Identifier') return null;
  const origin = originOf(node, context);
  if (origin) return /express|router/i.test(origin.name) ? resolve(node, context)?.node ?? node.name : null;
  // Inside a function like (app) => { app.get(...) } we can only go by the name
  return /app|router|server/i.test(node.name) && !resolve(node, context) ? `${context.module.file}:${node.name}` : null;
}

function isRouter(value) {
  return isCall(value?.node) && /Router$/.test(textOf(value.node.callee, value.module));
}

function readPath(node, context) {
  const text = node && readText(node, context);
  if (typeof text === 'string') return text;
  if (['TemplateLiteral', 'RegExpLiteral', 'ArrayExpression'].includes(node?.type)) return textOf(node, context.module, 60);
  return '(unknown path)';
}

function readHandlers(nodes, context) {
  return nodes.flatMap((node) => {
    const value = resolve(node, context);
    // [checkLogin, checkRole], written here or saved in a variable
    if (value?.node?.type === 'ArrayExpression') return readHandlers(value.node.elements.filter(Boolean), value);
    const handlesErrors = isFunction(value?.node) && value.node.params.length === 4;
    return [{ node, module: context.module, scope: context.scope, handlesErrors }];
  });
}

function readUse(call, owner, context, index) {
  const [first, ...rest] = call.arguments;
  const routerOf = (node) => {
    const value = resolve(node, context);
    return isRouter(value) ? value.node : null;
  };
  let path = first ? readText(first, context) : null;
  // app.use(config.prefix, router): there is a prefix, but we cannot know it
  if (path === null && !routerOf(first) && rest.some(routerOf) && !resolve(first, context)?.node && !originOf(first, context)) path = '(unknown path)';

  const items = path === null ? call.arguments : rest;
  return {
    owner,
    index,
    path: path ?? '',
    routers: items.map(routerOf).filter(Boolean),
    handlers: readHandlers(items.filter((item) => !routerOf(item)), context),
  };
}

// router.route('/x').get(a).post(b)  ->  the '/x' and the router
function findRouteStart(node) {
  let current = node;
  while (isCall(current) && isMember(current.callee)) {
    if (propertyName(current.callee) === 'route') return { path: current.arguments[0], router: current.callee.object };
    current = current.callee.object;
  }
  return null;
}

function findRoutes(files) {
  const uses = [];
  const found = [];
  const skip = new Set(); // functions like addRoutes, already read where they are called
  let index = 0;

  // The first round only fills skip, because a file can be read before the file that uses it
  const modules = files.map(readModule);
  modules.forEach((module) => findCalls(module.tree.program, { module }, skip));

  for (const module of modules) {
    for (const { call: statementCall, context } of findCalls(module.tree.program, { module }, skip)) {
      const start = findRouteStart(statementCall);
      const chain = [];
      for (let call = statementCall; isCall(call) && isMember(call.callee); call = call.callee.object) {
        chain.unshift(call);
        if (!start) break;
      }

      for (const call of chain) {
        const name = propertyName(call.callee);
        const owner = findOwner(start ? start.router : call.callee.object, context);
        if (!owner) continue;
        index += 1;

        if (name === 'use' && !start) {
          uses.push(readUse(call, owner, context, index));
        } else if (HTTP_METHODS.includes(name)) {
          const pathNode = start ? start.path : call.arguments[0];
          const handlers = readHandlers(start ? call.arguments : call.arguments.slice(1), context);
          if (handlers.length === 0) continue; // app.get('setting') is not a route
          const place = placeOf(call.callee.property, context.module);
          found.push({ method: name, path: readPath(pathNode, context), owner, index, handlers, ...place });
        }
      }
    }
  }

  return found.flatMap(({ owner, index: at, ...route }) =>
    findPlaces(uses, owner).map((parent) => ({
      ...route,
      path: joinPaths(parent.prefix, route.path),
      before: [...parent.before, ...middlewareBefore(uses, owner, at, route.path)],
      errorHandlers: [...errorHandlersAfter(uses, owner, at), ...parent.after],
    })));
}

module.exports = { findRoutes };
