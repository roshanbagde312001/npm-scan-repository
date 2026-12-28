const fs = require("node:fs");
const {parse} = require("@babel/parser");
const {findMounts} = require("./mounts");
const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete'];
function getName(node) {
  if (node.type === 'Identifier') return node.name;
  if (node.type === 'MemberExpression') return node.object.name + '.' + node.property.name;
  return 'unknown';
}

function findRoutes(file) {
  const routes = [];
  const code = fs.readFileSync(file, 'utf8');
  const tree = parse(code);

  for (const statement of tree.program.body) {
    if (statement.type !== 'ExpressionStatement') continue;

    const call = statement.expression;
    if (call.type !== 'CallExpression') continue;

    const method = call.callee.property?.name;
    if (!HTTP_METHODS.includes(method)) continue;

    const names = call.arguments.slice(1).map(getName);

    routes.push({
      method: method,
      path: call.arguments[0].value,
      middleware: names.slice(0, -1),
      controller: names.at(-1),
    });
  }

  return routes;
}



module.exports = { findRoutes ,findMounts};

