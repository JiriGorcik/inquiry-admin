import { defineConfig } from 'vitest/config';
import { loadTestEnv } from './test/test-env.js';

// Two projects in one config, so an editor that runs a single test file picks the right setup
// for it: unit specs run alone, e2e specs get the test database.
export default defineConfig({
  // Resolves the path aliases declared in tsconfig.json, including the ones
  // added by `nest g library`. Requires Vite 8, which ships this option.
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['**/*.spec.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'e2e',
          include: ['**/*.e2e-spec.ts'],
          // The tests talk to a real database, so they use the test one from .env.test.
          env: loadTestEnv(),
          globalSetup: ['./test/global-setup.ts'],
          // All e2e files share one database; running them one after another keeps them
          // from deleting each other's data.
          fileParallelism: false,
        },
      },
    ],
  },
});
