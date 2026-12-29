// Adds the dashboard to your own Express server, on the same port:
//   const backendFlow = require('backend-flow');
//   app.use('/backend-flow', backendFlow());

function backendFlow() {
  // The page shows your code, so it stays off on a live server
  if (process.env.NODE_ENV === 'production') return (req, res, next) => next();

  let dashboard;
  return (req, res, next) => {
    dashboard ??= require('./dashboard').createDashboard(); // loaded when the page is first opened
    dashboard(req, res, next);
  };
}

module.exports = backendFlow;
