const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const { errorHandler, notFoundHandler, requestLogger } = require('./middleware');

const usersRouter = require('./routes/users');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(requestLogger);

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 100 });
app.use('/api/', limiter);

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString(), version: '1.4.0', phase: '4' });
});

// Only users remain - everything else is in Lambdas
app.use('/api/users', usersRouter);

app.use(notFoundHandler);
app.use(errorHandler);

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Monolith Phase 4 running on http://localhost:${PORT}`);
    console.log(`REMAINING: /api/users/* only`);
    console.log(`MIGRATED: /notifications/*, /reports/*, /products/*, /orders/* → Lambda`);
  });
}

module.exports = app;
