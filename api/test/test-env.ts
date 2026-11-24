import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'dotenv';

/** Variables for the e2e tests, read from .env.test. Stops the run if they don't point at a test database. */
export function loadTestEnv(): Record<string, string> {
  const env = parse(readFileSync(join(import.meta.dirname, '..', '.env.test')));
  const databaseName = new URL(env.DATABASE_URL ?? '').pathname.slice(1);
  if (!databaseName.endsWith('_test')) {
    throw new Error(
      `E2E tests delete data, so DATABASE_URL in .env.test must name a database ending in _test (got "${databaseName}")`,
    );
  }
  return env;
}
