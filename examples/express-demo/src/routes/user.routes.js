const express = require('express');
const validateUser = require('../middleware/validateUser');
const userController = require('../controllers/user.controller');

const router = express.Router();

router.get('/', userController.list);
router.post('/', userController.list);
router.post('/register', validateUser, userController.register);
router.post('/deleted', validateUser, userController.register);

module.exports = router;