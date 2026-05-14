const { getDb } = require('./database');

class ReportService {
  getSalesReport(period = '30d') {
    const db = getDb();
    const now = new Date();
    const days = { '7d': 7, '30d': 30, '90d': 90, '1y': 365 };
    const cutoff = new Date(now.getTime() - (days[period] || 30) * 24 * 60 * 60 * 1000);

    const sales = db.orders
      .filter(o => o.status !== 'cancelled' && new Date(o.created_at) >= cutoff)
      .reduce((acc, o) => {
        const date = o.created_at.split('T')[0];
        if (!acc[date]) {
          acc[date] = { date, order_count: 0, revenue: 0, orders: [] };
        }
        acc[date].order_count++;
        acc[date].revenue += o.total;
        acc[date].orders.push(o);
        return acc;
      }, {});

    const dailyBreakdown = Object.values(sales)
      .map(s => ({ ...s, avg_order_value: s.revenue / s.order_count }))
      .sort((a, b) => b.date.localeCompare(a.date));

    return {
      period,
      total_revenue: dailyBreakdown.reduce((sum, s) => sum + s.revenue, 0),
      total_orders: dailyBreakdown.reduce((sum, s) => sum + s.order_count, 0),
      daily_breakdown: dailyBreakdown
    };
  }

  getProductReport() {
    const db = getDb();
    const activeOrders = db.orders.filter(o => o.status !== 'cancelled');
    const activeOrderIds = new Set(activeOrders.map(o => o.id));

    const productSales = {};
    db.order_items.forEach(item => {
      if (!activeOrderIds.has(item.order_id)) return;
      if (!productSales[item.product_id]) {
        const product = db.products.find(p => p.id === item.product_id);
        productSales[item.product_id] = {
          id: item.product_id,
          name: product?.name,
          category: product?.category,
          units_sold: 0,
          revenue: 0,
          current_stock: product?.stock
        };
      }
      productSales[item.product_id].units_sold += item.quantity;
      productSales[item.product_id].revenue += item.quantity * item.price;
    });

    const topProducts = Object.values(productSales).sort((a, b) => b.revenue - a.revenue);

    const categorySummary = {};
    topProducts.forEach(p => {
      if (!categorySummary[p.category]) {
        categorySummary[p.category] = { category: p.category, product_count: 0, units_sold: 0, revenue: 0 };
      }
      categorySummary[p.category].product_count++;
      categorySummary[p.category].units_sold += p.units_sold;
      categorySummary[p.category].revenue += p.revenue;
    });

    return { top_products: topProducts, category_summary: Object.values(categorySummary) };
  }

  getUserReport() {
    const db = getDb();
    const activeOrders = db.orders.filter(o => o.status !== 'cancelled');

    const userStats = {};
    activeOrders.forEach(o => {
      if (!userStats[o.user_id]) {
        const user = db.users.find(u => u.id === o.user_id);
        userStats[o.user_id] = {
          id: o.user_id,
          name: user?.name,
          email: user?.email,
          order_count: 0,
          total_spent: 0,
          last_order_date: o.created_at
        };
      }
      userStats[o.user_id].order_count++;
      userStats[o.user_id].total_spent += o.total;
      if (o.created_at > userStats[o.user_id].last_order_date) {
        userStats[o.user_id].last_order_date = o.created_at;
      }
    });

    const topCustomers = Object.values(userStats)
      .map(u => ({ ...u, avg_order_value: u.total_spent / u.order_count }))
      .sort((a, b) => b.total_spent - a.total_spent);

    return { top_customers: topCustomers };
  }

  getNotificationReport() {
    const db = getDb();
    const summary = {};
    db.notifications.forEach(n => {
      const key = `${n.type}_${n.status}`;
      summary[key] = { type: n.type, status: n.status, count: (summary[key]?.count || 0) + 1 };
    });

    const sent = db.notifications.filter(n => n.status === 'sent').length;
    const total = db.notifications.length;

    return { summary: Object.values(summary), delivery_rate: total ? (sent / total) * 100 : 0 };
  }

  getDashboard() {
    return {
      sales: this.getSalesReport('7d'),
      products: {
        top_sellers: this.getProductReport().top_products.slice(0, 5),
        low_stock: this.getLowStockProducts()
      },
      notifications: this.getNotificationReport()
    };
  }

  getLowStockProducts(threshold = 10) {
    const db = getDb();
    return db.products
      .filter(p => p.stock <= threshold)
      .sort((a, b) => a.stock - b.stock)
      .map(p => ({ id: p.id, name: p.name, stock: p.stock, category: p.category }));
  }
}

module.exports = new ReportService();
