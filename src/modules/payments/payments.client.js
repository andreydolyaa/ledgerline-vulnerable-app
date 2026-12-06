import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { config } from '../../config/index.js';

const MAX_ATTEMPTS = 3;
const TIMEOUT_MS = 5000;

function backoffDelay(attempt) {
  const jitter = Math.floor(Math.random() * 100);
  return 2 ** attempt * 100 + jitter;
}

async function post(path, body) {
  const idempotencyKey = randomUUID();

  for (let attempt = 1; ; attempt += 1) {
    const response = await fetch(new URL(path, config.payments.apiUrl), {
      method: 'POST',
      headers: {
        authorization: `Bearer ${config.payments.apiKey}`,
        'content-type': 'application/json',
        'idempotency-key': idempotencyKey,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (response.ok) return response.json();
    if (response.status < 500 || attempt === MAX_ATTEMPTS) {
      throw new Error(`Payment provider responded with HTTP ${response.status}`);
    }
    await sleep(backoffDelay(attempt));
  }
}

export function createCheckoutSession({ invoice, successUrl, cancelUrl }) {
  return post('/v1/checkout/sessions', {
    amount: invoice.totalCents,
    currency: invoice.currency,
    description: `Invoice ${invoice.number}`,
    metadata: { invoiceId: invoice.id },
    success_url: successUrl,
    cancel_url: cancelUrl,
  });
}
