const AWS = require('aws-sdk');
const { v4: uuidv4 } = require('uuid');

const dynamoDb = new AWS.DynamoDB.DocumentClient();
const TABLE_NAME = process.env.NOTIFICATIONS_TABLE || 'notifications';

const handlers = {
  GET: async (event) => {
    const { path, queryStringParameters = {} } = event;

    if (path === '/notifications/stats') {
      return getStats();
    }

    if (path === '/notifications/pending/send') {
      return sendPending();
    }

    if (path.match(/^\/notifications\/[^/]+$/)) {
      const id = path.split('/').pop();
      return getById(id);
    }

    return getAll(queryStringParameters);
  },

  POST: async (event) => {
    const body = JSON.parse(event.body || '{}');
    return create(body);
  },

  PATCH: async (event) => {
    const { path, body } = event;
    const id = path.split('/').pop();
    const data = JSON.parse(body || '{}');
    return updateStatus(id, data.status);
  },

  DELETE: async (event) => {
    const id = event.path.split('/').pop();
    return deleteNotification(id);
  }
};

async function getAll(filters = {}) {
  const params = { TableName: TABLE_NAME };

  if (filters.user_id || filters.status || filters.type) {
    params.FilterExpression = [];
    params.ExpressionAttributeValues = {};

    if (filters.user_id) {
      params.FilterExpression.push('user_id = :uid');
      params.ExpressionAttributeValues[':uid'] = filters.user_id;
    }
    if (filters.status) {
      params.FilterExpression.push('#s = :status');
      params.ExpressionAttributeValues[':status'] = filters.status;
      params.ExpressionAttributeNames = { '#s': 'status' };
    }
    if (filters.type) {
      params.FilterExpression.push('#t = :type');
      params.ExpressionAttributeValues[':type'] = filters.type;
      params.ExpressionAttributeNames = { ...(params.ExpressionAttributeNames || {}), '#t': 'type' };
    }

    params.FilterExpression = params.FilterExpression.join(' AND ');
  }

  const result = await dynamoDb.scan(params).promise();
  const notifications = result.Items.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ success: true, data: notifications })
  };
}

async function getById(id) {
  const params = { TableName: TABLE_NAME, Key: { id } };
  const result = await dynamoDb.get(params).promise();

  if (!result.Item) {
    return {
      statusCode: 404,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: false, error: 'Notification not found' })
    };
  }

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ success: true, data: result.Item })
  };
}

async function create(data) {
  if (!data.user_id || !data.type || !data.message) {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: false, error: 'user_id, type, and message are required' })
    };
  }

  const notification = {
    id: uuidv4(),
    user_id: data.user_id,
    type: data.type,
    message: data.message,
    status: data.status || 'pending',
    created_at: new Date().toISOString()
  };

  const params = { TableName: TABLE_NAME, Item: notification };
  await dynamoDb.put(params).promise();

  return {
    statusCode: 201,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ success: true, data: notification })
  };
}

async function updateStatus(id, status) {
  if (!status) {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: false, error: 'status is required' })
    };
  }

  const params = {
    TableName: TABLE_NAME,
    Key: { id },
    UpdateExpression: 'SET #s = :status',
    ExpressionAttributeNames: { '#s': 'status' },
    ExpressionAttributeValues: { ':status': status },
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
        body: JSON.stringify({ success: false, error: 'Notification not found' })
      };
    }
    throw error;
  }
}

async function deleteNotification(id) {
  const params = { TableName: TABLE_NAME, Key: { id }, ReturnValues: 'ALL_OLD' };
  const result = await dynamoDb.delete(params).promise();

  if (!result.Attributes) {
    return {
      statusCode: 404,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: false, error: 'Notification not found' })
    };
  }

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ success: true, message: 'Notification deleted' })
  };
}

async function getStats() {
  const params = { TableName: TABLE_NAME };
  const result = await dynamoDb.scan(params).promise();
  const notifications = result.Items;

  const byStatus = {};
  const byType = {};

  notifications.forEach(n => {
    byStatus[n.status] = (byStatus[n.status] || 0) + 1;
    byType[n.type] = (byType[n.type] || 0) + 1;
  });

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      success: true,
      data: { by_status: byStatus, by_type: byType, total: notifications.length }
    })
  };
}

async function sendPending() {
  const params = {
    TableName: TABLE_NAME,
    FilterExpression: '#s = :pending',
    ExpressionAttributeNames: { '#s': 'status' },
    ExpressionAttributeValues: { ':pending': 'pending' }
  };

  const result = await dynamoDb.scan(params).promise();
  const pending = result.Items;

  const updated = [];
  for (const notification of pending) {
    console.log(`[Lambda] Sending ${notification.type} to user ${notification.user_id}: ${notification.message}`);

    const updateParams = {
      TableName: TABLE_NAME,
      Key: { id: notification.id },
      UpdateExpression: 'SET #s = :sent',
      ExpressionAttributeNames: { '#s': 'status' },
      ExpressionAttributeValues: { ':sent': 'sent' },
      ReturnValues: 'ALL_NEW'
    };

    const updateResult = await dynamoDb.update(updateParams).promise();
    updated.push(updateResult.Attributes);
  }

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ success: true, data: updated, count: updated.length })
  };
}

exports.handler = async (event) => {
  console.log('Event:', JSON.stringify(event, null, 2));

  try {
    const httpMethod = event.httpMethod || event.requestContext?.http?.method || 'GET';
    const path = event.path || event.requestContext?.http?.path || '/';

    const handler = handlers[httpMethod];
    if (!handler) {
      return {
        statusCode: 405,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ success: false, error: 'Method not allowed' })
      };
    }

    return await handler({ ...event, path, body: event.body });
  } catch (error) {
    console.error('Error:', error);
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: false, error: error.message })
    };
  }
};
