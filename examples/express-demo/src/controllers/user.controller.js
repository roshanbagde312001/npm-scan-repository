const userService = require('../services/user.service');

exports.list = (req, res) => {
  res.json(userService.findAll());
};

exports.register = (req, res) => {
  res.status(201).json(userService.create(req.body.email));
};