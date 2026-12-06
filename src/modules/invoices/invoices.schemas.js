import { z } from 'zod';
import { currency, objectId, pagination } from '../../lib/validation.js';
import { INVOICE_STATUSES } from '../../models/invoice.model.js';

const lineItem = z.object({
  description: z.string().trim().min(1).max(500),
  quantity: z.number().positive().max(1_000_000),
  unitPriceCents: z.number().int().min(0).max(100_000_000),
});

const invoiceFields = z.object({
  clientId: objectId,
  projectId: objectId.optional(),
  currency: currency.optional(),
  issueDate: z.coerce.date().optional(),
  dueDate: z.coerce.date().optional(),
  lineItems: z.array(lineItem).min(1).max(100),
  notes: z.string().trim().max(2000).optional(),
  internalNotes: z.string().trim().max(2000).optional(),
});

const SORT_FIELDS = ['number', 'dueDate', 'totalCents', 'createdAt'];

export const listInvoicesSchema = z.object({
  query: z.object({
    filter: z
      .object({
        status: z.enum(INVOICE_STATUSES).optional(),
        clientId: objectId.optional(),
        projectId: objectId.optional(),
      })
      .default({}),
    search: z.string().trim().max(50).optional(),
    sort: z.enum(SORT_FIELDS.flatMap((field) => [field, `-${field}`])).default('-createdAt'),
    ...pagination,
  }),
});

export const createInvoiceSchema = z.object({ body: invoiceFields });

export const updateInvoiceSchema = z.object({
  params: z.object({ id: objectId }),
  body: invoiceFields.partial(),
});

export const attachmentParamsSchema = z.object({
  params: z.object({ id: objectId, attachmentId: objectId }),
});
