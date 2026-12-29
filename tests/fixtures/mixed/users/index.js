const express = require('express');
const { Pool } = require('pg');
const db = new Pool();
const router = express.Router();
const sendOk = (response, data) => response.status(200).json(data);
router.get('/', (req, res, next) => {
  db.query('SELECT 1', (err, result) => {
    if (err) return next(err);
    const { rows = [], ...rest } = result;
    sendOk(res, rows);
  });
});
router.post('/', async (req, res) => {
  const client = await db.connect();
  try { await client.query('INSERT'); } finally { client.release(); }
  res.sendStatus(201);
});
module.exports = router;
