const express = require('express');
const logger = require('some-logger');
const users = require('./users');
const checks = require('./checks');
const app = express();
app.use(require('method-override')((req) => req.body.method));
const BASE = '/api';
app.use((req, res, next) => { measure(req, () => logger()(req, res, next)); });
function measure(req, done) { req.start = Date.now(); done(); }
[{ path: '/users', router: users }].forEach((item) => { app.use(`${BASE}${item.path}`, item.router); });
require('./setup')(app);
const both = [checks.first, checks.second];
app.get(BASE + '/both', both, (req, res) => { const ok = () => res.json({}); ok(); });
