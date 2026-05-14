const http = require('http');
const https = require('https');

const API_GATEWAY_URL = process.env.API_GATEWAY_URL || 'http://localhost:3000';

function postToNotifications(data) {
  return new Promise((resolve, reject) => {
    const url = new URL(`${API_GATEWAY_URL}/notifications`);
    const client = url.protocol === 'https:' ? https : http;

    const body = JSON.stringify(data);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body)
      }
    };

    const req = client.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          resolve({ success: false, error: 'Failed to parse notification response' });
        }
      });
    });

    req.on('error', (err) => {
      console.warn(`[NotificationBridge] Failed to send notification: ${err.message}`);
      resolve({ success: false, error: err.message });
    });

    req.setTimeout(5000, () => {
      req.destroy();
      resolve({ success: false, error: 'Notification timeout' });
    });

    req.write(body);
    req.end();
  });
}

module.exports = { postToNotifications };
