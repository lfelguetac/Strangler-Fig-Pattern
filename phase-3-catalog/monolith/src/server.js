const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const { errorHandler, notFoundHandler, requestLogger } = require('./middleware');

const usersRouter = require('./routes/users');
// products removed - handled by Lambda via API Gateway
const ordersRouter = require('./routes/orders');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(requestLogger);

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 100 });
app.use('/api/', limiter);

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString(), version: '1.3.0', phase: '3' });
});

app.use('/api/users', usersRouter);
// /api/products removed - handled by Lambda
app.use('/api/orders', ordersRouter);

app.use(notFoundHandler);
app.use(errorHandler);

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Monolith Phase 3 running on http://localhost:${PORT}`);
    console.log(`NOTE: /notifications/*, /reports/*, /products/* → Lambda`);
    console.log(`      /api/users/*, /api/orders/* → Monolith`);
  });
}

module.exports = app;
