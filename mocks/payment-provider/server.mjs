// Minimal hosted-checkout payment provider for local development.
// API:      POST /v1/checkout/sessions  (Bearer API key)
// Checkout: GET  /checkout/:id         (hosted payment page)
// Webhooks: POST {WEBHOOK_URL} with header `Payments-Signature: t=<unix>,v1=<hex hmac-sha256>`
//           where the HMAC is computed over `${t}.${rawBody}` with WEBHOOK_SECRET.

import crypto from 'node:crypto';
import http from 'node:http';

const {
  PORT = 4002,
  PUBLIC_URL = 'http://localhost:4002',
  API_KEY = 'sk_test_ledgerline',
  WEBHOOK_URL = 'http://localhost:3000/api/v1/webhooks/payments',
  WEBHOOK_SECRET = 'whsec_ledgerline_local',
} = process.env;

const sessions = new Map();
const idempotentResponses = new Map();

const randomId = (prefix) => `${prefix}_${crypto.randomBytes(12).toString('hex')}`;

const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch],
  );

function send(res, status, body, headers = {}) {
  const isJson = typeof body !== 'string';
  res.writeHead(status, {
    'content-type': isJson ? 'application/json' : 'text/html; charset=utf-8',
    ...headers,
  });
  res.end(isJson ? JSON.stringify(body) : body);
}

async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

function formatAmount(amount, currency) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount / 100);
}

function sign(payload) {
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = crypto
    .createHmac('sha256', WEBHOOK_SECRET)
    .update(`${timestamp}.${payload}`)
    .digest('hex');
  return `t=${timestamp},v1=${signature}`;
}

async function deliverWebhook(type, data) {
  const payload = JSON.stringify({ id: randomId('evt'), type, created: Date.now(), data });
  try {
    const response = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'payments-signature': sign(payload) },
      body: payload,
    });
    console.log(`Webhook ${type} -> ${response.status}`);
  } catch (err) {
    console.error(`Webhook ${type} failed: ${err.message}`);
  }
}

async function createSession(req, res) {
  if (req.headers.authorization !== `Bearer ${API_KEY}`) {
    return send(res, 401, { error: { message: 'Invalid API key' } });
  }

  const idempotencyKey = req.headers['idempotency-key'];
  if (idempotencyKey && idempotentResponses.has(idempotencyKey)) {
    return send(res, 200, idempotentResponses.get(idempotencyKey));
  }

  const body = await readJson(req);
  if (
    !Number.isInteger(body.amount) ||
    body.amount <= 0 ||
    !/^[A-Z]{3}$/.test(body.currency ?? '')
  ) {
    return send(res, 400, { error: { message: 'amount and currency are required' } });
  }

  const id = randomId('cs');
  const session = {
    id,
    object: 'checkout.session',
    status: 'open',
    amount: body.amount,
    currency: body.currency,
    description: body.description ?? '',
    metadata: body.metadata ?? {},
    success_url: body.success_url,
    cancel_url: body.cancel_url,
    url: `${PUBLIC_URL}/checkout/${id}`,
  };
  sessions.set(id, session);
  if (idempotencyKey) idempotentResponses.set(idempotencyKey, session);
  send(res, 200, session);
}

function renderCheckout(session) {
  const disabled = session.status !== 'open' ? 'disabled' : '';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>MockPay Checkout</title>
<style>
  body { font-family: system-ui, sans-serif; background: #ecfdf5; display: grid; place-items: center; min-height: 100vh; margin: 0; }
  .card { background: #fff; padding: 32px; border-radius: 12px; box-shadow: 0 8px 30px #0001; width: 340px; }
  .amount { font-size: 2rem; font-weight: 700; margin: 8px 0 24px; }
  button { width: 100%; padding: 12px; border: 0; border-radius: 6px; font-weight: 600; cursor: pointer; margin-top: 8px; }
  .pay { background: #059669; color: #fff; }
  .cancel { background: #e5e7eb; }
</style></head>
<body><div class="card">
  <div>MockPay · test mode</div>
  <div>${escapeHtml(session.description)}</div>
  <div class="amount">${escapeHtml(formatAmount(session.amount, session.currency))}</div>
  <form method="post" action="/checkout/${session.id}/pay"><button class="pay" ${disabled}>Pay with test card 4242</button></form>
  <form method="post" action="/checkout/${session.id}/cancel"><button class="cancel" ${disabled}>Cancel</button></form>
</div></body></html>`;
}

async function completeSession(session, res) {
  if (session.status === 'open') {
    session.status = 'complete';
    session.payment_reference = randomId('pay');
    await deliverWebhook('checkout.session.completed', session);
  }
  send(res, 303, '', { location: session.success_url });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const checkout = url.pathname.match(/^\/checkout\/(cs_[a-f0-9]+)(?:\/(pay|cancel))?$/);

  try {
    if (req.method === 'GET' && url.pathname === '/healthz')
      return send(res, 200, { status: 'ok' });
    if (req.method === 'POST' && url.pathname === '/v1/checkout/sessions')
      return await createSession(req, res);

    if (checkout) {
      const session = sessions.get(checkout[1]);
      if (!session) return send(res, 404, { error: { message: 'No such session' } });

      if (req.method === 'GET' && !checkout[2]) return send(res, 200, renderCheckout(session));
      if (req.method === 'POST' && checkout[2] === 'pay')
        return await completeSession(session, res);
      if (req.method === 'POST' && checkout[2] === 'cancel') {
        return send(res, 303, '', { location: session.cancel_url });
      }
    }
    send(res, 404, { error: { message: 'Not found' } });
  } catch (err) {
    console.error(err);
    send(res, 500, { error: { message: 'Internal error' } });
  }
});

server.listen(PORT, () => console.log(`MockPay listening on :${PORT}`));
process.on('SIGTERM', () => server.close(() => process.exit(0)));
