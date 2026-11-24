import { defineConfig } from 'vitest/config';
import { loadTestEnv } from './test/test-env.js';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // The tests talk to a real database, so they use the test one from .env.test.
    env: loadTestEnv(),
    globalSetup: ['./test/global-setup.ts'],
    // All e2e files share one database; running them one after another keeps them from
    // deleting each other's data.
    fileParallelism: false,
  },
});
