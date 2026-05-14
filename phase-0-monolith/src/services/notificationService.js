const { getDb } = require('./database');
const { v4: uuidv4 } = require('uuid');

class NotificationService {
  getAll(filters = {}) {
    const db = getDb();
    let results = [...db.notifications];

    if (filters.user_id) {
      results = results.filter(n => n.user_id === filters.user_id);
    }
    if (filters.status) {
      results = results.filter(n => n.status === filters.status);
    }
    if (filters.type) {
      results = results.filter(n => n.type === filters.type);
    }

    return results.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }

  getById(id) {
    const db = getDb();
    return db.notifications.find(n => n.id === id);
  }

  create(data) {
    const db = getDb();
    const notification = {
      id: uuidv4(),
      user_id: data.user_id,
      type: data.type,
      message: data.message,
      status: data.status || 'pending',
      created_at: new Date().toISOString()
    };
    db.notifications.push(notification);
    return notification;
  }

  updateStatus(id, status) {
    const db = getDb();
    const notification = db.notifications.find(n => n.id === id);
    if (!notification) return null;
    notification.status = status;
    return notification;
  }

  delete(id) {
    const db = getDb();
    const index = db.notifications.findIndex(n => n.id === id);
    if (index === -1) return false;
    db.notifications.splice(index, 1);
    return true;
  }

  getStats() {
    const db = getDb();
    const byStatus = {};
    const byType = {};

    db.notifications.forEach(n => {
      byStatus[n.status] = (byStatus[n.status] || 0) + 1;
      byType[n.type] = (byType[n.type] || 0) + 1;
    });

    return { by_status: byStatus, by_type: byType, total: db.notifications.length };
  }

  sendPending() {
    const db = getDb();
    const pending = db.notifications.filter(n => n.status === 'pending');
    
    const results = pending.map(notification => {
      console.log(`[NotificationService] Sending ${notification.type} to user ${notification.user_id}: ${notification.message}`);
      notification.status = 'sent';
      return { ...notification };
    });

    return results;
  }
}

module.exports = new NotificationService();
