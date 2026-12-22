import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // All e2e files share one database. Run them one at a time so, for example,
    // a lender the admin tests switch on briefly never shows up in another file's calculation.
    fileParallelism: false,
  },
});
