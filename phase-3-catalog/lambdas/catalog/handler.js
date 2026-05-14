const AWS = require('aws-sdk');
const { v4: uuidv4 } = require('uuid');

const dynamoDb = new AWS.DynamoDB.DocumentClient();
const TABLE_NAME = process.env.CATALOG_TABLE || 'catalog';

const handlers = {
  GET: async (event) => {
    const path = event.path || event.requestContext?.http?.path || '/';
    const params = event.queryStringParameters || {};

    if (path === '/products/categories') {
      return getCategories();
    }

    if (path.match(/^\/products\/[^/]+$/)) {
      const id = path.split('/').pop();
      return getById(id);
    }

    return getAll(params);
  },

  POST: async (event) => {
    const body = JSON.parse(event.body || '{}');
    return create(body);
  },

  PUT: async (event) => {
    const path = event.path || '';
    const id = path.split('/').pop();
    const body = JSON.parse(event.body || '{}');
    return update(id, body);
  },

  PATCH: async (event) => {
    const path = event.path || '';
    const id = path.split('/').pop();
    const body = JSON.parse(event.body || '{}');
    return updateStock(id, body.quantity);
  },

  DELETE: async (event) => {
    const path = event.path || '';
    const id = path.split('/').pop();
    return deleteProduct(id);
  }
};

async function getAll(filters = {}) {
  const params = { TableName: TABLE_NAME };
  const result = await dynamoDb.scan(params).promise();
  let products = result.Items;

  if (filters.category) {
    products = products.filter(p => p.category === filters.category);
  }
  if (filters.min_price) {
    products = products.filter(p => p.price >= parseFloat(filters.min_price));
  }
  if (filters.max_price) {
    products = products.filter(p => p.price <= parseFloat(filters.max_price));
  }
  if (filters.in_stock) {
    products = products.filter(p => p.stock > 0);
  }
  if (filters.search) {
    const search = filters.search.toLowerCase();
    products = products.filter(p =>
      p.name.toLowerCase().includes(search) || (p.description || '').toLowerCase().includes(search)
    );
  }

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ success: true, data: products.sort((a, b) => new Date(b.created_at) - new Date(a.created_at)) })
  };
}

async function getById(id) {
  const params = { TableName: TABLE_NAME, Key: { id } };
  const result = await dynamoDb.get(params).promise();

  if (!result.Item) {
    return {
      statusCode: 404,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: false, error: 'Product not found' })
    };
  }

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ success: true, data: result.Item })
  };
}

async function create(data) {
  if (!data.name || data.price === undefined) {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: false, error: 'name and price are required' })
    };
  }

  const product = {
    id: uuidv4(),
    name: data.name,
    description: data.description || '',
    price: data.price,
    stock: data.stock || 0,
    category: data.category,
    created_at: new Date().toISOString()
  };

  const params = { TableName: TABLE_NAME, Item: product };
  await dynamoDb.put(params).promise();

  return {
    statusCode: 201,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ success: true, data: product })
  };
}

async function update(id, data) {
  const updateFields = [];
  const expressionValues = {};
  const expressionNames = {};

  if (data.name) { updateFields.push('#n = :name'); expressionValues[':name'] = data.name; expressionNames['#n'] = 'name'; }
  if (data.description !== undefined) { updateFields.push('#d = :desc'); expressionValues[':desc'] = data.description; expressionNames['#d'] = 'description'; }
  if (data.price !== undefined) { updateFields.push('#p = :price'); expressionValues[':price'] = data.price; expressionNames['#p'] = 'price'; }
  if (data.stock !== undefined) { updateFields.push('#s = :stock'); expressionValues[':stock'] = data.stock; expressionNames['#s'] = 'stock'; }
  if (data.category) { updateFields.push('#c = :cat'); expressionValues[':cat'] = data.category; expressionNames['#c'] = 'category'; }

  if (updateFields.length === 0) {
    return getById(id);
  }

  const params = {
    TableName: TABLE_NAME,
    Key: { id },
    UpdateExpression: `SET ${updateFields.join(', ')}`,
    ExpressionAttributeValues: expressionValues,
    ExpressionAttributeNames: expressionNames,
    ReturnValues: 'ALL_NEW'
  };

  try {
    const result = await dynamoDb.update(params).promise();
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: true, data: result.Attributes })
    };
  } catch (error) {
    if (error.code === 'ConditionalCheckFailedException') {
      return {
        statusCode: 404,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ success: false, error: 'Product not found' })
      };
    }
    throw error;
  }
}

async function updateStock(id, quantity) {
  if (quantity === undefined) {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: false, error: 'quantity is required' })
    };
  }

  const getParams = { TableName: TABLE_NAME, Key: { id } };
  const getResult = await dynamoDb.get(getParams).promise();

  if (!getResult.Item) {
    return {
      statusCode: 404,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: false, error: 'Product not found' })
    };
  }

  const newStock = getResult.Item.stock + quantity;
  if (newStock < 0) {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: false, error: `Insufficient stock. Available: ${getResult.Item.stock}` })
    };
  }

  const params = {
    TableName: TABLE_NAME,
    Key: { id },
    UpdateExpression: 'SET #s = :stock',
    ExpressionAttributeNames: { '#s': 'stock' },
    ExpressionAttributeValues: { ':stock': newStock },
    ReturnValues: 'ALL_NEW'
  };

  const result = await dynamoDb.update(params).promise();
  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ success: true, data: result.Attributes })
  };
}

async function deleteProduct(id) {
  const params = { TableName: TABLE_NAME, Key: { id }, ReturnValues: 'ALL_OLD' };
  const result = await dynamoDb.delete(params).promise();

  if (!result.Attributes) {
    return {
      statusCode: 404,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: false, error: 'Product not found' })
    };
  }

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ success: true, message: 'Product deleted' })
  };
}

async function getCategories() {
  const params = { TableName: TABLE_NAME };
  const result = await dynamoDb.scan(params).promise();
  const products = result.Items;

  const categories = {};
  products.forEach(p => {
    if (!categories[p.category]) {
      categories[p.category] = { category: p.category, product_count: 0, total_price: 0 };
    }
    categories[p.category].product_count++;
    categories[p.category].total_price += p.price;
  });

  const categoryList = Object.values(categories).map(c => ({
    ...c,
    avg_price: c.total_price / c.product_count
  }));

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ success: true, data: categoryList })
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
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: false, error: error.message })
    };
  }
};
