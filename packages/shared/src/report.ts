import { z } from 'zod';

import { ClientInputSchema } from './client-input.js';

/**
 * Body of POST /api/reports/borrowing-power. The server recalculates from `input`
 * (results are never accepted from the browser) and returns a PDF.
 */
export const ReportRequestSchema = z.object({
  input: ClientInputSchema,
  /** The scenario's name, shown as the report's subtitle. */
  name: z.string().trim().max(100, 'At most 100 characters').optional(),
});

export type ReportRequest = z.input<typeof ReportRequestSchema>;
