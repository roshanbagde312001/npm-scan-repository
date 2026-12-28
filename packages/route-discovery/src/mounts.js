const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('@babel/parser');

// Part 1: which name belongs to which file
function findImports(tree, file) {
  const imports = {};

  for (const statement of tree.program.body) {
    if (statement.type !== 'VariableDeclaration') continue;

    const variable = statement.declarations[0];
    const value = variable.init;
    if (value?.type !== 'CallExpression') continue;
    if (value.callee.name !== 'require') continue;

    const text = value.arguments[0]?.value;
    if (!text?.startsWith('.')) continue;

    imports[variable.id.name] = path.join(path.dirname(file), text) + '.js';
  }

  return imports;
}

// Part 2: find app.use('/prefix', name)
function findMounts(file) {
  const mounts = [];
  const tree = parse(fs.readFileSync(file, 'utf8'));
  const imports = findImports(tree, file);

  for (const statement of tree.program.body) {
    if (statement.type !== 'ExpressionStatement') continue;

    const call = statement.expression;
    if (call.type !== 'CallExpression') continue;
    if (call.callee.property?.name !== 'use') continue;

    const first = call.arguments[0];
    if (first?.type !== 'StringLiteral') continue;

    const target = imports[call.arguments.at(-1).name];
    if (!target) continue;

    mounts.push({ prefix: first.value, target: target });
  }

  return mounts;
}

module.exports = { findMounts };