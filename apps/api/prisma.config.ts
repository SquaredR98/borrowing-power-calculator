import 'dotenv/config';

import { defineConfig } from 'prisma/config';

/**
 * Prisma CLI config: where the schema and migrations live, how to seed, which DB to use.
 * DATABASE_URL may be missing when only generating the client (Docker build, CI, fresh
 * clone); commands that touch the database fail with a clear message if it's unset.
 */
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx src/seed.ts --reset',
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
});
