// The lab's Prisma client. It connects to the prisma_lab database (same server and user as the
// app, the password comes from api/.env) and prints every SQL query Prisma sends.
import { readFileSync } from 'node:fs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type Prisma } from './generated/client.js';

const env = readFileSync(new URL('../../api/.env', import.meta.url), 'utf8');
const appUrl = /^DATABASE_URL="?([^"\r\n]+)"?/m.exec(env)?.[1];
if (!appUrl) throw new Error('DATABASE_URL not found in api/.env');
const url = new URL(appUrl);
url.pathname = '/prisma_lab';
url.search = '';

export const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: url.toString() }),
  log: [{ emit: 'event', level: 'query' }],
});

// Tidies the SQL for reading: drops the "public". prefix and the double quotes, and starts
// each main clause on a new line. The query itself is exactly what Prisma sent.
function tidy(sql: string): string {
  return sql
    .replaceAll('"public".', '')
    .replaceAll('"', '')
    .replace(/ (FROM|LEFT JOIN|INNER JOIN|WHERE|GROUP BY|HAVING|ORDER BY|LIMIT|OFFSET|RETURNING|VALUES|SET) /g, '\n$1 ');
}

let queries = 0;
prisma.$on('query', (e: Prisma.QueryEvent) => {
  queries += 1;
  console.log(`\n-- SQL ${queries}\n${tidy(e.query)}\n-- params: ${e.params}`);
});

// Runs one Prisma call, prints its SQL (above) and then its result.
export async function show(label: string, call: () => Promise<unknown>): Promise<void> {
  queries = 0;
  console.log(`\n===== ${label} =====`);
  const result = await call();
  console.log(`\n-- result (${queries} ${queries === 1 ? 'query' : 'queries'}):`);
  console.dir(result, { depth: null });
}
