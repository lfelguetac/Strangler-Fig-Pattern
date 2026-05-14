const AWS = require('aws-sdk');
const { v4: uuidv4 } = require('uuid');

const dynamoDb = new AWS.DynamoDB.DocumentClient();
const TABLE_NAME = process.env.USERS_TABLE || 'users';

const handlers = {
  GET: async (event) => {
    const path = event.path || event.requestContext?.http?.path || '/';
    const params = event.queryStringParameters || {};

    if (path.match(/^\/users\/[^/]+\/orders$/)) {
      const userId = path.split('/')[2];
      return getOrderHistory(userId);
    }

    if (path.match(/^\/users\/[^/]+$/)) {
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

  DELETE: async (event) => {
    const path = event.path || '';
    const id = path.split('/').pop();
    return deleteUser(id);
  }
};

async function getAll(filters = {}) {
  const params = { TableName: TABLE_NAME };
  const result = await dynamoDb.scan(params).promise();
  let users = result.Items;

  if (filters.role) {
    users = users.filter(u => u.role === filters.role);
  }
  if (filters.search) {
    const search = filters.search.toLowerCase();
    users = users.filter(u =>
      u.name.toLowerCase().includes(search) || u.email.toLowerCase().includes(search)
    );
  }

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ success: true, data: users })
  };
}

async function getById(id) {
  const params = { TableName: TABLE_NAME, Key: { id } };
  const result = await dynamoDb.get(params).promise();

  if (!result.Item) {
    return {
      statusCode: 404,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: false, error: 'User not found' })
    };
  }

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ success: true, data: result.Item })
  };
}

async function create(data) {
  if (!data.name || !data.email) {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: false, error: 'name and email are required' })
    };
  }

  // Check if email exists
  const existingParams = {
    TableName: TABLE_NAME,
    IndexName: 'EmailIndex',
    KeyConditionExpression: 'email = :email',
    ExpressionAttributeValues: { ':email': data.email }
  };

  try {
    const existing = await dynamoDb.query(existingParams).promise();
    if (existing.Items.length > 0) {
      return {
        statusCode: 409,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ success: false, error: 'Email already exists' })
      };
    }
  } catch (e) {
    // Index might not exist, continue
  }

  const user = {
    id: uuidv4(),
    name: data.name,
    email: data.email,
    role: data.role || 'customer',
    created_at: new Date().toISOString()
  };

  const params = { TableName: TABLE_NAME, Item: user };
  await dynamoDb.put(params).promise();

  return {
    statusCode: 201,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ success: true, data: user })
  };
}

async function update(id, data) {
  const updateFields = [];
  const expressionValues = {};
  const expressionNames = {};

  if (data.name) { updateFields.push('#n = :name'); expressionValues[':name'] = data.name; expressionNames['#n'] = 'name'; }
  if (data.email) { updateFields.push('#e = :email'); expressionValues[':email'] = data.email; expressionNames['#e'] = 'email'; }
  if (data.role) { updateFields.push('#r = :role'); expressionValues[':role'] = data.role; expressionNames['#r'] = 'role'; }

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
        body: JSON.stringify({ success: false, error: 'User not found' })
      };
    }
    throw error;
  }
}

async function deleteUser(id) {
  const params = { TableName: TABLE_NAME, Key: { id }, ReturnValues: 'ALL_OLD' };
  const result = await dynamoDb.delete(params).promise();

  if (!result.Attributes) {
    return {
      statusCode: 404,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: false, error: 'User not found' })
    };
  }

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ success: true, message: 'User deleted' })
  };
}

async function getOrderHistory(userId) {
  // In a full serverless architecture, orders are in DynamoDB
  const ordersTable = process.env.ORDERS_TABLE || 'orders';
  const ordersParams = {
    TableName: ordersTable,
    IndexName: 'UserIdIndex',
    KeyConditionExpression: 'user_id = :userId',
    ExpressionAttributeValues: { ':userId': userId }
  };

  try {
    const ordersResult = await dynamoDb.query(ordersParams).promise();
    const orders = ordersResult.Items.map(o => ({
      ...o,
      item_count: o.items ? o.items.length : 0
    })).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: true, data: orders })
    };
  } catch (e) {
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: true, data: [] })
    };
  }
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
