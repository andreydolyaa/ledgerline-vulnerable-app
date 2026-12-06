import { Router } from 'express';
import { requireRole } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import { ROLES } from '../../models/user.model.js';
import { revenueReportSchema } from './reports.schemas.js';
import * as reportsService from './reports.service.js';

export const reportsRouter = Router();

reportsRouter.get(
  '/revenue',
  requireRole(ROLES.OWNER, ROLES.ADMIN),
  validate(revenueReportSchema),
  async (req, res) => {
    res.json(await reportsService.revenueReport(req.user.tenantId, req.validated.query));
  },
);
