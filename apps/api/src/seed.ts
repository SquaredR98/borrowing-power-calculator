import 'dotenv/config';

import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from './data/generated/prisma/client.js';
import { seedLenders } from './data/seed/seed-lenders.js';

/**
 * Seeds the lenders. Compiled with the app, so it also runs in the Docker image.
 *   node dist/seed.js          → add missing lenders only (used on container start)
 *   node dist/seed.js --reset  → reset lenders to the brief's values (pnpm db:seed)
 */
const overwrite = process.argv.includes('--reset');
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
try {
  const written = await seedLenders(prisma, { overwrite });
  console.log(overwrite ? `Reset ${written} lenders` : `Added ${written} missing lenders`);
} finally {
  await prisma.$disconnect();
}
