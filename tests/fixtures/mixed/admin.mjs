export default function registerAdmin(app) {
  app.get('/admin', (req, res) => res.sendStatus(200));
}
