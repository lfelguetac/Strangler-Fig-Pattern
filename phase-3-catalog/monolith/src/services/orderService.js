const { getDb } = require('./database');
const { v4: uuidv4 } = require('uuid');
const productService = require('./productService');
const notificationBridge = require('./notificationBridge');

class OrderService {
  getAll(filters = {}) {
    const db = getDb();
    let results = [...db.orders];

    if (filters.user_id) {
      results = results.filter(o => o.user_id === filters.user_id);
    }
    if (filters.status) {
      results = results.filter(o => o.status === filters.status);
    }

    return results.map(o => {
      const user = db.users.find(u => u.id === o.user_id);
      return { ...o, user_name: user?.name, user_email: user?.email };
    }).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }

  getById(id) {
    const db = getDb();
    const order = db.orders.find(o => o.id === id);
    if (!order) return null;

    const user = db.users.find(u => u.id === order.user_id);
    const items = db.order_items
      .filter(i => i.order_id === id)
      .map(i => {
        const product = db.products.find(p => p.id === i.product_id);
        return { ...i, product_name: product?.name };
      });

    return { ...order, user_name: user?.name, user_email: user?.email, items };
  }

  create(data) {
    const db = getDb();
    const id = uuidv4();
    let total = 0;

    const items = data.items.map(item => {
      const product = productService.getById(item.product_id);
      if (!product) throw new Error(`Product ${item.product_id} not found`);
      if (product.stock < item.quantity) {
        throw new Error(`Insufficient stock for ${product.name}`);
      }

      const subtotal = product.price * item.quantity;
      total += subtotal;

      productService.updateStock(item.product_id, -item.quantity);

      const itemId = uuidv4();
      db.order_items.push({ id: itemId, order_id: id, product_id: item.product_id, quantity: item.quantity, price: product.price });

      return { id: itemId, order_id: id, product_id: item.product_id, quantity: item.quantity, price: product.price };
    });

    const order = {
      id,
      user_id: data.user_id,
      status: 'pending',
      total,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    db.orders.push(order);

    const user = db.users.find(u => u.id === data.user_id);

    // Send notification via API Gateway → Notifications Lambda
    // This bridges the gap until Phase 4 when we'll use SQS
    notificationBridge.postToNotifications({
      user_id: data.user_id,
      type: 'order_confirmed',
      message: `Your order #${id} has been confirmed with total $${total.toFixed(2)}`,
      status: 'pending'
    }).catch(err => console.warn(`[OrderService] Notification failed: ${err.message}`));

    return { ...order, user_name: user?.name, user_email: user?.email, items };
  }

  updateStatus(id, status) {
    const db = getDb();
    const order = db.orders.find(o => o.id === id);
    if (!order) return null;

    const validTransitions = {
      pending: ['confirmed', 'cancelled'],
      confirmed: ['shipped', 'cancelled'],
      shipped: ['delivered'],
      delivered: [],
      cancelled: []
    };

    if (!validTransitions[order.status].includes(status)) {
      throw new Error(`Invalid status transition from ${order.status} to ${status}`);
    }

    order.status = status;
    order.updated_at = new Date().toISOString();

    // Send status change notification via API Gateway → Notifications Lambda
    notificationBridge.postToNotifications({
      user_id: order.user_id,
      type: `order_${status}`,
      message: `Your order #${id} is now ${status}`,
      status: 'pending'
    }).catch(err => console.warn(`[OrderService] Notification failed: ${err.message}`));

    if (status === 'cancelled') {
      const items = db.order_items.filter(i => i.order_id === id);
      items.forEach(item => {
        productService.updateStock(item.product_id, item.quantity);
      });
    }

    const user = db.users.find(u => u.id === order.user_id);

    const items = db.order_items
      .filter(i => i.order_id === id)
      .map(i => {
        const product = db.products.find(p => p.id === i.product_id);
        return { ...i, product_name: product?.name };
      });

    return { ...order, user_name: user?.name, user_email: user?.email, items };
  }

  delete(id) {
    const db = getDb();
    const orderIndex = db.orders.findIndex(o => o.id === id);
    if (orderIndex === -1) return false;

    const order = db.orders[orderIndex];
    const items = db.order_items.filter(i => i.order_id === id);

    items.forEach(item => {
      productService.updateStock(item.product_id, item.quantity);
    });

    db.order_items = db.order_items.filter(i => i.order_id !== id);
    db.orders.splice(orderIndex, 1);
    return true;
  }

  getStats() {
    const db = getDb();
    const activeOrders = db.orders.filter(o => o.status !== 'cancelled');
    const byStatus = {};
    db.orders.forEach(o => {
      byStatus[o.status] = (byStatus[o.status] || 0) + 1;
    });

    return {
      total: db.orders.length,
      by_status: Object.entries(byStatus).map(([status, count]) => ({ status, count })),
      total_revenue: activeOrders.reduce((sum, o) => sum + o.total, 0),
      avg_order_value: activeOrders.length ? activeOrders.reduce((sum, o) => sum + o.total, 0) / activeOrders.length : 0
    };
  }
}

module.exports = new OrderService();
