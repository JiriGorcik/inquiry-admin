import 'dotenv/config';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL is not set');

const inquiriesData = [
  {
    name: 'Bob',
    email: 'bob@prisma.io',
    phone: '755488966',
    service: 'kuchyne',
    message: 'Poprosím jednu velkou kuchyni která bude fakt velká',
  },
  {
    name: 'Pepa',
    email: 'pepa@prisma.io',
    phone: '874488966',
    service: 'skrine',
    message: 'Poprosím jednu velkou skrini která bude fakt velká',
  },
  {
    name: 'Anička',
    email: 'anicka@prisma.io',
    service: 'schody',
    message: 'Poprosím jedny velké schody které budou fakt velké',
  },
  {
    name: 'Nugeta',
    email: 'nugeta@prisma.io',
    phone: '147588966',
    service: 'nabytek',
    message: 'Poprosím jednu velkou nabytek která bude fakt velká',
  },
];

const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });
async function main() {
  await prisma.inquiry.deleteMany();
  await prisma.$transaction(
    inquiriesData.map((item) =>
      prisma.inquiry.create({
        data: {
          name: item.name,
          email: item.email,
          phone: item?.phone,
          service: item.service,
          message: item.message,
          statusChanges: {
            create: {
              status: 'new',
            },
          },
        },
      }),
    ),
  );
}
main()
  .then(async () => {
    await prisma.$disconnect();
    await pool.end();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    await pool.end();
    process.exit(1);
  });
