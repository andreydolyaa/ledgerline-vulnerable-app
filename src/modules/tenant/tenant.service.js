import { NotFoundError } from '../../lib/errors.js';
import { Tenant } from '../../models/tenant.model.js';

export async function getTenant(tenantId) {
  const tenant = await Tenant.findById(tenantId);
  if (!tenant) throw new NotFoundError('Organization');
  return tenant;
}

export async function updateTenant(tenantId, changes) {
  const tenant = await getTenant(tenantId);
  tenant.set(changes);
  await tenant.save();
  return tenant;
}

export async function nextInvoiceNumber(tenantId) {
  const tenant = await Tenant.findByIdAndUpdate(
    tenantId,
    { $inc: { invoiceSequence: 1 } },
    { returnDocument: 'after', projection: { invoicePrefix: 1, invoiceSequence: 1 } },
  );
  return `${tenant.invoicePrefix}-${String(tenant.invoiceSequence).padStart(5, '0')}`;
}
