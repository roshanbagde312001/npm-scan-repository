const fs = require('node:fs');
const { readProject } = require('./project');

function scan() {
  const { files, routes, graph, problems } = readProject();
  // Only scan saves this file. If the dashboard did, nodemon would restart the server each time.
  fs.writeFileSync('graph.json', JSON.stringify(graph, null, 2));

  problems.forEach((problem) => console.warn('Skipped a file.', problem));
  console.log('Found', files.length, 'files');
  console.log('Found', routes.length, 'routes');
  console.log('Saved graph.json');
}

module.exports = { scan };
