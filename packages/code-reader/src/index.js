// Reads files and answers: "what does this name mean, and which file is it in?"
// It only reads code. It never runs it.
const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('@babel/parser');
const { childrenOf, isFunction, scopeOf } = require('./scope');

const CLASSES = ['ClassDeclaration', 'ClassExpression'];
const MAX_STEPS = 25; // stops endless loops like: const a = b, b = a

const isMember = (node) => node?.type === 'MemberExpression' || node?.type === 'OptionalMemberExpression';
const isCall = (node) => node?.type === 'CallExpression' || node?.type === 'OptionalCallExpression';

// ---- Reading one file ----

const cache = new Map();

function readModule(file) {
  const time = fs.statSync(file).mtimeMs;
  const saved = cache.get(file);
  if (saved?.time === time) return saved.module;

  const code = fs.readFileSync(file, 'utf8');
  let tree;
  let problem = null;
  try {
    tree = parse(code, { sourceType: 'unambiguous', plugins: ['jsx'] });
  } catch (error) {
    // Not valid JavaScript, so skip this file and keep reading the others.
    // While the dashboard is open, use the last version of the file that worked.
    problem = `Could not read ${path.relative(process.cwd(), file)}: ${error.message}`;
    if (saved) {
      const module = { ...saved.module, problem };
      cache.set(file, { time, module });
      return module;
    }
    tree = parse('');
  }
  const module = { file, code, tree, locals: new Map(), imports: new Map(), exports: new Map(), whole: null, problem };
  tree.program.body.forEach((statement) => readStatement(statement, module));
  cache.set(file, { time, module });
  return module;
}

function requiredSource(node) {
  return isCall(node) && node.callee.name === 'require' ? node.arguments[0]?.value : undefined;
}

function readVariable({ id, init }, module) {
  // const x = require('./x').name
  const inner = isMember(init) ? requiredSource(init.object) : undefined;
  const source = requiredSource(init) ?? inner;
  const key = inner ? propertyName(init) : null;

  if (id.type === 'Identifier') {
    if (source) module.imports.set(id.name, { source, key });
    else module.locals.set(id.name, init);
  } else if (id.type === 'ObjectPattern' && source) {
    // const { a, b } = require('./x')
    for (const property of id.properties) {
      if (property.value?.type === 'Identifier') module.imports.set(property.value.name, { source, key: property.key.name });
    }
  }
}

function readDeclaration(node, module) {
  if (node.type === 'VariableDeclaration') node.declarations.forEach((item) => readVariable(item, module));
  else if (node.id) module.locals.set(node.id.name, node);
}

function readStatement(statement, module) {
  const { type } = statement;

  if (type === 'ImportDeclaration') {
    for (const item of statement.specifiers) {
      const key = item.type === 'ImportNamespaceSpecifier' ? null
        : item.type === 'ImportDefaultSpecifier' ? 'default' : item.imported.name ?? item.imported.value;
      module.imports.set(item.local.name, { source: statement.source.value, key });
    }
  } else if (type === 'ExportNamedDeclaration') {
    if (statement.declaration) {
      readDeclaration(statement.declaration, module);
      const names = statement.declaration.declarations?.map((item) => item.id.name) ?? [statement.declaration.id.name];
      names.filter(Boolean).forEach((name) => module.exports.set(name, { type: 'Identifier', name }));
    }
    for (const item of statement.specifiers) {
      const name = item.exported.name ?? item.exported.value;
      if (statement.source) module.exports.set(name, { importFrom: { source: statement.source.value, key: item.local?.name ?? null } });
      else module.exports.set(name, item.local);
    }
  } else if (type === 'ExportDefaultDeclaration') {
    if (statement.declaration.id) readDeclaration(statement.declaration, module);
    module.exports.set('default', statement.declaration);
  } else if (type === 'ExpressionStatement' && statement.expression.type === 'AssignmentExpression') {
    const { left, right } = statement.expression;
    // check = () => ...  (without const, or after "let check;")
    if (left.type === 'Identifier' && !module.locals.get(left.name) && !module.imports.has(left.name)) {
      readVariable({ id: left, init: right }, module);
    }
    if (!isMember(left)) return;
    const owner = textOf(left.object, module);
    if (owner === 'module' && propertyName(left) === 'exports') module.whole = right;
    else if (owner === 'exports' || owner === 'module.exports') module.exports.set(propertyName(left), right);
  } else {
    readDeclaration(statement, module);
  }
}

