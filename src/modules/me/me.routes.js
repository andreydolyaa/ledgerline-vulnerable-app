import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { changePasswordSchema, updateProfileSchema } from './me.schemas.js';
import * as meService from './me.service.js';

export const meRouter = Router();

meRouter.get('/', async (req, res) => {
  res.json(await meService.getProfile(req.user.id));
});

meRouter.patch('/', validate(updateProfileSchema), async (req, res) => {
  res.json(await meService.updateProfile(req.user.id, req.validated.body));
});

meRouter.post('/password', validate(changePasswordSchema), async (req, res) => {
  res.json(await meService.changePassword(req.user.id, req.validated.body));
});
