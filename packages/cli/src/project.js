// Reads the project's code and builds its graph
const fs = require('node:fs');
const { findFiles } = require('@backend-flow/scanner');
const { readModule } = require('@backend-flow/code-reader');
const { findRoutes } = require('@backend-flow/route-discovery');
const { buildFlow } = require('@backend-flow/flow-analyzer');
const { buildGraph } = require('@backend-flow/graph-engine');

function readProject() {
  const files = findFiles(process.cwd());
  const flows = {};
  const routes = [];

  for (const found of findRoutes(files)) {
    const id = `${found.method.toUpperCase()} ${found.path}`;
    if (flows[id]) continue; // Express uses the first route with this address
    const { nodes, edges, calls, handlers } = buildFlow(found);
    flows[id] = { nodes, edges };
    routes.push({ id, method: found.method.toUpperCase(), path: found.path, file: found.file, line: found.line, handlers, calls });
  }

  // Files that are not valid JavaScript were skipped
  const problems = files.map((file) => readModule(file).problem).filter(Boolean);

  const graph = {
    root: process.cwd(),
    ...buildGraph(routes),
    routes: routes.map(({ calls, handlers, ...route }) => ({
      ...route,
      middleware: handlers.slice(0, -1).map((handler) => handler.name),
      controller: handlers.at(-1).name,
    })),
    flows,
  };
  fs.writeFileSync('graph.json', JSON.stringify(graph, null, 2));

  return { files, routes, graph, problems };
}

// A text that changes when any file is added, removed or saved
function getFingerprint() {
  return findFiles(process.cwd())
    .map((file) => file + fs.statSync(file).mtimeMs)
    .join('\n');
}

module.exports = { readProject, getFingerprint };
