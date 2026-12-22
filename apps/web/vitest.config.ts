import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Understand the "@/..." imports from the tsconfig.json
  resolve: { tsconfigPaths: true },
  // Only files ending in .test.ts are tests
  test: { include: ['src/**/*.test.ts'] },
});
