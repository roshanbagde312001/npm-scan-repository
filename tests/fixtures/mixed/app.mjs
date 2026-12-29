import express, { Router } from 'express';
import users from './users/index.js';
import * as jobs from './jobs.mjs';
import registerAdmin from './admin.mjs';
const app = express();
app.use('/v1/users', users);
app.use('/v2/users', users);
registerAdmin(app);
const local = Router();
local.get('/tree', (req, res) => { res.json(jobs.walk(jobs.root)); });
local.get('/file', async (req, res) => {
  const name = req.query.name ?? 'a';
  outer: for (let i = 0; i < 3; i++) { while (true) { if (i) break outer; break; } }
  const reply = await fetch(`http://x/${name}`);
  reply.ok ? res.send(await reply.text()) : res.status(502).end();
});
local.get('/forgot', (req, res) => { if (req.query.a) { res.send('a'); } });
app.use(local);
app.get(/^\/re/, (req, res) => res.redirect('/'));
app.get('setting');
export default app;
