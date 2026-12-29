// The names that exist only inside one function
const FUNCTIONS = ['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression', 'ObjectMethod', 'ClassMethod', 'ClassPrivateMethod'];

const isFunction = (node) => FUNCTIONS.includes(node?.type);

// Every piece of code directly inside this one
function childrenOf(node) {
  const children = [];
  for (const [key, value] of Object.entries(node)) {
    if (key === 'loc' || key === 'extra' || key.endsWith('Comments')) continue;
    for (const item of Array.isArray(value) ? value : [value]) {
      if (typeof item?.type === 'string') children.push(item);
    }
  }
  return children;
}

function addNames(pattern, names, value = null) {
  if (!pattern) return;
  if (pattern.type === 'Identifier') names.set(pattern.name, value);
  else if (pattern.type === 'AssignmentPattern') addNames(pattern.left, names);
  else if (pattern.type === 'RestElement') addNames(pattern.argument, names);
  else if (pattern.type === 'ObjectPattern') pattern.properties.forEach((item) => addNames(item.value ?? item, names));
  else if (pattern.type === 'ArrayPattern') pattern.elements.forEach((item) => addNames(item, names));
}

function collect(node, names) {
  if (node.type === 'VariableDeclarator') addNames(node.id, names, node.init);
  if (node.type === 'CatchClause') addNames(node.param, names);
  if (node.type === 'FunctionDeclaration') names.set(node.id.name, node);
  if (isFunction(node)) return;
  childrenOf(node).forEach((child) => collect(child, names));
}

// parent holds the names from the function around this one
function scopeOf(node, parent) {
  const names = new Map(parent);
  node.params.forEach((param) => addNames(param, names));
  collect(node.body, names);
  return names;
}

module.exports = { scopeOf, childrenOf, isFunction };
