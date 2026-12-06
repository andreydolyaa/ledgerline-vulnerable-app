import { randomUUID } from 'node:crypto';
import { BadRequestError, NotFoundError } from '../../lib/errors.js';
import * as storage from '../../lib/storage.js';
import { Attachment } from '../../models/attachment.model.js';
import { findInvoice } from './invoices.service.js';

export const ALLOWED_CONTENT_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/svg+xml',
  'text/csv',
  'text/plain',
]);

export async function listAttachments(tenantId, invoiceId) {
  const invoice = await findInvoice(tenantId, invoiceId);
  return Attachment.find({ invoiceId: invoice._id }).sort({ createdAt: -1 });
}

export async function uploadAttachment(actor, invoiceId, file) {
  if (!file) {
    throw new BadRequestError('Attach a file in the "file" field');
  }
  if (!ALLOWED_CONTENT_TYPES.has(file.mimetype)) {
    throw new BadRequestError('Unsupported file type');
  }

  const invoice = await findInvoice(actor.tenantId, invoiceId);
  const key = `${actor.tenantId}/${invoice.id}/${randomUUID()}-${file.originalname}`;
  await storage.putObject({ key, body: file.buffer, contentType: file.mimetype });

  return Attachment.create({
    tenantId: actor.tenantId,
    invoiceId: invoice._id,
    key,
    filename: file.originalname,
    contentType: file.mimetype,
    size: file.size,
    uploadedBy: actor.id,
  });
}

export async function createAttachmentDownload(tenantId, invoiceId, attachmentId) {
  await findInvoice(tenantId, invoiceId);
  const attachment = await Attachment.findById(attachmentId);
  if (!attachment) throw new NotFoundError('Attachment');

  return { filename: attachment.filename, ...(await storage.createDownloadUrl(attachment.key)) };
}

export async function deleteAttachment(tenantId, invoiceId, attachmentId) {
  const invoice = await findInvoice(tenantId, invoiceId);
  const attachment = await Attachment.findOneAndDelete({
    _id: attachmentId,
    invoiceId: invoice._id,
  });
  if (!attachment) throw new NotFoundError('Attachment');
  await storage.deleteObject(attachment.key);
}
