module.exports = function validateUser(req, res, next) {
  if (!req.body?.email) {
    return res.status(400).json({ error: 'email is required' });
  }
  next();
};