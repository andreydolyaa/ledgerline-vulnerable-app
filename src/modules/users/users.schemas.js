import { z } from 'zod';
import { email, objectId } from '../../lib/validation.js';
import { ROLES } from '../../models/user.model.js';

const assignableRole = z.enum([ROLES.ADMIN, ROLES.MEMBER]);

export const createInvitationSchema = z.object({
  body: z.object({ email, role: assignableRole }),
});

export const changeRoleSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({ role: assignableRole }),
});
