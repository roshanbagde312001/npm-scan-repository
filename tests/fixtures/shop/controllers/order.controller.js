const OrderService = require('../services/order.service');
const service = new OrderService();

module.exports = {
  async list(req, res) {
    const orders = await service.list(req.user);
    res.json(orders);
  },
  create: async (req, res, next) => {
    try {
      const order = await service.create(req.user, req.body);
      res.status(201).json(order);
    } catch (error) {
      next(error);
    }
  },
  async changeStatus(req, res) {
    switch (req.body.status) {
      case 'paid':
        await service.pay(req.params.id);
        break;
      case 'cancelled':
      case 'refunded':
        await service.cancel(req.params.id);
        break;
      default:
        return res.status(400).json({ error: 'Unknown status' });
    }
    res.sendStatus(204);
  },
  remove(req, res, next) {
    service.remove(req.params.id).then(() => res.sendStatus(204)).catch(next);
  },
};
