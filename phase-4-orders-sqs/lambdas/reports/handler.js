const https = require('https');
const http = require('http');

const MONOLITH_URL = process.env.MONOLITH_URL || 'http://localhost:3000';

function fetchFromMonolith(path) {
  return new Promise((resolve, reject) => {
    const url = new URL(`${MONOLITH_URL}${path}`);
    const client = url.protocol === 'https:' ? https : http;

    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method: 'GET',
      headers: { 'Content-Type': 'application/json' }
    };

    const req = client.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(new Error(`Failed to parse response from monolith: ${e.message}`));
        }
      });
    });

    req.on('error', reject);
    req.setTimeout(5000, () => {
      req.destroy();
      reject(new Error('Timeout fetching from monolith'));
    });
    req.end();
  });
}

const handlers = {
  GET: async (event) => {
    const path = event.path || event.requestContext?.http?.path || '/';

    if (path === '/reports/dashboard') {
      return getDashboard();
    }
    if (path === '/reports/sales') {
      const period = event.queryStringParameters?.period || '30d';
      return getSalesReport(period);
    }
    if (path === '/reports/products') {
      return getProductReport();
    }
    if (path === '/reports/users') {
      return getUserReport();
    }
    if (path === '/reports/notifications') {
      return getNotificationReport();
    }
    if (path === '/reports/low-stock') {
      const threshold = event.queryStringParameters?.threshold || 10;
      return getLowStockProducts(parseInt(threshold));
    }

    return {
      statusCode: 404,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: false, error: 'Report endpoint not found' })
    };
  }
};

async function getDashboard() {
  const [sales, products, notifications] = await Promise.all([
    fetchFromMonolith('/api/reports/sales?period=7d'),
    fetchFromMonolith('/api/reports/products'),
    fetchFromMonolith('/api/reports/notifications')
  ]);

  const lowStock = await fetchFromMonolith('/api/reports/low-stock');

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      success: true,
      data: {
        sales: sales.data,
        products: {
          top_sellers: products.data?.top_products?.slice(0, 5) || [],
          low_stock: lowStock.data || []
        },
        notifications: notifications.data
      }
    })
  };
}

async function getSalesReport(period) {
  const result = await fetchFromMonolith(`/api/reports/sales?period=${period}`);
  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(result)
  };
}

async function getProductReport() {
  const result = await fetchFromMonolith('/api/reports/products');
  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(result)
  };
}

async function getUserReport() {
  const result = await fetchFromMonolith('/api/reports/users');
  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(result)
  };
}

async function getNotificationReport() {
  const result = await fetchFromMonolith('/api/reports/notifications');
  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(result)
  };
}

async function getLowStockProducts(threshold) {
  const result = await fetchFromMonolith(`/api/reports/low-stock?threshold=${threshold}`);
  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(result)
  };
}

exports.handler = async (event) => {
  console.log('Event:', JSON.stringify(event, null, 2));

  try {
    const httpMethod = event.httpMethod || event.requestContext?.http?.method || 'GET';
    const handler = handlers[httpMethod];

    if (!handler) {
      return {
        statusCode: 405,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ success: false, error: 'Method not allowed' })
      };
    }

    return await handler(event);
  } catch (error) {
    console.error('Error:', error);
    return {
      statusCode: 502,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: false, error: `Failed to fetch report: ${error.message}` })
    };
  }
};
