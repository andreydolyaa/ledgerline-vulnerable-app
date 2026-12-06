import { Router } from 'express';
import { idParamsSchema } from '../../lib/validation.js';
import { requireRole } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import { ROLES } from '../../models/user.model.js';
import { createClientSchema, listClientsSchema, updateClientSchema } from './clients.schemas.js';
import * as clientsService from './clients.service.js';

export const clientsRouter = Router();

clientsRouter.get('/', validate(listClientsSchema), async (req, res) => {
  res.json(await clientsService.listClients(req.user.tenantId, req.validated.query));
});

clientsRouter.post('/', validate(createClientSchema), async (req, res) => {
  res.status(201).json(await clientsService.createClient(req.user.tenantId, req.validated.body));
});

clientsRouter.get('/:id', validate(idParamsSchema), async (req, res) => {
  res.json(await clientsService.getClient(req.user.tenantId, req.validated.params.id));
});

clientsRouter.patch('/:id', validate(updateClientSchema), async (req, res) => {
  const { params, body } = req.validated;
  res.json(await clientsService.updateClient(req.user.tenantId, params.id, body));
});

clientsRouter.delete(
  '/:id',
  requireRole(ROLES.OWNER, ROLES.ADMIN),
  validate(idParamsSchema),
  async (req, res) => {
    await clientsService.deleteClient(req.user.tenantId, req.validated.params.id);
    res.status(204).end();
  },
);
