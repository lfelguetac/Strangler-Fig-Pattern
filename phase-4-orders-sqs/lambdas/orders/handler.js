const AWS = require('aws-sdk');
const { v4: uuidv4 } = require('uuid');

const dynamoDb = new AWS.DynamoDB.DocumentClient();
const sqs = new AWS.SQS();

const ORDERS_TABLE = process.env.ORDERS_TABLE || 'orders';
const ORDER_EVENTS_QUEUE = process.env.ORDER_EVENTS_QUEUE_URL;
const ORDER_RESULTS_QUEUE = process.env.ORDER_RESULTS_QUEUE_URL;

const handlers = {
  GET: async (event) => {
    const path = event.path || event.requestContext?.http?.path || '/';
    const params = event.queryStringParameters || {};

    if (path === '/orders/stats') {
      return getStats();
    }

    if (path.match(/^\/orders\/[^/]+$/)) {
      const id = path.split('/').pop();
      return getById(id);
    }

    return getAll(params);
  },

  POST: async (event) => {
    const body = JSON.parse(event.body || '{}');
    return create(body);
  },

  PATCH: async (event) => {
    const path = event.path || '';
    const id = path.split('/').pop();
    const body = JSON.parse(event.body || '{}');
    return updateStatus(id, body.status);
  },

  DELETE: async (event) => {
    const path = event.path || '';
    const id = path.split('/').pop();
    return deleteOrder(id);
  }
};

async function getAll(filters = {}) {
  const params = { TableName: ORDERS_TABLE };
  const result = await dynamoDb.scan(params).promise();
  let orders = result.Items;

  if (filters.user_id) {
    orders = orders.filter(o => o.user_id === filters.user_id);
  }
  if (filters.status) {
    orders = orders.filter(o => o.status === filters.status);
  }

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      success: true,
      data: orders.sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    })
  };
}

async function getById(id) {
  const params = { TableName: ORDERS_TABLE, Key: { id } };
  const result = await dynamoDb.get(params).promise();

  if (!result.Item) {
    return {
      statusCode: 404,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: false, error: 'Order not found' })
    };
  }

  // Fetch order items from DynamoDB
  const itemsParams = {
    TableName: ORDERS_TABLE,
    IndexName: 'OrderIdIndex',
    KeyConditionExpression: 'order_id = :orderId',
    ExpressionAttributeValues: { ':orderId': id }
  };

  try {
    const itemsResult = await dynamoDb.query(itemsParams).promise();
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: true, data: { ...result.Item, items: itemsResult.Items } })
    };
  } catch (e) {
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: true, data: { ...result.Item, items: [] } })
    };
  }
}

async function create(data) {
  if (!data.user_id || !data.items || data.items.length === 0) {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: false, error: 'user_id and items are required' })
    };
  }

  const orderId = uuidv4();
  const order = {
    id: orderId,
    user_id: data.user_id,
    status: 'pending',
    total: 0,
    items: data.items,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  // Save order to DynamoDB
  const params = { TableName: ORDERS_TABLE, Item: order };
  await dynamoDb.put(params).promise();

  // Send event to SQS for async processing by monolith
  // This handles: stock validation, user validation, notification creation
  const eventMessage = {
    eventId: uuidv4(),
    eventType: 'ORDER_CREATED',
    orderId,
    userId: data.user_id,
    items: data.items,
    timestamp: new Date().toISOString()
  };

  await sendToSQS(eventMessage);

  return {
    statusCode: 202,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      success: true,
      data: { id: orderId, status: 'pending', message: 'Order created, processing asynchronously' }
    })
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

  const getParams = { TableName: ORDERS_TABLE, Key: { id } };
  const getResult = await dynamoDb.get(getParams).promise();

  if (!getResult.Item) {
    return {
      statusCode: 404,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: false, error: 'Order not found' })
    };
  }

  const order = getResult.Item;

  const validTransitions = {
    pending: ['confirmed', 'cancelled'],
    confirmed: ['shipped', 'cancelled'],
    shipped: ['delivered'],
    delivered: [],
    cancelled: []
  };

  if (!validTransitions[order.status].includes(status)) {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: false, error: `Invalid transition from ${order.status} to ${status}` })
    };
  }

  // Update order in DynamoDB
  const updateParams = {
    TableName: ORDERS_TABLE,
    Key: { id },
    UpdateExpression: 'SET #s = :status, #u = :updatedAt',
    ExpressionAttributeNames: { '#s': 'status', '#u': 'updated_at' },
    ExpressionAttributeValues: { ':status': status, ':updatedAt': new Date().toISOString() },
    ReturnValues: 'ALL_NEW'
  };

  const result = await dynamoDb.update(updateParams).promise();

  // Send status change event to SQS
  await sendToSQS({
    eventId: uuidv4(),
    eventType: 'ORDER_STATUS_CHANGED',
    orderId: id,
    previousStatus: order.status,
    newStatus: status,
    timestamp: new Date().toISOString()
  });

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ success: true, data: result.Attributes })
  };
}

async function deleteOrder(id) {
  const params = { TableName: ORDERS_TABLE, Key: { id }, ReturnValues: 'ALL_OLD' };
  const result = await dynamoDb.delete(params).promise();

  if (!result.Attributes) {
    return {
      statusCode: 404,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: false, error: 'Order not found' })
    };
  }

  // Send delete event to SQS for stock restoration
  await sendToSQS({
    eventId: uuidv4(),
    eventType: 'ORDER_DELETED',
    orderId: id,
    items: result.Attributes.items || [],
    timestamp: new Date().toISOString()
  });

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ success: true, message: 'Order deleted' })
  };
}

async function getStats() {
  const params = { TableName: ORDERS_TABLE };
  const result = await dynamoDb.scan(params).promise();
  const orders = result.Items;

  const byStatus = {};
  let totalRevenue = 0;
  let activeCount = 0;

  orders.forEach(o => {
    byStatus[o.status] = (byStatus[o.status] || 0) + 1;
    if (o.status !== 'cancelled') {
      totalRevenue += o.total || 0;
      activeCount++;
    }
  });

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      success: true,
      data: {
        total: orders.length,
        by_status: Object.entries(byStatus).map(([status, count]) => ({ status, count })),
        total_revenue: totalRevenue,
        avg_order_value: activeCount ? totalRevenue / activeCount : 0
      }
    })
  };
}

async function sendToSQS(message) {
  if (!ORDER_EVENTS_QUEUE) {
    console.log('SQS queue not configured, skipping event:', JSON.stringify(message));
    return;
  }

  const params = {
    QueueUrl: ORDER_EVENTS_QUEUE,
    MessageBody: JSON.stringify(message),
    MessageGroupId: 'order-events',
    MessageDeduplicationId: `${message.eventId}-${Date.now()}`
  };

  await sqs.sendMessage(params).promise();
  console.log(`Event sent to SQS: ${message.eventType} for order ${message.orderId}`);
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
