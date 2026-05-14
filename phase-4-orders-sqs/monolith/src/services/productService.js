const { getDb } = require('./database');
const { v4: uuidv4 } = require('uuid');

class ProductService {
  getAll(filters = {}) {
    const db = getDb();
    let results = [...db.products];

    if (filters.category) {
      results = results.filter(p => p.category === filters.category);
    }
    if (filters.min_price) {
      results = results.filter(p => p.price >= parseFloat(filters.min_price));
    }
    if (filters.max_price) {
      results = results.filter(p => p.price <= parseFloat(filters.max_price));
    }
    if (filters.in_stock) {
      results = results.filter(p => p.stock > 0);
    }
    if (filters.search) {
      const search = filters.search.toLowerCase();
      results = results.filter(p => 
        p.name.toLowerCase().includes(search) || p.description.toLowerCase().includes(search)
      );
    }

    return results.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }

  getById(id) {
    const db = getDb();
    return db.products.find(p => p.id === id);
  }

  create(data) {
    const db = getDb();
    const product = {
      id: uuidv4(),
      name: data.name,
      description: data.description || '',
      price: data.price,
      stock: data.stock || 0,
      category: data.category,
      created_at: new Date().toISOString()
    };
    db.products.push(product);
    return product;
  }

  update(id, data) {
    const db = getDb();
    const product = db.products.find(p => p.id === id);
    if (!product) return null;

    if (data.name) product.name = data.name;
    if (data.description !== undefined) product.description = data.description;
    if (data.price !== undefined) product.price = data.price;
    if (data.stock !== undefined) product.stock = data.stock;
    if (data.category) product.category = data.category;

    return product;
  }

  updateStock(id, quantity) {
    const db = getDb();
    const product = db.products.find(p => p.id === id);
    if (!product) return null;

    const newStock = product.stock + quantity;
    if (newStock < 0) {
      throw new Error(`Insufficient stock for product ${id}. Available: ${product.stock}`);
    }

    product.stock = newStock;
    return product;
  }

  delete(id) {
    const db = getDb();
    const index = db.products.findIndex(p => p.id === id);
    if (index === -1) return false;
    db.products.splice(index, 1);
    return true;
  }

  getCategories() {
    const db = getDb();
    const categories = {};
    db.products.forEach(p => {
      if (!categories[p.category]) {
        categories[p.category] = { category: p.category, product_count: 0, total_price: 0 };
      }
      categories[p.category].product_count++;
      categories[p.category].total_price += p.price;
    });
    return Object.values(categories).map(c => ({ ...c, avg_price: c.total_price / c.product_count }));
  }
}

module.exports = new ProductService();
