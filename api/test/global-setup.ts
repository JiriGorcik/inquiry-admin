import { execSync } from 'node:child_process';
import { loadTestEnv } from './test-env.js';

/** Runs once before all e2e tests: creates the test database if needed and applies the migrations. */
export default function setup(): void {
  execSync('npx prisma migrate deploy', {
    env: { ...process.env, ...loadTestEnv() },
    stdio: 'inherit',
  });
}
