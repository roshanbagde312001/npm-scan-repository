'use strict';

const fs = require('node:fs');
const path = require('node:path');

const template = `module.exports = {
  projectName: 'My Backend',
  framework: 'express',
  dashboard: { port: 4000 },
};
`;

function init() {
  const file = path.join(process.cwd(), 'backend-flow.config.js');

  try {
    fs.writeFileSync(file, template, { flag: 'wx' });
    console.log('Created', file);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    console.error('Config already exists, nothing changed:', file);
    process.exitCode = 1;
  }
}

module.exports = { init };