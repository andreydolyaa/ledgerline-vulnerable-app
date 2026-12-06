import { z } from 'zod';
import { email, password } from '../../lib/validation.js';

const name = z.string().trim().min(1).max(120);

export const registerSchema = z.object({
  body: z.object({
    organizationName: z.string().trim().min(2).max(120),
    name,
    email,
    password,
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email,
    password: z.string().min(1).max(128),
  }),
});

export const forgotPasswordSchema = z.object({
  body: z.object({ email }),
});

export const resetPasswordSchema = z.object({
  body: z.object({
    token: z.string().min(20).max(200),
    password,
  }),
});

export const acceptInvitationSchema = z.object({
  body: z.object({ name, password }),
});

const isRelativePath = (value) => value.startsWith('/');

export const oauthStartSchema = z.object({
  query: z.object({
    returnTo: z.string().max(500).refine(isRelativePath, 'Must be a relative path').default('/'),
  }),
});

export const oauthCallbackSchema = z.object({
  query: z.object({
    code: z.string().min(1).max(500),
    state: z.string().min(1).max(200),
  }),
});
