const express = require('express');
const auth = require('./middleware/auth');
const { errorHandler } = require('./middleware/errors');

const app = express();
app.use(express.json());
app.use('/api', auth.requireLogin, require('./routes'));
app.get('/health', (req, res) => res.send('ok'));
app.get('/missing', notDefinedAnywhere);
app.use(errorHandler);
module.exports = app;
