// The dashboard inside someone's own Express server
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const express = require('express');
const backendFlow = require('backend-flow');

const APP = "const app = require('express')();\napp.get('/one', (req, res) => res.send('1'));\n";

async function withServer(run) {
  const oldFolder = process.cwd();
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'backend-flow-'));
  fs.writeFileSync(path.join(folder, 'app.js'), APP);
  process.chdir(folder);
  const app = express();
  app.use('/backend-flow', backendFlow());
  app.get('/one', (req, res) => res.send('1'));
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    await run(`http://localhost:${server.address().port}`, folder);
  } finally {
    server.closeAllConnections();
    server.close();
    process.chdir(oldFolder);
    fs.rmSync(folder, { recursive: true });
  }
}

const statusWith = (url, headers) => new Promise((resolve, reject) => {
  http.get(url, { headers }, (res) => { res.resume(); resolve(res.statusCode); }).on('error', reject);
});

test('shows new routes on the same port without a restart', () => withServer(async (url, folder) => {
  const first = await (await fetch(`${url}/backend-flow/graph?version=0`)).json();
  assert.deepEqual(first.routes.map((route) => route.id), ['GET /one']);
  assert.equal((await fetch(`${url}/backend-flow/graph?version=${first.version}`)).status, 204);

  await new Promise((resolve) => setTimeout(resolve, 20));
  fs.writeFileSync(path.join(folder, 'app.js'), `${APP}app.post('/two', (req, res) => res.send('2'));\n`);
  const second = await (await fetch(`${url}/backend-flow/graph?version=${first.version}`)).json();
  assert.deepEqual(second.routes.map((route) => route.id), ['GET /one', 'POST /two']);

  assert.equal(await (await fetch(`${url}/one`)).text(), '1');
  assert.deepEqual(fs.readdirSync(folder), ['app.js']); // a new file would make nodemon restart
}));

test('does not show code to other computers', () => withServer(async (url) => {
  const graph = `${url}/backend-flow/graph`;
  assert.equal(await statusWith(graph, {}), 200);
  assert.equal(await statusWith(graph, { host: 'example.com' }), 403);
  assert.equal(await statusWith(graph, { 'x-forwarded-for': '10.0.0.5' }), 403);
}));

test('is off in production', async () => {
  const old = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    await withServer(async (url) => assert.equal((await fetch(`${url}/backend-flow/graph`)).status, 404));
  } finally {
    if (old === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = old;
  }
});
