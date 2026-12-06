import { config } from '../../config/index.js';
import { logger } from '../../lib/logger.js';
import { Invoice } from '../../models/invoice.model.js';
import { WebhookEvent } from '../../models/webhook-event.model.js';
import { createCheckoutSession } from './payments.client.js';

const DUPLICATE_KEY = 11000;

export async function createCheckout(invoice) {
  const invoiceUrl = `${config.app.url}/i/${invoice.shareToken}`;
  return createCheckoutSession({
    invoice,
    successUrl: `${invoiceUrl}?payment=success`,
    cancelUrl: `${invoiceUrl}?payment=cancelled`,
  });
}

async function recordEvent(event) {
  try {
    await WebhookEvent.create({ eventId: event.id, type: event.type });
    return true;
  } catch (err) {
    if (err.code === DUPLICATE_KEY) return false;
    throw err;
  }
}

async function markInvoicePaid(session) {
  const invoice = await Invoice.findById(session.metadata?.invoiceId);
  if (!invoice || invoice.status !== 'sent') {
    logger.warn({ sessionId: session.id }, 'Checkout completed for an invoice that is not payable');
    return;
  }

  invoice.status = 'paid';
  invoice.paidAt = new Date();
  invoice.amountPaidCents = session.amount;
  invoice.payment = { sessionId: session.id, reference: session.payment_reference };
  await invoice.save();
  logger.info({ invoiceId: invoice.id }, 'Invoice paid');
}

export async function handleEvent(event) {
  if (!(await recordEvent(event))) {
    logger.info({ eventId: event.id }, 'Duplicate webhook event ignored');
    return;
  }

  switch (event.type) {
    case 'checkout.session.completed':
      await markInvoicePaid(event.data);
      break;
    default:
      logger.debug({ type: event.type }, 'Unhandled webhook event type');
  }
}
