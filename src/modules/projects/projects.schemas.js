import { z } from 'zod';
import { objectId, pagination } from '../../lib/validation.js';
import { PROJECT_STATUSES } from '../../models/project.model.js';

const projectFields = z.object({
  clientId: objectId,
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).optional(),
  status: z.enum(PROJECT_STATUSES).optional(),
});

export const listProjectsSchema = z.object({
  query: z.object({
    clientId: objectId.optional(),
    status: z.enum(PROJECT_STATUSES).optional(),
    ...pagination,
  }),
});

export const createProjectSchema = z.object({ body: projectFields });

export const updateProjectSchema = z.object({
  params: z.object({ id: objectId }),
  body: projectFields.partial(),
});
