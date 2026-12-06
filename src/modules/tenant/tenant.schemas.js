import { z } from 'zod';
import { currency } from '../../lib/validation.js';

export const updateTenantSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(2).max(120),
      address: z.string().trim().max(500),
      defaultCurrency: currency,
      invoicePrefix: z.string().regex(/^[A-Z0-9]{1,10}$/, 'Use 1-10 uppercase letters or digits'),
    })
    .partial(),
});
