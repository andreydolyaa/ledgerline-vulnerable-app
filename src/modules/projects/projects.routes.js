import { Router } from 'express';
import { idParamsSchema } from '../../lib/validation.js';
import { requireRole } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import { ROLES } from '../../models/user.model.js';
import {
  createProjectSchema,
  listProjectsSchema,
  updateProjectSchema,
} from './projects.schemas.js';
import * as projectsService from './projects.service.js';

export const projectsRouter = Router();

projectsRouter.get('/', validate(listProjectsSchema), async (req, res) => {
  res.json(await projectsService.listProjects(req.user.tenantId, req.validated.query));
});

projectsRouter.post('/', validate(createProjectSchema), async (req, res) => {
  res.status(201).json(await projectsService.createProject(req.user.tenantId, req.validated.body));
});

projectsRouter.get('/:id', validate(idParamsSchema), async (req, res) => {
  res.json(await projectsService.getProject(req.user.tenantId, req.validated.params.id));
});

projectsRouter.patch('/:id', validate(updateProjectSchema), async (req, res) => {
  const { params, body } = req.validated;
  res.json(await projectsService.updateProject(req.user.tenantId, params.id, body));
});

projectsRouter.delete(
  '/:id',
  requireRole(ROLES.OWNER, ROLES.ADMIN),
  validate(idParamsSchema),
  async (req, res) => {
    await projectsService.deleteProject(req.user.tenantId, req.validated.params.id);
    res.status(204).end();
  },
);
