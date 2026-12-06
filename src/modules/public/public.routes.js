import { Router } from 'express';
import { render } from '../../lib/templates.js';
import { createCheckout } from '../payments/payments.service.js';
import * as publicService from './public.service.js';

/** JSON API for shared invoices, mounted under /api/v1/public. */
export const publicApiRouter = Router();

publicApiRouter.get('/invoices/:token', async (req, res) => {
  res.json(await publicService.getInvoiceView(req.params.token));
});

/** Server-rendered pages that invoice links in emails point to. */
export const publicPagesRouter = Router();

publicPagesRouter.get('/i/:token', async (req, res) => {
  const view = await publicService.getInvoiceView(req.params.token);
  res.type('html').send(
    render('invoice-page', {
      ...view,
      payable: view.invoice.status === 'sent',
      payment: req.query.payment,
      token: req.params.token,
    }),
  );
});

publicPagesRouter.get('/i/:token/pay', async (req, res) => {
  const invoice = await publicService.findSharedInvoice(req.params.token);
  if (invoice.status !== 'sent') {
    return res.redirect(303, `/i/${encodeURIComponent(req.params.token)}`);
  }

  const session = await createCheckout(invoice);
  res.redirect(303, session.url);
});
