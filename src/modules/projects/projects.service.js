import { ConflictError, NotFoundError } from '../../lib/errors.js';
import { Invoice } from '../../models/invoice.model.js';
import { Project } from '../../models/project.model.js';
import { getClient } from '../clients/clients.service.js';

export async function listProjects(tenantId, { clientId, status, page, limit }) {
  const filter = { tenantId };
  if (clientId) filter.clientId = clientId;
  if (status) filter.status = status;

  const [data, total] = await Promise.all([
    Project.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Project.countDocuments(filter),
  ]);
  return { data, page, limit, total };
}

export async function getProject(tenantId, projectId) {
  const project = await Project.findOne({ _id: projectId, tenantId });
  if (!project) throw new NotFoundError('Project');
  return project;
}

export async function createProject(tenantId, input) {
  await getClient(tenantId, input.clientId);
  return Project.create({ ...input, tenantId });
}

export async function updateProject(tenantId, projectId, changes) {
  const project = await getProject(tenantId, projectId);
  if (changes.clientId) {
    await getClient(tenantId, changes.clientId);
  }
  project.set(changes);
  await project.save();
  return project;
}

export async function deleteProject(tenantId, projectId) {
  const project = await getProject(tenantId, projectId);
  if (await Invoice.exists({ tenantId, projectId })) {
    throw new ConflictError('This project still has invoices');
  }
  await project.deleteOne();
}
