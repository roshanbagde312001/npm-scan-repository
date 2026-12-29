// Opens the dashboard on its own port, without changing the project
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const { createDashboard } = require('./dashboard');

// Uses dashboard.port from backend-flow.config.js, or 4000
function getPort() {
  const file = path.resolve('backend-flow.config.js');
  if (!fs.existsSync(file)) return 4000;
  return require(file).dashboard?.port ?? 4000;
}

function start() {
  const app = express();
  app.use(createDashboard());

  const port = getPort();
  app.listen(port, '127.0.0.1', (error) => {
    if (error) {
      const reason = error.code === 'EADDRINUSE' ? `Port ${port} is already in use.` : error.message;
      console.error(reason, 'Stop the other program, or change dashboard.port in backend-flow.config.js');
      process.exitCode = 1;
      return;
    }
    console.log('Open http://localhost:' + port);
  });
}

module.exports = { start };
