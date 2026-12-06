import { z } from 'zod';

export const revenueReportSchema = z.object({
  query: z
    .object({
      from: z.coerce.date(),
      to: z.coerce.date(),
      groupBy: z.enum(['month', 'client']).default('month'),
    })
    .refine(({ from, to }) => from <= to, {
      message: '`from` must be before `to`',
      path: ['from'],
    }),
});
