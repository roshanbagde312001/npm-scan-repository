// Joins the results of all routes into one graph for the architecture map
function buildGraph(routes) {
  const nodes = [];
  const edges = [];

  function addNode(node) {
    const exists = nodes.some((item) => item.id === node.id);
    if (exists) return;
    nodes.push({ id: node.id, name: node.name, type: node.type, file: node.file, line: node.line });
  }

  function addEdge(source, target, route) {
    const exists = edges.some((edge) => edge.source === source && edge.target === target && edge.route === route);
    if (exists) return;
    edges.push({ source, target, route });
  }

  for (const route of routes) {
    addNode({ id: route.id, name: route.id, type: 'route', file: route.file, line: route.line });

    // The steps, in the order Express runs them
    let previous = route.id;
    for (const handler of route.handlers) {
      addNode(handler);
      addEdge(previous, handler.id, route.id);
      previous = handler.id;
    }

    // The functions called from inside those steps
    for (const call of route.calls) {
      const known = nodes.some((node) => node.id === call.source);
      if (!known) continue;
      addNode(call.target);
      addEdge(call.source, call.target.id, route.id);
    }
  }

  return { nodes, edges };
}

module.exports = { buildGraph };
