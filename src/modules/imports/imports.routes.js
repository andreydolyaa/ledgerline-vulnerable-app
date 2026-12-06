import { Router } from 'express';
import { requireRole } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import { ROLES } from '../../models/user.model.js';
import { importClientsSchema } from './imports.schemas.js';
import * as importsService from './imports.service.js';

export const importsRouter = Router();

importsRouter.post(
  '/clients',
  requireRole(ROLES.OWNER, ROLES.ADMIN),
  validate(importClientsSchema),
  async (req, res) => {
    const result = await importsService.importClients(req.user.tenantId, req.validated.body);
    res.status(result.dryRun ? 200 : 201).json(result);
  },
);
