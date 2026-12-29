const { Router } = require('express');
const orders = require('./order.routes');
const router = Router();
router.use('/orders', orders);
module.exports = router;
