import { config } from '../../config/index.js';
import { randomToken } from '../../lib/crypto.js';
import { BadRequestError, ConflictError, NotFoundError } from '../../lib/errors.js';
import { sendMail } from '../../lib/mailer.js';
import { escapeRegex } from '../../lib/strings.js';
import { Attachment } from '../../models/attachment.model.js';
import { Invoice } from '../../models/invoice.model.js';
import { Tenant } from '../../models/tenant.model.js';
import { nextInvoiceNumber } from '../tenant/tenant.service.js';

const CLIENT_FIELDS = 'name email phone address';

export function shareUrl(invoice) {
  return `${config.app.url}/i/${invoice.shareToken}`;
}

export async function findInvoice(tenantId, invoiceId) {
  const invoice = await Invoice.findOne({ _id: invoiceId, tenantId });
  if (!invoice) throw new NotFoundError('Invoice');
  return invoice;
}

export async function listInvoices(tenantId, { filter, search, sort, page, limit }) {
  const query = { tenantId, ...filter };
  if (search) {
    query.number = { $regex: escapeRegex(search), $options: 'i' };
  }

  const [data, total] = await Promise.all([
    Invoice.find(query)
      .populate('client', 'name')
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit),
    Invoice.countDocuments(query),
  ]);
  return { data, page, limit, total };
}

export async function getInvoice(tenantId, invoiceId) {
  const invoice = await Invoice.findOne({ _id: invoiceId, tenantId })
    .populate('client', CLIENT_FIELDS)
    .populate('project', 'name');
  if (!invoice) throw new NotFoundError('Invoice');
  return invoice;
}

export async function createInvoice(actor, input) {
  const tenant = await Tenant.findById(actor.tenantId).select('defaultCurrency');
  const invoice = await Invoice.create({
    currency: tenant.defaultCurrency,
    ...input,
    tenantId: actor.tenantId,
    number: await nextInvoiceNumber(actor.tenantId),
    createdBy: actor.id,
  });
  return getInvoice(actor.tenantId, invoice.id);
}

export async function updateInvoice(actor, invoiceId, changes) {
  const invoice = await findInvoice(actor.tenantId, invoiceId);
  if (invoice.status !== 'draft') {
    throw new ConflictError('Only draft invoices can be edited');
  }

  invoice.set(changes);
  await invoice.save();
  return getInvoice(actor.tenantId, invoice.id);
}

export async function deleteInvoice(tenantId, invoiceId) {
  const invoice = await findInvoice(tenantId, invoiceId);
  if (invoice.status !== 'draft') {
    throw new ConflictError('Only draft invoices can be deleted. Void it instead.');
  }
  if (await Attachment.exists({ invoiceId: invoice._id })) {
    throw new ConflictError('Remove the attachments before deleting this invoice');
  }
  await invoice.deleteOne();
}

export async function sendInvoice(actor, invoiceId) {
  const invoice = await getInvoice(actor.tenantId, invoiceId);
  if (!['draft', 'sent'].includes(invoice.status)) {
    throw new ConflictError(`A ${invoice.status} invoice cannot be sent`);
  }
  if (!invoice.client?.email) {
    throw new BadRequestError('Add an email address to the client before sending');
  }

  invoice.shareToken ??= randomToken(24);
  invoice.status = 'sent';
  invoice.sentAt = new Date();
  await invoice.save();

  const tenant = await Tenant.findById(actor.tenantId);
  await sendMail({
    to: invoice.client.email,
    subject: `Invoice ${invoice.number} from ${tenant.name}`,
    template: 'invoice',
    context: {
      tenant: tenant.toJSON(),
      invoice: invoice.toJSON(),
      shareUrl: shareUrl(invoice),
    },
  });
  return { ...invoice.toJSON(), shareUrl: shareUrl(invoice) };
}

export async function voidInvoice(tenantId, invoiceId) {
  const invoice = await findInvoice(tenantId, invoiceId);
  if (!['draft', 'sent'].includes(invoice.status)) {
    throw new ConflictError(`A ${invoice.status} invoice cannot be voided`);
  }

  invoice.status = 'void';
  invoice.voidedAt = new Date();
  await invoice.save();
  return invoice;
}
