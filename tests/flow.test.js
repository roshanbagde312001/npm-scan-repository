// Run with: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { readModule } = require('@backend-flow/code-reader');
const { findFiles } = require('@backend-flow/scanner');
const { findRoutes } = require('@backend-flow/route-discovery');
const { buildFlow } = require('@backend-flow/flow-analyzer');

const routes = findRoutes(findFiles(path.join(__dirname, 'fixtures/shop')));
const flows = new Map(routes.map((route) => [`${route.method} ${route.path}`, buildFlow(route)]));

// The arrows leaving a box, written as "label > next box"
function after(flow, name, at = 0) {
  const box = flow.nodes.filter((node) => node.name === name)[at];
  assert.ok(box, `${name} is missing from the flow`);
  return flow.edges.filter((edge) => edge.source === box.id).map((edge) => {
    const next = flow.nodes.find((node) => node.id === edge.target).name;
    return edge.label ? `${edge.label} > ${next}` : next;
  });
}

test('finds every route with its full path', () => {
  assert.deepEqual([...flows.keys()].sort(), [
    'delete /api/orders/:id', 'get /api/orders/', 'get /health', 'get /missing',
    'patch /api/orders/:id/status', 'post /api/orders/',
  ]);
});

test('runs shared middleware first, but only where it applies', () => {
  const names = (key) => flows.get(key).nodes.filter((node) => node.type === 'middleware').map((node) => node.name);
  assert.deepEqual(names('get /api/orders/'), ['express.json()', 'auth.requireLogin']);
  assert.deepEqual(names('get /health'), ['express.json()']);
});

test('an if has a Yes and a No arrow', () => {
  assert.deepEqual(after(flows.get('get /api/orders/'), '!token'), ['Yes > Response 401', 'No > Try']);
});

test('follows a ternary inside a middleware factory', () => {
  assert.deepEqual(after(flows.get('delete /api/orders/:id'), 'req.user.role === role').sort(), ['No > Response 403', 'Yes > controller.remove']);
});

test('a loop goes back to its start, also with continue', () => {
  const flow = flows.get('post /api/orders/');
  assert.deepEqual(after(flow, 'For each: items'), ['each > axios.get', 'done > Order.create']);
  assert.ok(after(flow, 'stock.data.count < item.count').includes('Yes > For each: items'));
});

test('a thrown error goes to the catch, then to the error handler', () => {
  const flow = flows.get('post /api/orders/');
  assert.deepEqual(after(flow, "Throws new Error('Empty order')"), ['next(error)']);
  assert.deepEqual(after(flow, 'next(error)'), ['errorHandler']);
});

test('switch cases without break share the next one', () => {
  assert.deepEqual(after(flows.get('patch /api/orders/:id/status'), 'req.body.status'), [
    "'paid' > service.pay", "'cancelled' > service.cancel", "'refunded' > service.cancel", 'otherwise > Response 400',
  ]);
});

test('finds database calls, also on a record from another function', () => {
  const names = flows.get('patch /api/orders/:id/status').nodes.filter((node) => node.type === 'database').map((node) => node.name);
  assert.deepEqual(names, ['Order.findById', 'order.save', 'Order.findById', 'order.deleteOne']);
});

test('promise.catch(next) goes to the error handler', () => {
  const flow = flows.get('delete /api/orders/:id');
  assert.ok(after(flow, 'Try', 1).includes('on error > next(error)'));
  assert.deepEqual(after(flow, 'Order.deleteOne'), ['Response 204']);
});

test('says so when it cannot find a function', () => {
  const box = flows.get('get /missing').nodes.at(-1);
  assert.equal(box.note, 'The code of this function was not found');
});

// A second app with import/export, callbacks and unusual code
const mixed = new Map(findRoutes(findFiles(path.join(__dirname, 'fixtures/mixed')))
  .map((route) => [`${route.method} ${route.path}`, buildFlow(route)]));

test('understands import, one router used twice, and routes added inside a function', () => {
  assert.deepEqual([...mixed.keys()].sort(), [
    'get /^\\/re/', 'get /admin', 'get /file', 'get /forgot', 'get /tree',
    'get /v1/users/', 'get /v2/users/', 'post /v1/users/', 'post /v2/users/',
  ]);
});

test('follows a database callback, and a helper that sends the response', () => {
  const flow = mixed.get('get /v1/users/');
  assert.deepEqual(after(flow, 'db.query'), ['callback > err']);
  assert.deepEqual(after(flow, 'next(error)'), ['Express default error page']);
  assert.deepEqual(after(flow, 'sendOk'), ['Response 200']);
});

test('runs finally before the code after it', () => {
  assert.deepEqual(after(mixed.get('post /v1/users/'), 'client.query'), ['client.release']);
  assert.deepEqual(after(mixed.get('post /v1/users/'), 'client.release'), ['Response 201']);
});

test('stops at a function that calls itself', () => {
  assert.ok(mixed.get('get /tree').nodes.some((node) => node.note === 'Calls itself again'));
});

test('warns about a path without a response', () => {
  assert.deepEqual(after(mixed.get('get /forgot'), 'req.query.a'), ['Yes > Response', 'No > No response found on this path']);
});

// Code styles found in real open-source projects
const patterns = new Map(findRoutes(findFiles(path.join(__dirname, 'fixtures/patterns')))
  .map((route) => [`${route.method} ${route.path}`, buildFlow(route)]));

test('finds routers added in a loop, and routes added by another file', () => {
  assert.deepEqual([...patterns.keys()].sort(), ['get /api/both', 'get /api/users/me', 'get /setup']);
});

test('follows callbacks, and next given to a package', () => {
  for (const flow of patterns.values()) {
    const names = flow.nodes.map((node) => node.name);
    assert.ok(names.includes('done') && names.includes('logger()'), names.join());
    assert.ok(!names.some((name) => name.startsWith('No response')), names.join());
  }
});

test('opens a list of middleware saved in a variable', () => {
  const flow = patterns.get('get /api/both');
  assert.deepEqual(after(flow, 'checks.first'), ['next() > checks.second']);
  assert.deepEqual(after(flow, '!req.ok'), ['Yes > Response 403', 'No > inline handler']);
  assert.deepEqual(after(flow, 'ok'), ['Response']);
});

test('skips a file that is not JavaScript, and keeps the last version that worked', () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'backend-flow-'));
  const app = path.join(folder, 'app.js');
  const notes = path.join(folder, 'notes.js');
  const paths = () => findRoutes([app, notes]).map((route) => route.path);
  try {
    fs.writeFileSync(app, "const app = require('express')();\napp.get('/ok', (req, res) => res.send('ok'));\n");
    fs.writeFileSync(notes, 'departments\n  get /departments\n  Department{ id integer }\n');
    assert.deepEqual(paths(), ['/ok']);
    assert.match(readModule(notes).problem, /Could not read .*notes\.js/);
    assert.equal(readModule(app).problem, null);

    // A mistake while typing must not remove the routes
    fs.writeFileSync(app, 'const app = = 1;');
    fs.utimesSync(app, new Date(), new Date(Date.now() + 5000));
    assert.deepEqual(paths(), ['/ok']);
    assert.match(readModule(app).problem, /app\.js/);
  } finally {
    fs.rmSync(folder, { recursive: true });
  }
});
