import { z } from 'zod';
import { email, objectId, pagination } from '../../lib/validation.js';

const clientFields = z.object({
  name: z.string().trim().min(1).max(200),
  email: email.optional(),
  phone: z.string().trim().max(40).optional(),
  address: z.string().trim().max(500).optional(),
});

export const listClientsSchema = z.object({
  query: z.object({
    search: z.string().trim().max(100).optional(),
    ...pagination,
  }),
});

export const createClientSchema = z.object({ body: clientFields });

export const updateClientSchema = z.object({
  params: z.object({ id: objectId }),
  body: clientFields.partial(),
});
