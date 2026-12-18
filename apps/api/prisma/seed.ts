import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { REFERENCE_LENDERS } from '../src/lenders/reference-lenders.js';

/**
 * Inserts (or updates) the three lenders from the brief.
 * Safe to run many times: upsert by id never creates duplicates.
 */
async function main() {
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });
  try {
    for (const [index, { id, ...rules }] of REFERENCE_LENDERS.entries()) {
      const data = { ...rules, sortOrder: index };
      await prisma.lender.upsert({ where: { id }, create: { id, ...data }, update: data });
    }
    console.log(`Seeded ${REFERENCE_LENDERS.length} lenders`);
  } finally {
    await prisma.$disconnect();
  }
}

await main();
