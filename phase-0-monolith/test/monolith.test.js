const request = require('supertest');
const app = require('../src/server');

describe('Monolith API', () => {
  describe('Health Check', () => {
    it('should return health status', async () => {
      const res = await request(app).get('/health');
      expect(res.statusCode).toBe(200);
      expect(res.body.status).toBe('ok');
    });
  });

  describe('Users', () => {
    it('should get all users', async () => {
      const res = await request(app).get('/api/users');
      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBeGreaterThan(0);
    });

    it('should get user by id', async () => {
      const res = await request(app).get('/api/users/usr-001');
      expect(res.statusCode).toBe(200);
      expect(res.body.data.name).toBe('Alice Johnson');
    });

    it('should create a new user', async () => {
      const res = await request(app)
        .post('/api/users')
        .send({ name: 'Test User', email: 'test@example.com' });
      expect(res.statusCode).toBe(201);
      expect(res.body.data.name).toBe('Test User');
    });
  });

  describe('Products', () => {
    it('should get all products', async () => {
      const res = await request(app).get('/api/products');
      expect(res.statusCode).toBe(200);
      expect(res.body.data.length).toBe(5);
    });

    it('should filter products by category', async () => {
      const res = await request(app).get('/api/products?category=electronics');
      expect(res.statusCode).toBe(200);
      expect(res.body.data.every(p => p.category === 'electronics')).toBe(true);
    });
  });

  describe('Orders', () => {
    it('should get all orders', async () => {
      const res = await request(app).get('/api/orders');
      expect(res.statusCode).toBe(200);
      expect(res.body.data.length).toBeGreaterThan(0);
    });

    it('should get order by id with items', async () => {
      const res = await request(app).get('/api/orders/ord-001');
      expect(res.statusCode).toBe(200);
      expect(res.body.data.items.length).toBeGreaterThan(0);
    });
  });

  describe('Notifications', () => {
    it('should get all notifications', async () => {
      const res = await request(app).get('/api/notifications');
      expect(res.statusCode).toBe(200);
      expect(res.body.data.length).toBeGreaterThan(0);
    });

    it('should create a notification', async () => {
      const res = await request(app)
        .post('/api/notifications')
        .send({ user_id: 'usr-001', type: 'test', message: 'Test notification' });
      expect(res.statusCode).toBe(201);
      expect(res.body.data.type).toBe('test');
    });
  });

  describe('Reports', () => {
    it('should get dashboard', async () => {
      const res = await request(app).get('/api/reports/dashboard');
      expect(res.statusCode).toBe(200);
      expect(res.body.data).toHaveProperty('sales');
      expect(res.body.data).toHaveProperty('products');
    });

    it('should get sales report', async () => {
      const res = await request(app).get('/api/reports/sales?period=30d');
      expect(res.statusCode).toBe(200);
      expect(res.body.data).toHaveProperty('period');
    });
  });
});
