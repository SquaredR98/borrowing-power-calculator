import 'dotenv/config';
import { defineConfig, env } from 'prisma/config';

/** Prisma CLI config: where the schema and migrations live, how to seed, which DB to use. */
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
});
