const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('@babel/parser');
const { findRoutes } = require('@backend-flow/route-discovery');

const file = 'examples/express-demo/src/server.js';
const tree = parse(fs.readFileSync(file, 'utf8'));

// Part 1: remember which name belongs to which file
const imports = {};

for (const statement of tree.program.body) {
  if (statement.type !== 'VariableDeclaration') continue;

  const variable = statement.declarations[0];
  const value = variable.init;
  if (value?.type !== 'CallExpression') continue;
  if (value.callee.name !== 'require') continue;

  const text = value.arguments[0].value;
  if (!text.startsWith('.')) continue;

  imports[variable.id.name] = path.join(path.dirname(file), text) + '.js';
}

console.log(imports);

// Part 2: find app.use('/prefix', name) and join the paths
for (const statement of tree.program.body) {
  if (statement.type !== 'ExpressionStatement') continue;

  const call = statement.expression;
  if (call.type !== 'CallExpression') continue;
  if (call.callee.property.name !== 'use') continue;

  const first = call.arguments[0];
  if (first.type !== 'StringLiteral') continue;

  const prefix = first.value;
  const target = imports[call.arguments[1].name];
  if (!target) continue;

  for (const route of findRoutes(target)) {
    console.log(route.method, path.posix.join(prefix, route.path));
  }
}