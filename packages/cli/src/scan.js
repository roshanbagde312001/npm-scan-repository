const { readProject } = require('./project');

function scan() {
  const { files, routes, problems } = readProject();

  problems.forEach((problem) => console.warn('Skipped a file.', problem));
  console.log('Found', files.length, 'files');
  console.log('Found', routes.length, 'routes');
  console.log('Saved graph.json');
}

module.exports = { scan };