// './user' can mean user.js, user/index.js and so on
function findSource(source, fromFile) {
  if (!source.startsWith('.')) return null;
  const base = path.resolve(path.dirname(fromFile), source);
  const options = [base, `${base}.js`, `${base}.cjs`, `${base}.mjs`, path.join(base, 'index.js')];
  return options.find((file) => /\.[cm]?js$/.test(file) && fs.statSync(file, { throwIfNoEntry: false })?.isFile()) ?? null;
}

// ---- Finding what a piece of code refers to ----
// The answer is { node, module, scope, self }, or { module } for a whole file, or null for "not known".
// A scope can also hold { bound: answer }, for a parameter whose value we already know.

function propertyName(node) {
  if (node.computed) return node.property.type === 'StringLiteral' ? node.property.value : null;
  return node.property.name ?? node.property.id?.name;
}

function resolveImport({ source, key }, module, steps) {
  const file = findSource(source, module.file);
  if (!file) return null;
  const target = readModule(file);
  if (key === null) return wholeFile(target, steps);
  return memberOf({ module: target }, key, steps);
}

function resolveExport(value, module, steps) {
  if (value.importFrom) return resolveImport(value.importFrom, module, steps);
  return resolve(value, { module }, steps);
}

function wholeFile(module, steps) {
  if (module.whole) return resolve(module.whole, { module }, steps) ?? { module };
  return { module };
}

function memberOf(owner, name, steps = 0) {
  if (!owner || !name || steps > MAX_STEPS) return null;

  if (!owner.node) {
    const { module } = owner;
    if (module.exports.has(name)) return resolveExport(module.exports.get(name), module, steps + 1);
    if (!module.whole) return null;
    if (name === 'default') return resolve(module.whole, { module }, steps + 1);
    return memberOf(resolve(module.whole, { module }, steps + 1), name, steps + 1);
  }

  const { node, module } = owner;
  const items = node.type === 'ObjectExpression' ? node.properties : CLASSES.includes(node.type) ? node.body.body : [];
  const item = items.find((one) => (one.key?.name ?? one.key?.value ?? one.key?.id?.name) === name);
  if (item) {
    if (isFunction(item)) return { ...owner, node: item, self: owner };
    const value = resolve(item.value, owner, steps + 1);
    return value && { ...value, self: value.self ?? owner };
  }
  if (node.superClass) return memberOf(resolve(node.superClass, { module }, steps + 1), name, steps + 1);

  // exports.x = ... next to module.exports = ...
  return module.whole === node && module.exports.has(name) ? resolveExport(module.exports.get(name), module, steps + 1) : null;
}

function resolve(node, context, steps = 0) {
  if (!node || steps > MAX_STEPS) return null;
  const { module, scope, self } = context;

  if (node.type === 'Identifier') {
    if (scope?.has(node.name)) {
      const value = scope.get(node.name);
      return value?.bound ?? resolve(value, context, steps + 1);
    }
    if (module.locals.has(node.name)) return resolve(module.locals.get(node.name), { module }, steps + 1);
    if (module.imports.has(node.name)) return resolveImport(module.imports.get(node.name), module, steps + 1);
    if (node.name === 'exports') return { module };
    return null;
  }
  if (node.type === 'ThisExpression') return self ?? null;
  if (node.type === 'AwaitExpression') return resolve(node.argument, context, steps + 1);
  if (isMember(node)) {
    if (textOf(node, module) === 'module.exports') return wholeFile(module, steps + 1);
    return memberOf(resolve(node.object, context, steps + 1), propertyName(node), steps + 1);
  }
  if (node.type === 'NewExpression') {
    const made = resolve(node.callee, context, steps + 1);
    return CLASSES.includes(made?.node?.type) ? made : { node, module, scope, self };
  }
  if (isCall(node)) {
    const source = requiredSource(node);
    if (source) return resolveImport({ source, key: null }, module, steps + 1);
    if (isMember(node.callee) && propertyName(node.callee) === 'bind') return resolve(node.callee.object, context, steps + 1);
  }
  return { node, module, scope, self };
}

