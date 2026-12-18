import { z } from 'zod';

import { ClientInputSchema, type ClientInput } from './client-input.js';
import type { BorrowingComparison } from './results.js';

/**
 * A saved client scenario (brief section 5).
 * The browser sends only a name and inputs; the server calculates the results.
 */
export const SaveScenarioSchema = z.object({
  name: z
    .string({ error: 'Name is required' })
    .trim()
    .min(1, 'Give the scenario a name')
    .max(100, 'Name must be 100 characters or fewer'),
  input: ClientInputSchema,
});

export type SaveScenarioRequest = z.input<typeof SaveScenarioSchema>;

export const ScenarioIdSchema = z.uuid('Scenario not found');

export interface Scenario {
  id: string;
  name: string;
  input: ClientInput;
  /** Results as calculated when the scenario was last saved. */
  comparison: BorrowingComparison;
  createdAt: string;
  updatedAt: string;
}

/** What the scenario list needs: enough to recognise a client at a glance. */
export interface ScenarioSummary {
  id: string;
  name: string;
  updatedAt: string;
  /** Highest maximum borrowing at save time (0 if no lender could lend). */
  bestAmount: number;
  /** Lender(s) offering bestAmount. */
  bestLenderNames: string[];
}
