import { Router } from 'express';
import { requirePlatformAdmin } from '../../middleware/authorize.js';
import { Tenant } from '../../models/tenant.model.js';
import { User } from '../../models/user.model.js';

export const adminRouter = Router();

adminRouter.use(requirePlatformAdmin);

adminRouter.get('/tenants', async (_req, res) => {
  const [tenants, memberCounts] = await Promise.all([
    Tenant.find().sort({ createdAt: -1 }),
    User.aggregate([{ $group: { _id: '$tenantId', members: { $sum: 1 } } }]),
  ]);
  const countByTenant = new Map(memberCounts.map(({ _id, members }) => [_id.toString(), members]));

  res.json({
    data: tenants.map((tenant) => ({
      ...tenant.toJSON(),
      members: countByTenant.get(tenant.id) ?? 0,
    })),
  });
});
