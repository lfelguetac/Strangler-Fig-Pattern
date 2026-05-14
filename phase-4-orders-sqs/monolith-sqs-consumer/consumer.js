const AWS = require('aws-sdk');

const sqs = new AWS.SQS({ region: process.env.AWS_REGION || 'us-east-1' });
const QUEUE_URL = process.env.ORDER_EVENTS_QUEUE_URL;
const POLL_INTERVAL = parseInt(process.env.POLL_INTERVAL || '5000');

// Simulated monolith services (in production, these would be the actual monolith services)
const monolithServices = {
  validateUser(userId) {
    console.log(`[Monolith] Validating user ${userId}`);
    return { valid: true, userId };
  },

  validateStock(items) {
    console.log(`[Monolith] Validating stock for ${items.length} items`);
    return { valid: true, items };
  },

  updateStock(items, restore = false) {
    const action = restore ? 'restoring' : 'decreasing';
    console.log(`[Monolith] ${action} stock for ${items.length} items`);
    return { success: true };
  },

  createNotification(userId, type, message) {
    console.log(`[Monolith] Creating notification for user ${userId}: ${type}`);
    return { success: true, type, message };
  },

  calculateTotal(items) {
    // In production, this would query the product catalog
    const total = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    return total;
  }
};

async function processOrderCreated(event) {
  console.log(`[Consumer] Processing ORDER_CREATED: ${event.orderId}`);

  // Validate user
  const userValidation = monolithServices.validateUser(event.userId);
  if (!userValidation.valid) {
    console.error(`[Consumer] Invalid user ${event.userId} for order ${event.orderId}`);
    return;
  }

  // Validate and update stock
  const stockValidation = monolithServices.validateStock(event.items);
  if (!stockValidation.valid) {
    console.error(`[Consumer] Insufficient stock for order ${event.orderId}`);
    return;
  }

  monolithServices.updateStock(event.items, false);

  // Calculate total
  const total = monolithServices.calculateTotal(event.items);
  console.log(`[Consumer] Order ${event.orderId} total: $${total.toFixed(2)}`);

  // Create notification
  monolithServices.createNotification(
    event.userId,
    'order_confirmed',
    `Your order #${event.orderId} has been confirmed with total $${total.toFixed(2)}`
  );

  console.log(`[Consumer] ORDER_CREATED processed successfully: ${event.orderId}`);
}

async function processOrderStatusChanged(event) {
  console.log(`[Consumer] Processing ORDER_STATUS_CHANGED: ${event.orderId} ${event.previousStatus} → ${event.newStatus}`);

  // Create notification for status change
  monolithServices.createNotification(
    event.userId || 'unknown',
    `order_${event.newStatus}`,
    `Your order #${event.orderId} is now ${event.newStatus}`
  );

  // If cancelled, restore stock
  if (event.newStatus === 'cancelled' && event.items) {
    monolithServices.updateStock(event.items, true);
    console.log(`[Consumer] Stock restored for cancelled order ${event.orderId}`);
  }

  console.log(`[Consumer] ORDER_STATUS_CHANGED processed: ${event.orderId}`);
}

async function processOrderDeleted(event) {
  console.log(`[Consumer] Processing ORDER_DELETED: ${event.orderId}`);

  // Restore stock
  if (event.items) {
    monolithServices.updateStock(event.items, true);
    console.log(`[Consumer] Stock restored for deleted order ${event.orderId}`);
  }

  console.log(`[Consumer] ORDER_DELETED processed: ${event.orderId}`);
}

const eventHandlers = {
  ORDER_CREATED: processOrderCreated,
  ORDER_STATUS_CHANGED: processOrderStatusChanged,
  ORDER_DELETED: processOrderDeleted
};

async function processMessage(message) {
  try {
    const event = JSON.parse(message.Body);
    console.log(`[Consumer] Received event: ${event.eventType} (${event.eventId})`);

    const handler = eventHandlers[event.eventType];
    if (!handler) {
      console.warn(`[Consumer] Unknown event type: ${event.eventType}`);
      return;
    }

    await handler(event);
  } catch (error) {
    console.error(`[Consumer] Error processing message: ${error.message}`);
    throw error;
  }
}

async function pollQueue() {
  if (!QUEUE_URL) {
    console.error('[Consumer] ORDER_EVENTS_QUEUE_URL not set');
    return;
  }

  try {
    const result = await sqs.receiveMessage({
      QueueUrl: QUEUE_URL,
      MaxNumberOfMessages: 10,
      WaitTimeSeconds: 5,
      VisibilityTimeout: 30
    }).promise();

    if (!result.Messages || result.Messages.length === 0) {
      return;
    }

    console.log(`[Consumer] Processing ${result.Messages.length} messages`);

    for (const message of result.Messages) {
      await processMessage(message);

      // Delete message from queue after successful processing
      await sqs.deleteMessage({
        QueueUrl: QUEUE_URL,
        ReceiptHandle: message.ReceiptHandle
      }).promise();
    }
  } catch (error) {
    console.error(`[Consumer] Error polling queue: ${error.message}`);
  }
}

// Start polling
console.log(`[Consumer] Starting SQS consumer for queue: ${QUEUE_URL}`);
console.log(`[Consumer] Poll interval: ${POLL_INTERVAL}ms`);

setInterval(pollQueue, POLL_INTERVAL);
pollQueue(); // Initial poll
