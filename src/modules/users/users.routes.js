import { Router } from 'express';
import { requireRole } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import { idParamsSchema } from '../../lib/validation.js';
import { ROLES } from '../../models/user.model.js';
import * as invitationsService from './invitations.service.js';
import { changeRoleSchema, createInvitationSchema } from './users.schemas.js';
import * as usersService from './users.service.js';

export const usersRouter = Router();

usersRouter.get('/', async (req, res) => {
  res.json({ data: await usersService.listMembers(req.user.tenantId) });
});

usersRouter.get('/invitations', async (req, res) => {
  res.json({ data: await invitationsService.listInvitations(req.user.tenantId) });
});

usersRouter.use(requireRole(ROLES.OWNER, ROLES.ADMIN));

usersRouter.post('/invitations', validate(createInvitationSchema), async (req, res) => {
  res.status(201).json(await invitationsService.createInvitation(req.user, req.validated.body));
});

usersRouter.delete('/invitations/:id', validate(idParamsSchema), async (req, res) => {
  await invitationsService.revokeInvitation(req.user.tenantId, req.validated.params.id);
  res.status(204).end();
});

usersRouter.patch('/:id/role', validate(changeRoleSchema), async (req, res) => {
  const { params, body } = req.validated;
  res.json(await usersService.changeRole(req.user, params.id, body.role));
});

usersRouter.delete('/:id', validate(idParamsSchema), async (req, res) => {
  await usersService.removeMember(req.user, req.validated.params.id);
  res.status(204).end();
});
