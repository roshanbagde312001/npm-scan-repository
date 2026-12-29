// Follows the code of one route from start to end and builds its flowchart.
//
// The main idea: an "exit" is a loose arrow, { from: box, label }, waiting for its next box.
// Every function here takes the loose arrows that lead into a piece of code,
// and gives back the loose arrows that come out of it. No arrows out means the path ended.
const { textOf, placeOf, childrenOf, scopeOf, propertyName, resolve, isFunction, isMember, isCall } = require('@backend-flow/code-reader');
const { classifyCall, hasSteps, roleOfFile } = require('./calls');
const { describeHandler } = require('./handlers');

const MAX_BOXES = 400;
const MAX_DEPTH = 15;
const LOOP_METHODS = ['forEach', 'map', 'filter', 'some', 'every', 'find', 'findIndex', 'flatMap', 'reduce'];

function buildFlow(route) {
  const nodes = [];
  const edges = [];
  const calls = []; // which function calls which, for the architecture map

  // ---- Drawing ----

  function connect(exits, target) {
    for (const { from, label } of exits) {
      const exists = edges.some((edge) => edge.source === from && edge.target === target && edge.label === label);
      if (!exists) edges.push({ source: from, target, label });
    }
  }

  function addBox(box, exits) {
    const id = `n${nodes.length}`;
    nodes.push({ id, ...box });
    connect(exits, id);
    return [{ from: id, responded: exits.length > 0 && exits.every((exit) => exit.responded) }];
  }

  const label = (exits, text) => exits.map((exit) => ({ ...exit, label: text }));

  function snippet(node, module) {
    const lines = module.code.slice(node.start, node.end).split('\n');
    const indent = Math.min(...lines.slice(1).filter((line) => line.trim()).map((line) => line.search(/\S/)), Infinity);
    const clean = lines.map((line, i) => (i === 0 || indent === Infinity ? line : line.slice(indent)));
    return clean.length > 14 ? [...clean.slice(0, 14), '…'].join('\n') : clean.join('\n');
  }

  const boxFor = (node, context) => ({ ...placeOf(node, context.module), code: snippet(node, context.module) });

  // Ordinary lines of code. Lines that follow each other share one box.
  function addCode(node, exits, context) {
    const text = snippet(node, context.module);
    const last = nodes.at(-1);
    if (exits.length === 1 && !exits[0].label && last?.type === 'code' && exits[0].from === last.id) {
      last.code += `\n${text}`;
      return exits;
    }
    return addBox({ type: 'code', name: 'Code', ...placeOf(node, context.module), code: text }, exits);
  }

  // ---- Functions ----

  // Runs through a function. roles says which names are req, res and next.
  function followFunction(value, exits, context, roles) {
    const { node } = value;
    const scope = scopeOf(node, value.scope);
    // Keep what we know about the parameters
    value.scope?.forEach((item, name) => { if (item?.bound && node.params.some((param) => param.name === name)) scope.set(name, item); });
    const inner = { ...context, module: value.module, self: value.self, scope, roles, returns: [], breaks: null, continues: null };
    const end = node.body.type === 'BlockStatement'
      ? followBlock(node.body.body, exits, inner)
      : followReturn(node.body, exits, inner);
    return [...end, ...inner.returns];
  }

  // A function written inside this one can still use its res and next
  function followCallback(node, exits, context) {
    const roles = new Map(context.roles);
    scopeOf(node).forEach((_, name) => roles.delete(name));
    return followFunction({ node, module: context.module, scope: context.scope, self: context.self }, exits, context, roles);
  }

  function followProjectCall(call, value, exits, context) {
    const { file, line } = placeOf(value.node, value.module);
    const className = value.self?.node?.id?.name;
    const text = textOf(call.callee, context.module, 60);
    const name = isFunction(call.callee) ? 'inline function' : className ? text.replace(/^this\./, `${className}.`) : text;
    const target = { id: `${file}:${value.node.start}`, name, type: roleOfFile(file), file, line };
    calls.push({ source: context.caller, target });

    const repeats = context.stack.includes(value.node);
    const tooBig = context.stack.length >= MAX_DEPTH || nodes.length >= MAX_BOXES;
    const note = repeats ? 'Calls itself again' : tooBig ? 'Not opened, because this flow is very large' : undefined;
    const box = addBox({ type: target.type, name, file, line, code: snippet(call, context.module), note }, exits);
    if (note) return box;

    // A function written inside another one can use the res and next around it
    const roles = new Map(value.scope ? value.roles ?? context.roles : []);
    const names = scopeOf(value.node);
    names.forEach((_, inside) => roles.delete(inside));
    const scope = new Map(value.scope);
    value.node.params.forEach((param, i) => {
      if (param.type !== 'Identifier') return;
      const given = call.arguments[i];
      const role = context.roles.get(given?.name);
      if (role) roles.set(param.name, role);
      const known = isFunction(given) || given?.type === 'Identifier' ? resolve(given, context) : null;
      if (isFunction(known?.node)) scope.set(param.name, { bound: { roles: context.roles, ...known } });
    });
    return followFunction({ ...value, scope }, box, { ...context, caller: target.id, stack: [...context.stack, value.node] }, roles);
  }

  // ---- Expressions ----

  function followEach(list, exits, context) {
    return list.reduce((current, node) => followExpression(node, current, context), exits);
  }

  function followResponse(call, exits, context) {
    let status;
    for (let part = call; isCall(part) && isMember(part.callee); part = part.callee.object) {
      if (['status', 'sendStatus'].includes(propertyName(part.callee))) {
        status = part.arguments[0]?.type === 'NumericLiteral' ? part.arguments[0].value : textOf(part, context.module, 40);
      }
    }
    const method = propertyName(call.callee);
    const name = method === 'redirect' ? 'Redirect' : typeof status === 'number' ? `Response ${status}` : 'Response';
    const box = addBox({ type: 'response', name, status, note: `res.${method}()`, ...boxFor(call, context) }, exits);
    return box.map((exit) => ({ ...exit, responded: true }));
  }

  // promise.then(...), promise.catch(...)
  function followPromise(call, method, exits, context) {
    const caught = [];
    const [first, second] = call.arguments;
    const handler = method === 'catch' ? first : method === 'then' ? second : null;
    const start = handler ? addBox({ type: 'try', name: 'Try', note: 'Errors are handled below', ...boxFor(call, context) }, exits) : exits;
    const inner = handler ? { ...context, throws: caught } : context;
    const current = followExpression(call.callee.object, start, inner);

    const run = (node, into) => {
      if (context.roles.get(node?.name) === 'next') {
        context.errors.push(...addBox({ type: 'error', name: 'next(error)', ...boxFor(call.callee.property, context) }, into));
        return [];
      }
      if (isFunction(node)) return followCallback(node, into, context);
      return into;
    };

    const done = method === 'catch' ? current : run(first, current);
    return handler ? [...done, ...run(handler, [...label(start, 'on error'), ...caught])] : done;
  }

  function followCall(call, exits, context) {
    const { callee } = call;
    const method = isMember(callee) ? propertyName(callee) : null;
    const values = call.arguments.filter((item) => !isFunction(item));
    const callbacks = call.arguments.filter((item) => isFunction(item));

    if (['then', 'catch', 'finally'].includes(method)) return followPromise(call, method, exits, context);

    const found = classifyCall(call, context);
    if (found?.kind === 'response') return followResponse(call, followEach(values, exits, context), context);

    if (found?.kind === 'next') {
      const before = followEach(values, exits, context);
      const isError = call.arguments.length > 0 && call.arguments[0].type !== 'StringLiteral';
      if (isError) context.errors.push(...addBox({ type: 'error', name: 'next(error)', ...boxFor(call, context) }, before));
      else context.nexts.push(...before.map((exit) => ({ ...exit, label: exit.label ?? 'next()' })));
      return [];
    }

    // User.find().sort().limit(): show the first call only
    const chained = isMember(callee) && hasSteps(callee.object, context);
    let current = isMember(callee) ? followExpression(callee.object, exits, context) : exits;
    current = followEach(values, current, context);

    if (found?.kind === 'project') return followProjectCall(call, found.value, current, context);

    if (found?.kind === 'package' && !chained) {
      const { type, name, givesResponse, givesNext } = found;
      const text = textOf(callee, context.module, 60);
      if (name) calls.push({ source: context.caller, target: { id: `package:${name}`, name, type } });
      current = addBox({ type, name: text, note: name ? `Package ${name}` : 'The code of this function was not found', ...boxFor(call, context) }, current);
      // A package that gets next can call it, so the request may go on from here
      if (givesNext) context.nexts.push(...label(current, 'next()'));
      if (givesResponse || givesNext) current = current.map((exit) => ({ ...exit, responded: true }));
    }

    for (const callback of callbacks) {
      if (!hasSteps(callback, context)) continue;
      if (LOOP_METHODS.includes(method) && !found) {
        const loop = addBox({ type: 'loop', name: `For each item: ${textOf(callee, context.module, 50)}`, ...boxFor(call, context) }, current);
        connect(followCallback(callback, label(loop, 'each'), context), loop[0].from);
        current = label(loop, 'done');
      } else {
        current = followCallback(callback, label(current, 'callback'), context);
      }
    }
    return current;
  }

  function followChoice(test, name, branches, exits, context) {
    const box = addBox({ type: 'condition', name, ...boxFor(test, context) }, followExpression(test, exits, context));
    return branches.flatMap(([text, node]) => (node ? followExpression(node, label(box, text), context) : label(box, text)));
  }

  function followExpression(node, exits, context) {
    if (!node || exits.length === 0 || isFunction(node) || !hasSteps(node, context)) return exits;
    if (isCall(node)) return followCall(node, exits, context);

    if (node.type === 'LogicalExpression' && hasSteps(node.right, context)) {
      const branches = {
        '&&': [['Yes', node.right], ['No', null]],
        '||': [['No', node.right], ['Yes', null]],
        '??': [['Missing', node.right], ['Has a value', null]],
      }[node.operator];
      return followChoice(node.left, textOf(node.left, context.module, 90), branches, exits, context);
    }
    if (node.type === 'ConditionalExpression' && (hasSteps(node.consequent, context) || hasSteps(node.alternate, context))) {
      return followChoice(node.test, textOf(node.test, context.module, 90), [['Yes', node.consequent], ['No', node.alternate]], exits, context);
    }
    if (node.type === 'NewExpression') {
      const current = followEach(node.arguments.filter((item) => !isFunction(item)), exits, context);
      return node.arguments.filter(isFunction).reduce((now, item) => followCallback(item, now, context), current);
    }
    return followEach(childrenOf(node), exits, context);
  }

  // ---- Statements ----

  function followBlock(statements, exits, context) {
    return statements.reduce((current, node) => (current.length ? followStatement(node, current, context) : current), exits);
  }

  function followReturn(value, exits, context) {
    if (!value) return exits;
    if (hasSteps(value, context)) return followExpression(value, exits, context);
    return addCode({ ...value, loc: value.loc }, exits, context);
  }

  function followLoop(node, name, exits, context) {
    const loop = addBox({ type: 'loop', name, ...boxFor(node, context) }, exits);
    const inner = { ...context, breaks: [], continues: [] };
    const end = followStatement(node.body, label(loop, 'each'), inner);
    connect([...end, ...inner.continues], loop[0].from);
    const endless = node.test === null || node.test?.value === true;
    return [...(endless ? [] : label(loop, 'done')), ...inner.breaks];
  }

  function followTry(node, exits, context) {
    const start = addBox({ type: 'try', name: 'Try', ...placeOf(node, context.module) }, exits);
    const caught = [];
    const inner = { ...context, returns: node.finalizer ? [] : context.returns };
    let end = followBlock(node.block.body, start, node.handler ? { ...inner, throws: caught } : inner);
    if (node.handler) end = [...end, ...followBlock(node.handler.body.body, [...label(start, 'on error'), ...caught], inner)];
    if (node.finalizer) {
      end = followBlock(node.finalizer.body, end, context);
      context.returns.push(...followBlock(node.finalizer.body, inner.returns, context));
    }
    return end;
  }

  function followSwitch(node, exits, context) {
    const name = textOf(node.discriminant, context.module, 90);
    const box = addBox({ type: 'condition', name, ...boxFor(node, context) }, followExpression(node.discriminant, exits, context));
    const inner = { ...context, breaks: [] };
    let falling = []; // a case without break runs into the next one
    for (const item of node.cases) {
      const text = item.test ? textOf(item.test, context.module, 30) : 'otherwise';
      falling = followBlock(item.consequent, [...falling, ...label(box, text)], inner);
    }
    const hasDefault = node.cases.some((item) => !item.test);
    return [...falling, ...inner.breaks, ...(hasDefault ? [] : label(box, 'otherwise'))];
  }

  function followStatement(node, exits, context) {
    const { module } = context;

    switch (node.type) {
      case 'BlockStatement':
        return followBlock(node.body, exits, context);
      case 'IfStatement': {
        const box = addBox({ type: 'condition', name: textOf(node.test, module, 90), ...placeOf(node, module), code: `if (${textOf(node.test, module)})` },
          followExpression(node.test, exits, context));
        const yes = followStatement(node.consequent, label(box, 'Yes'), context);
        const no = node.alternate ? followStatement(node.alternate, label(box, 'No'), context) : label(box, 'No');
        return [...yes, ...no];
      }
      case 'SwitchStatement':
        return followSwitch(node, exits, context);
      case 'ForOfStatement':
      case 'ForInStatement':
        return followLoop(node, `For each: ${textOf(node.right, module, 60)}`, followExpression(node.right, exits, context), context);
      case 'ForStatement':
      case 'WhileStatement':
      case 'DoWhileStatement':
        return followLoop(node, `Repeat while: ${node.test ? textOf(node.test, module, 60) : 'always'}`, exits, context);
      case 'TryStatement':
        return followTry(node, exits, context);
      case 'ReturnStatement': {
        const steps = hasSteps(node.argument, context);
        const end = steps ? followExpression(node.argument, exits, context) : node.argument ? addCode(node, exits, context) : exits;
        context.returns.push(...end);
        return [];
      }
      case 'ThrowStatement': {
        const before = followExpression(node.argument, exits, context);
        context.throws.push(...addBox({ type: 'error', name: `Throws ${textOf(node.argument, module, 60)}`, ...boxFor(node, context) }, before));
        return [];
      }
      case 'BreakStatement':
        context.breaks?.push(...exits);
        return [];
      case 'ContinueStatement':
        context.continues?.push(...exits);
        return [];
      case 'LabeledStatement':
        return followStatement(node.body, exits, context);
      case 'FunctionDeclaration':
      case 'ClassDeclaration':
      case 'EmptyStatement':
        return exits;
      default:
        return hasSteps(node, context) ? followExpression(node, exits, context) : addCode(node, exits, context);
    }
  }

  // ---- The whole route ----

  const errors = [];
  const handlers = [
    ...route.before.map((handler) => describeHandler(handler, 'middleware')),
    ...route.handlers.map((handler, i) => describeHandler(handler, i === route.handlers.length - 1 ? 'controller' : 'middleware')),
  ];

  // Draws one handler, and gives back the arrows that leave through next()
  function followHandler(handler, exits, names) {
    const { value, id, ...box } = handler;
    const start = addBox(box, exits);
    if (!value) return start;

    const roles = new Map();
    value.node.params.forEach((param, i) => { if (param.type === 'Identifier') roles.set(param.name, names[i]); });
    const nexts = [];
    const context = { nexts, errors, throws: errors, caller: id, stack: [value.node] };
    const end = followFunction(value, start, context, roles).filter((exit) => !exit.responded);
    if (end.length > 0) addBox({ type: 'end', name: 'No response found on this path' }, end);
    return nexts;
  }

  let exits = addBox({ type: 'route', name: `${route.method.toUpperCase()} ${route.path}`, file: route.file, line: route.line }, []);
  for (const handler of handlers) {
    if (exits.length > 0) exits = followHandler(handler, exits, ['req', 'res', 'next']);
  }
  const lastIsKnown = handlers.at(-1).value;
  if (exits.length > 0 && lastIsKnown) addBox({ type: 'end', name: 'Continues to the next matching route' }, exits);

  // Errors go to the app's error handlers, one after another
  for (const item of route.errorHandlers) {
    if (errors.length === 0) break;
    const waiting = errors.splice(0);
    errors.push(...followHandler(describeHandler(item, 'middleware'), waiting, ['err', 'req', 'res', 'next']));
  }
  if (errors.length > 0) addBox({ type: 'end', name: 'Express default error page' }, errors);

  const plain = ({ value, ...rest }) => rest;
  return { nodes, edges, calls, handlers: handlers.slice(route.before.length).map(plain) };
}

module.exports = { buildFlow };
