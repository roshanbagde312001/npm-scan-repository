const jwt = require('jsonwebtoken');
exports.requireLogin = (req, res, next) => {
  const token = req.headers.authorization;
  if (!token) return res.status(401).json({ error: 'Log in first' });
  try {
    req.user = jwt.verify(token, process.env.KEY);
    next();
  } catch (error) {
    res.status(401).json({ error: 'Bad token' });
  }
};
exports.allow = (role) => (req, res, next) => (req.user.role === role ? next() : res.sendStatus(403));
