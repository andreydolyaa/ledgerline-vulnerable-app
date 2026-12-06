import { z } from 'zod';

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Must be a valid id');

export const email = z.string().trim().toLowerCase().pipe(z.email());

export const password = z.string().min(10, 'Use at least 10 characters').max(128);

export const currency = z
  .string()
  .regex(/^[A-Z]{3}$/, 'Use a 3-letter ISO 4217 code')
  .refine((code) => Intl.supportedValuesOf('currency').includes(code), 'Unsupported currency');

export const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
};

export const idParamsSchema = z.object({
  params: z.object({ id: objectId }),
});
