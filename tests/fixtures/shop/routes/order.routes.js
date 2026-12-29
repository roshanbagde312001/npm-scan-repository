const express = require('express');
const controller = require('../controllers/order.controller');
const { allow } = require('../middleware/auth');
const wrap = require('../lib/wrap');
const router = express.Router();
router.route('/').get(wrap(controller.list)).post(allow('buyer'), controller.create);
router.patch('/:id/status', controller.changeStatus);
router.delete('/:id', [allow('admin')], controller.remove);
module.exports = router;
