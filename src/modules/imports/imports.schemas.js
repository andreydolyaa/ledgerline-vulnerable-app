import { z } from 'zod';

export const importClientsSchema = z.object({
  body: z.object({
    url: z.url().max(2000),
    dryRun: z.boolean().default(true),
  }),
});
