// Small helpers that answer questions about the graph.
// Nothing here draws anything.

// The columns of the architecture map, and which types belong in each
export const GROUPS = [
  { id: 'route', title: 'Endpoints', types: ['route'] },
  { id: 'middleware', title: 'Middleware', types: ['middleware'] },
  { id: 'controller', title: 'Controllers', types: ['controller'] },
  { id: 'service', title: 'Services and helpers', types: ['service', 'repository', 'helper'] },
  { id: 'data', title: 'Data and packages', types: ['database', 'external', 'library'] },
];

export function getCounts(graph) {
  return Object.fromEntries(GROUPS.map((group) =>
    [group.id, graph.nodes.filter((node) => group.types.includes(node.type)).length]));
}

// "POST /api/users" -> { method: 'POST', path: '/api/users' }
export function splitRoute(name) {
  const space = name.indexOf(' ');
  return { method: name.slice(0, space), path: name.slice(space + 1) };
}

// Every route that passes through this box of the map
export function getRoutesUsing(graph, nodeId) {
  if (graph.nodes.find((node) => node.id === nodeId)?.type === 'route') return [nodeId];
  return [...new Set(graph.edges
    .filter((edge) => edge.source === nodeId || edge.target === nodeId)
    .map((edge) => edge.route))];
}

export function getNeighbours(graph, nodeId) {
  const find = (id) => graph.nodes.find((node) => node.id === id);
  const collect = (edges, side) => {
    const found = new Map();
    for (const edge of edges) found.set(edge[side] + (edge.label ?? ''), { node: find(edge[side]), label: edge.label });
    return [...found.values()];
  };
  return {
    incoming: collect(graph.edges.filter((edge) => edge.target === nodeId), 'source'),
    outgoing: collect(graph.edges.filter((edge) => edge.source === nodeId), 'target'),
  };
}

// Removes the plain code boxes, and joins the arrows around them
export function hideCode(flow) {
  let edges = flow.edges;
  for (const { id } of flow.nodes.filter((node) => node.type === 'code')) {
    const out = edges.filter((edge) => edge.source === id);
    edges = [
      ...edges.filter((edge) => edge.source !== id && edge.target !== id),
      ...edges.filter((edge) => edge.target === id)
        .flatMap((edge) => out.map((next) => ({ ...edge, target: next.target }))),
    ];
  }
  return { nodes: flow.nodes.filter((node) => node.type !== 'code'), edges };
}
