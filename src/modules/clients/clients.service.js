import { ConflictError, NotFoundError } from '../../lib/errors.js';
import { Client } from '../../models/client.model.js';
import { Invoice } from '../../models/invoice.model.js';
import { Project } from '../../models/project.model.js';

export async function listClients(tenantId, { search, page, limit }) {
  const filter = { tenantId };
  if (search) {
    filter.name = { $regex: search, $options: 'i' };
  }

  const [data, total] = await Promise.all([
    Client.find(filter)
      .sort({ name: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Client.countDocuments(filter),
  ]);
  return { data, page, limit, total };
}

export async function getClient(tenantId, clientId) {
  const client = await Client.findOne({ _id: clientId, tenantId });
  if (!client) throw new NotFoundError('Client');
  return client;
}

export function createClient(tenantId, input) {
  return Client.create({ ...input, tenantId });
}

export async function updateClient(tenantId, clientId, changes) {
  const client = await getClient(tenantId, clientId);
  client.set(changes);
  await client.save();
  return client;
}

export async function deleteClient(tenantId, clientId) {
  const client = await getClient(tenantId, clientId);
  const [hasInvoices, hasProjects] = await Promise.all([
    Invoice.exists({ tenantId, clientId }),
    Project.exists({ tenantId, clientId }),
  ]);
  if (hasInvoices || hasProjects) {
    throw new ConflictError('This client still has projects or invoices');
  }
  await client.deleteOne();
}
