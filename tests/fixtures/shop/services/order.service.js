const axios = require('axios');
const Order = require('../models/order');

class OrderService {
  list(user) {
    return Order.find({ user: user.id }).sort('date').lean();
  }

  async create(user, { items }) {
    if (!items || items.length === 0) {
      throw new Error('Empty order');
    }
    let total = 0;
    for (const item of items) {
      const stock = await axios.get(`http://stock/${item.id}`);
      if (stock.data.count < item.count) continue;
      total += item.price * item.count;
    }
    const order = await Order.create({ user: user.id, items, total });
    return order;
  }

  async pay(id) {
    const order = await this.load(id);
    order.status = 'paid';
    await order.save();
  }

  async cancel(id) {
    const order = await this.load(id);
    await order.deleteOne();
  }

  async load(id) {
    const order = await Order.findById(id);
    if (!order) throw new Error('Not found');
    return order;
  }

  async remove(id) {
    await Order.deleteOne({ _id: id });
  }
}

module.exports = OrderService;
