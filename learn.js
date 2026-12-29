const fs = require('node:fs');
const { parse } = require('@babel/parser');

const code = fs.readFileSync('examples/express-demo/src/controllers/user.controller.js', 'utf8');
const tree = parse(code);

function walk(node) {
  // Stop at simple values, like text and numbers
  if (node === null || typeof node !== 'object') return;

  // Is it a call with a dot, like a.b()?
  if (node.type === 'CallExpression' && node.callee.type === 'MemberExpression') {
    console.log(node.callee.object.name, node.callee.property.name);
  }

  // Look inside every part of this piece
  for (const child of Object.values(node)) {
    walk(child);
  }
}

walk(tree.program);