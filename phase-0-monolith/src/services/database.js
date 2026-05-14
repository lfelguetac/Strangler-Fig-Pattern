const { v4: uuidv4 } = require('uuid');

const db = {
  users: [
    { id: 'usr-001', name: 'Alice Johnson', email: 'alice@example.com', role: 'customer', created_at: new Date().toISOString() },
    { id: 'usr-002', name: 'Bob Smith', email: 'bob@example.com', role: 'customer', created_at: new Date().toISOString() },
    { id: 'usr-003', name: 'Admin User', email: 'admin@example.com', role: 'admin', created_at: new Date().toISOString() },
  ],
  products: [
    { id: 'prod-001', name: 'Laptop Pro', description: 'High-performance laptop', price: 1299.99, stock: 50, category: 'electronics', created_at: new Date().toISOString() },
    { id: 'prod-002', name: 'Wireless Mouse', description: 'Ergonomic wireless mouse', price: 29.99, stock: 200, category: 'electronics', created_at: new Date().toISOString() },
    { id: 'prod-003', name: 'USB-C Hub', description: '7-in-1 USB-C hub', price: 49.99, stock: 150, category: 'accessories', created_at: new Date().toISOString() },
    { id: 'prod-004', name: 'Mechanical Keyboard', description: 'RGB mechanical keyboard', price: 149.99, stock: 75, category: 'electronics', created_at: new Date().toISOString() },
    { id: 'prod-005', name: 'Monitor 27"', description: '4K IPS monitor', price: 399.99, stock: 30, category: 'electronics', created_at: new Date().toISOString() },
  ],
  orders: [
    { id: 'ord-001', user_id: 'usr-001', status: 'completed', total: 1329.98, created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
    { id: 'ord-002', user_id: 'usr-002', status: 'pending', total: 199.98, created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
    { id: 'ord-003', user_id: 'usr-001', status: 'shipped', total: 399.99, created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
  ],
  order_items: [
    { id: 'item-001', order_id: 'ord-001', product_id: 'prod-001', quantity: 1, price: 1299.99 },
    { id: 'item-002', order_id: 'ord-001', product_id: 'prod-002', quantity: 1, price: 29.99 },
    { id: 'item-003', order_id: 'ord-002', product_id: 'prod-003', quantity: 2, price: 49.99 },
    { id: 'item-004', order_id: 'ord-002', product_id: 'prod-004', quantity: 1, price: 149.99 },
    { id: 'item-005', order_id: 'ord-003', product_id: 'prod-005', quantity: 1, price: 399.99 },
  ],
  notifications: [
    { id: 'notif-001', user_id: 'usr-001', type: 'order_confirmed', message: 'Your order #ord-001 has been confirmed', status: 'sent', created_at: new Date().toISOString() },
    { id: 'notif-002', user_id: 'usr-002', type: 'order_pending', message: 'Your order #ord-002 is being processed', status: 'pending', created_at: new Date().toISOString() },
    { id: 'notif-003', user_id: 'usr-001', type: 'order_shipped', message: 'Your order #ord-003 has been shipped', status: 'sent', created_at: new Date().toISOString() },
  ]
};

function getDb() {
  return db;
}

module.exports = { getDb };
