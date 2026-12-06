import express, { Router } from 'express';
import { config } from '../../config/index.js';
import { BadRequestError, UnauthorizedError } from '../../lib/errors.js';
import { handleEvent } from './payments.service.js';
import { SIGNATURE_HEADER, verifySignature } from './webhook-signature.js';

export const webhooksRouter = Router();

// Signatures are computed over the exact bytes sent, so this route needs the raw body.
webhooksRouter.post(
  '/payments',
  express.raw({ type: 'application/json', limit: '100kb' }),
  async (req, res) => {
    if (!Buffer.isBuffer(req.body)) {
      throw new BadRequestError('Expected an application/json body');
    }

    const payload = req.body.toString('utf8');
    const valid = verifySignature({
      payload,
      header: req.get(SIGNATURE_HEADER),
      secret: config.payments.webhookSecret,
    });
    if (!valid) {
      throw new UnauthorizedError('Invalid webhook signature');
    }

    let event;
    try {
      event = JSON.parse(payload);
    } catch {
      throw new BadRequestError('Malformed JSON payload');
    }

    await handleEvent(event);
    res.json({ received: true });
  },
);