// Which npm package does this come from? For example User.findOne -> 'mongoose'
// throughResult is true when we passed a variable that holds the result of a call.
function originOf(node, context, steps = 0) {
  if (!node || steps > MAX_STEPS) return null;
  const { module, scope } = context;

  if (node.type === 'Identifier') {
    if (scope?.has(node.name)) {
      const value = scope.get(node.name);
      if (value?.bound) return value.bound.node ? originOf(value.bound.node, value.bound, steps + 1) : null;
      const origin = originOf(value, context, steps + 1);
      return origin && { ...origin, throughResult: true };
    }
    if (module.locals.has(node.name)) return originOf(module.locals.get(node.name), { module }, steps + 1);
    const found = module.imports.get(node.name);
    if (!found) return null;
    if (!found.source.startsWith('.')) return { name: found.source, throughResult: false };
    const value = resolveImport(found, module, steps + 1);
    return value?.node ? originOf(value.node, value, steps + 1) : null;
  }
  if (isMember(node)) {
    const value = resolve(node, context, steps + 1);
    if (value?.node && value.node !== node) return originOf(value.node, value, steps + 1);
    return originOf(node.object, context, steps + 1);
  }
  if (isCall(node) || node.type === 'NewExpression') {
    const source = requiredSource(node);
    if (source && !source.startsWith('.')) return { name: source, throughResult: false };
    // Our own function: look at what it returns
    const value = resolve(node.callee, context, steps + 1);
    if (isFunction(value?.node)) {
      const result = returnValueOf(value);
      return result.node ? originOf(result.node, result, steps + 1) : null;
    }
    return originOf(node.callee, context, steps + 1);
  }
  if (node.type === 'AwaitExpression') return originOf(node.argument, context, steps + 1);
  return null;
}

// The last thing a function returns, and the names it can use
function returnValueOf(value) {
  const { body } = value.node;
  const node = body.type === 'BlockStatement'
    ? body.body.findLast((statement) => statement.type === 'ReturnStatement')?.argument
    : body;
  return { ...value, node, scope: scopeOf(value.node, value.scope) };
}

// The text a piece of code stands for, like `${BASE}/users`, or null when it is not fixed
function readText(node, context) {
  const value = resolve(node, context);
  if (!value?.node) return null;
  if (value.node.type === 'StringLiteral') return value.node.value;
  if (value.node.type === 'TemplateLiteral') {
    const parts = value.node.expressions.map((item) => readText(item, value));
    if (parts.includes(null)) return null;
    return value.node.quasis.map((item, i) => item.value.cooked + (parts[i] ?? '')).join('');
  }
  if (value.node.type === 'BinaryExpression' && value.node.operator === '+') {
    const left = readText(value.node.left, value);
    const right = readText(value.node.right, value);
    return left === null || right === null ? null : left + right;
  }
  return null;
}

// ---- Small helpers ----

// The code as one short line
function textOf(node, module, max = Infinity) {
  const text = module.code.slice(node.start, node.end).replace(/\s+/g, ' ');
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

// Where the code is, for showing to people
function placeOf(node, module) {
  return {
    file: path.relative(process.cwd(), module.file).split(path.sep).join('/'),
    line: node.loc.start.line,
  };
}

module.exports = {
  readModule, readText, resolve, memberOf, originOf, textOf, placeOf, childrenOf, scopeOf, returnValueOf, propertyName, isFunction, isMember, isCall,
};
