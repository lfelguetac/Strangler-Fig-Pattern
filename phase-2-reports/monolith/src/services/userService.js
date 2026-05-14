const { getDb } = require('./database');
const { v4: uuidv4 } = require('uuid');

class UserService {
  getAll(filters = {}) {
    const db = getDb();
    let results = [...db.users];

    if (filters.role) {
      results = results.filter(u => u.role === filters.role);
    }
    if (filters.search) {
      const search = filters.search.toLowerCase();
      results = results.filter(u => 
        u.name.toLowerCase().includes(search) || u.email.toLowerCase().includes(search)
      );
    }

    return results.map(u => ({ id: u.id, name: u.name, email: u.email, role: u.role, created_at: u.created_at }));
  }

  getById(id) {
    const db = getDb();
    const user = db.users.find(u => u.id === id);
    if (!user) return null;
    return { id: user.id, name: user.name, email: user.email, role: user.role, created_at: user.created_at };
  }

  create(data) {
    const db = getDb();
    if (db.users.find(u => u.email === data.email)) {
      throw new Error('Email already exists');
    }
    const user = {
      id: uuidv4(),
      name: data.name,
      email: data.email,
      role: data.role || 'customer',
      created_at: new Date().toISOString()
    };
    db.users.push(user);
    return { id: user.id, name: user.name, email: user.email, role: user.role, created_at: user.created_at };
  }

  update(id, data) {
    const db = getDb();
    const user = db.users.find(u => u.id === id);
    if (!user) return null;

    if (data.name) user.name = data.name;
    if (data.email) user.email = data.email;
    if (data.role) user.role = data.role;

    return { id: user.id, name: user.name, email: user.email, role: user.role, created_at: user.created_at };
  }

  delete(id) {
    const db = getDb();
    const index = db.users.findIndex(u => u.id === id);
    if (index === -1) return false;
    db.users.splice(index, 1);
    return true;
  }

  getOrderHistory(userId) {
    const db = getDb();
    const orders = db.orders.filter(o => o.user_id === userId);
    return orders.map(o => ({
      ...o,
      item_count: db.order_items.filter(i => i.order_id === o.id).length
    })).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }
}

module.exports = new UserService();
