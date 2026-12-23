const http = require('http');
const path = require('path');
const { ZistiBackendService, ApiError } = require('./services/zistiBackendService');

const PORT = process.env.PORT || 4000;

// In-memory active order state (preserved from existing implementation)
let activeOrder = {
  id: 'Z123456',
  status: 'OUT_FOR_DELIVERY',
  riderLocation: { latitude: 12.9145, longitude: 77.6480 },
  otp: '4821',
};

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1e6) {
        reject(new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Request payload too large'));
      }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (_err) {
        reject(new ApiError(400, 'INVALID_JSON', 'Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(payload));
}

function extractCustomerId(req, body = {}) {
  const headerId = req.headers['x-customer-id'];
  if (headerId && typeof headerId === 'string') return headerId.trim();
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    const token = auth.slice(7).trim();
    if (token.startsWith('zisti-')) return token.slice(6);
    if (token) return token;
  }
  return body.customerId || null;
}

function createServer({ service } = {}) {
  const backend =
    service ||
    new ZistiBackendService({
      storagePath: path.join(__dirname, '..', 'data', 'zisti-db.json'),
    });

  const server = http.createServer(async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-customer-id');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

    try {
      // --- Existing Order & Location Gateway Routes ---
      if (url.pathname === '/health' && req.method === 'GET') {
        return sendJson(res, 200, { status: 'ok', service: 'Zisti Realtime & Rewards Gateway' });
      }
      if (url.pathname === '/api/order' && req.method === 'GET') {
        return sendJson(res, 200, activeOrder);
      }
      if (url.pathname === '/api/order/status' && req.method === 'POST') {
        const body = await readJsonBody(req);
        activeOrder.status = body.status;
        return sendJson(res, 200, { success: true, activeOrder });
      }
      if (url.pathname === '/api/order/location' && req.method === 'POST') {
        const body = await readJsonBody(req);
        activeOrder.riderLocation = { latitude: body.latitude, longitude: body.longitude };
        return sendJson(res, 200, { success: true, riderLocation: activeOrder.riderLocation });
      }

      // --- Scratch & Win Rewards APIs ---
      if (url.pathname === '/api/rewards/status' && req.method === 'GET') {
        const customerId = extractCustomerId(req);
        return sendJson(res, 200, backend.getRewardsStatus(customerId));
      }

      if (url.pathname === '/api/rewards/qualify-order' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const customerId = extractCustomerId(req, body);
        const result = await backend.qualifyOrder({
          customerId,
          orderId: body.orderId,
          orderAmount: body.orderAmount,
          orderStatus: body.orderStatus,
        });
        return sendJson(res, 200, result);
      }

      if (url.pathname === '/api/rewards/scratch' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const customerId = extractCustomerId(req, body);
        const result = await backend.scratchCard({
          customerId,
          cardId: body.cardId,
        });
        return sendJson(res, 200, result);
      }

      if (url.pathname === '/api/rewards/redeem' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const customerId = extractCustomerId(req, body);
        const result = await backend.redeemRewardCode({
          customerId,
          code: body.code,
          orderReference: body.orderReference,
          orderAmount: body.orderAmount,
        });
        return sendJson(res, 200, result);
      }

      // --- Meal Pass Wallet APIs ---
      if (url.pathname === '/api/wallet' && req.method === 'GET') {
        const customerId = extractCustomerId(req);
        return sendJson(res, 200, backend.getWallet(customerId));
      }

      if (url.pathname === '/api/wallet/meal-pass/deposit' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const customerId = extractCustomerId(req, body);
        const result = await backend.processMealPassDeposit({
          customerId,
          amount: body.amount,
          paymentStatus: body.paymentStatus,
          paymentReference: body.paymentReference,
          idempotencyKey: body.idempotencyKey,
        });
        return sendJson(res, 200, result);
      }

      if (url.pathname === '/api/wallet/debit' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const customerId = extractCustomerId(req, body);
        const result = await backend.debitWallet({
          customerId,
          amount: body.amount,
          orderReference: body.orderReference,
          idempotencyKey: body.idempotencyKey,
          description: body.description,
        });
        return sendJson(res, 200, result);
      }

      // --- Food Packages APIs ---
      if (url.pathname === '/api/packages/catalog' && req.method === 'GET') {
        return sendJson(res, 200, backend.getPackageCatalog());
      }

      if (url.pathname === '/api/packages/orders' && req.method === 'GET') {
        const customerId = extractCustomerId(req);
        return sendJson(res, 200, backend.getCustomerPackageOrders(customerId));
      }

      if (url.pathname === '/api/packages/monthly-lunch/subscribe' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const customerId = extractCustomerId(req, body);
        const subscription = backend.subscribeMonthlyLunch({
          customerId,
          planId: body.planId,
          startDate: body.startDate,
          deliveryAddress: body.deliveryAddress,
          mealPreference: body.mealPreference,
        });
        return sendJson(res, 201, { success: true, subscription });
      }

      if (url.pathname === '/api/packages/mini-party/order' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const customerId = extractCustomerId(req, body);
        const order = backend.createMiniPartyOrder({
          customerId,
          packageId: body.packageId,
          guestCount: body.guestCount,
          eventDate: body.eventDate,
          deliveryTime: body.deliveryTime,
          deliveryAddress: body.deliveryAddress,
          specialInstructions: body.specialInstructions,
        });
        return sendJson(res, 201, { success: true, order });
      }

      if (url.pathname === '/api/packages/school-office/order' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const customerId = extractCustomerId(req, body);
        const order = backend.createSchoolOfficeOrder({
          customerId,
          planId: body.planId,
          frequency: body.frequency,
          recurringDays: body.recurringDays,
          organizationName: body.organizationName,
          deliveryLocation: body.deliveryLocation,
          boxCount: body.boxCount,
          deliveryDate: body.deliveryDate,
          deliveryTime: body.deliveryTime,
        });
        return sendJson(res, 201, { success: true, order });
      }

      if (url.pathname === '/api/packages/sunday/order' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const customerId = extractCustomerId(req, body);
        const order = backend.createSundayFamilyOrder({
          customerId,
          sundayDate: body.sundayDate,
          foodPreference: body.foodPreference,
          specialInstructions: body.specialInstructions,
          deliveryAddress: body.deliveryAddress,
        });
        return sendJson(res, 201, { success: true, order });
      }

      return sendJson(res, 404, { error: 'Not Found' });
    } catch (err) {
      if (err instanceof ApiError) {
        return sendJson(res, err.statusCode, { error: err.message, code: err.code });
      }
      return sendJson(res, 500, { error: 'Internal Server Error' });
    }
  });

  return { server, backend };
}

if (require.main === module) {
  const { server } = createServer();
  server.listen(PORT, () => {
    console.log(`🚀 Zisti Mock Backend running on http://localhost:${PORT}`);
  });
}

module.exports = { createServer };
