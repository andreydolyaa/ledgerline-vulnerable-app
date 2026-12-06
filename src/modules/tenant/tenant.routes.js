import { Router } from 'express';
import { requireRole } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import { ROLES } from '../../models/user.model.js';
import * as exportService from './export.service.js';
import { updateTenantSchema } from './tenant.schemas.js';
import * as tenantService from './tenant.service.js';

export const tenantRouter = Router();

tenantRouter.get('/', async (req, res) => {
  res.json(await tenantService.getTenant(req.user.tenantId));
});

tenantRouter.patch(
  '/',
  requireRole(ROLES.OWNER, ROLES.ADMIN),
  validate(updateTenantSchema),
  async (req, res) => {
    res.json(await tenantService.updateTenant(req.user.tenantId, req.validated.body));
  },
);

tenantRouter.post('/exports', requireRole(ROLES.OWNER), async (req, res) => {
  res.status(201).json(await exportService.createExport(req.user.tenantId));
});
