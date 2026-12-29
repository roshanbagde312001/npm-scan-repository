first = (req, res, next) => { next(); };
const second = (req, res, next) => { if (!req.ok) return res.sendStatus(403); next(); };
const checks = { first: first, second };
module.exports = checks;
