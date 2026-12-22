// Your playground for the lab. Put a Prisma call inside show(...) and run, from the
// inquiry-admin folder:
//
//   npx tsx labs/db-4/play.ts
//
// show() prints every SQL query the call sends, then the result.
// Keep only the task you're working on here. Tasks 5, 6 and 10 change data, so running them
// again gives a different result. .\labs\db-4\setup.cmd puts everything back.
import { prisma, show } from './db.js';

// await show('Task 2', () =>
//     prisma.order.updateMany({
//         where: { id: 12, status: 'new' },
//         data: { status: 'paid' },
//     })
// );
const status = 'shipped'

const city = "Brno' OR '1'='1";
await show('Unsafe', () =>
    prisma.$queryRawUnsafe(`SELECT name, city FROM customers WHERE city = '${city}'`),
);
await show('Safe', () =>
    prisma.$queryRaw`SELECT name, city FROM customers WHERE city = ${city}`,
);

await prisma.$disconnect();
