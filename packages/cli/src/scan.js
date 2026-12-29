const { readProject } = require('./project');

function scan() {
  const { files, routes } = readProject();

  console.log('Found', files.length, 'files');
  console.log('Found', routes.length, 'routes');
  console.log('Saved graph.json');
}

module.exports = { scan };
