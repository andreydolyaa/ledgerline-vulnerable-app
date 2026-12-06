import { NotFoundError } from '../../lib/errors.js';
import { Invoice } from '../../models/invoice.model.js';
import { Tenant } from '../../models/tenant.model.js';

const SHARED_STATUSES = ['sent', 'paid', 'void'];

export async function findSharedInvoice(shareToken) {
  const invoice = await Invoice.findOne({ shareToken, status: { $in: SHARED_STATUSES } }).populate(
    'client',
    'name email address',
  );
  if (!invoice) throw new NotFoundError('Invoice');
  return invoice;
}

export async function getInvoiceView(shareToken) {
  const invoice = await findSharedInvoice(shareToken);
  const tenant = await Tenant.findById(invoice.tenantId).select('name address');
  return { invoice: invoice.toJSON(), tenant: tenant.toJSON() };
}
