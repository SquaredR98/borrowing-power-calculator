import 'dotenv/config';

import { defineConfig } from 'prisma/config';

/**
 * Prisma CLI config: where the schema and migrations live, how to seed, which DB to use.
 * Migrations use DIRECT_URL when set (Neon's non-pooled connection string; poolers can
 * break migrations), otherwise DATABASE_URL. The running app always uses DATABASE_URL.
 * Both may be missing when only generating the client (Docker build, CI, fresh clone).
 */
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx src/seed.ts --reset',
  },
  datasource: {
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  },
});
