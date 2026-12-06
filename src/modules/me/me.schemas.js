import { z } from 'zod';
import { password } from '../../lib/validation.js';

export const updateProfileSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1).max(120),
  }),
});

export const changePasswordSchema = z.object({
  body: z.object({
    currentPassword: z.string().min(1).max(128),
    newPassword: password,
  }),
});
