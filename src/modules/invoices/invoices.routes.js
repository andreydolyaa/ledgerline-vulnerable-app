import { Router } from 'express';
import multer from 'multer';
import { config } from '../../config/index.js';
import { idParamsSchema } from '../../lib/validation.js';
import { requireRole } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import { ROLES } from '../../models/user.model.js';
import * as attachmentsService from './attachments.service.js';
import {
  attachmentParamsSchema,
  createInvoiceSchema,
  listInvoicesSchema,
  updateInvoiceSchema,
} from './invoices.schemas.js';
import * as invoicesService from './invoices.service.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.uploads.maxBytes, files: 1 },
});

export const invoicesRouter = Router();

invoicesRouter.get('/', validate(listInvoicesSchema), async (req, res) => {
  res.json(await invoicesService.listInvoices(req.user.tenantId, req.validated.query));
});

invoicesRouter.post('/', validate(createInvoiceSchema), async (req, res) => {
  res.status(201).json(await invoicesService.createInvoice(req.user, req.validated.body));
});

invoicesRouter.get('/:id', validate(idParamsSchema), async (req, res) => {
  res.json(await invoicesService.getInvoice(req.user.tenantId, req.validated.params.id));
});

invoicesRouter.patch('/:id', validate(updateInvoiceSchema), async (req, res) => {
  res.json(await invoicesService.updateInvoice(req.user, req.validated.params.id, req.body));
});

invoicesRouter.delete(
  '/:id',
  requireRole(ROLES.OWNER, ROLES.ADMIN),
  validate(idParamsSchema),
  async (req, res) => {
    await invoicesService.deleteInvoice(req.user.tenantId, req.validated.params.id);
    res.status(204).end();
  },
);

invoicesRouter.post('/:id/send', validate(idParamsSchema), async (req, res) => {
  res.json(await invoicesService.sendInvoice(req.user, req.validated.params.id));
});

invoicesRouter.post(
  '/:id/void',
  requireRole(ROLES.OWNER, ROLES.ADMIN),
  validate(idParamsSchema),
  async (req, res) => {
    res.json(await invoicesService.voidInvoice(req.user.tenantId, req.validated.params.id));
  },
);

invoicesRouter.get('/:id/attachments', validate(idParamsSchema), async (req, res) => {
  const data = await attachmentsService.listAttachments(req.user.tenantId, req.validated.params.id);
  res.json({ data });
});

invoicesRouter.post(
  '/:id/attachments',
  validate(idParamsSchema),
  upload.single('file'),
  async (req, res) => {
    const attachment = await attachmentsService.uploadAttachment(
      req.user,
      req.validated.params.id,
      req.file,
    );
    res.status(201).json(attachment);
  },
);

invoicesRouter.get(
  '/:id/attachments/:attachmentId',
  validate(attachmentParamsSchema),
  async (req, res) => {
    const { id, attachmentId } = req.validated.params;
    res.json(
      await attachmentsService.createAttachmentDownload(req.user.tenantId, id, attachmentId),
    );
  },
);

invoicesRouter.delete(
  '/:id/attachments/:attachmentId',
  validate(attachmentParamsSchema),
  async (req, res) => {
    const { id, attachmentId } = req.validated.params;
    await attachmentsService.deleteAttachment(req.user.tenantId, id, attachmentId);
    res.status(204).end();
  },
);
