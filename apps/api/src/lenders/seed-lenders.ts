import type { PrismaClient } from '../generated/prisma/client.js';
import { REFERENCE_LENDERS } from './reference-lenders.js';

/**
 * Puts the three lenders from the brief into the database.
 *  - `overwrite: false` (container start-up): only adds lenders that are missing,
 *    so rule changes made in the database later are never undone.
 *  - `overwrite: true` (`pnpm db:seed` locally): resets them to the brief's values.
 */
export async function seedLenders(
  prisma: PrismaClient,
  { overwrite }: { overwrite: boolean },
): Promise<number> {
  let written = 0;
  for (const [index, { id, ...rules }] of REFERENCE_LENDERS.entries()) {
    const data = { ...rules, sortOrder: index };
    if (overwrite) {
      await prisma.lender.upsert({ where: { id }, create: { id, ...data }, update: data });
      written++;
    } else {
      const { count } = await prisma.lender.createMany({
        data: [{ id, ...data }],
        skipDuplicates: true,
      });
      written += count;
    }
  }
  return written;
}
