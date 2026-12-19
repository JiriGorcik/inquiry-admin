# Crash course 8: Relations, transactions and N+1 in Prisma

In DB-2 you did all of this in SQL on the coffee shop. Here it's the same ideas, written the Prisma way. There are four new things: relations with a hand-edited migration, a transaction with a callback, N+1, and tests written first. The examples use a shop `Product` with reviews and a price history.

## 1. Relations and a migration over existing rows

### The schema

```prisma
model Product {
  id        Int      @id @default(autoincrement())
  name      String
  price     Decimal  @db.Decimal(10, 2)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  reviews      Review[]
  priceChanges PriceChange[]
}

model Review {
  id        Int      @id @default(autoincrement())
  productId Int
  product   Product  @relation(fields: [productId], references: [id], onDelete: Cascade)
  text      String
  createdAt DateTime @default(now())

  @@index([productId])
}
```

- **The many side holds the foreign key** (`productId`), the same rule as in DB-2. `product` and `reviews` aren't columns. They're names Prisma uses for reading and writing the relation.
- **`onDelete: Cascade`** is `ON DELETE CASCADE` from DB-2, task 5.
- **`@@index([productId])`**, because Postgres doesn't index a foreign key by itself, and the detail always looks up rows by it.
- **`@updatedAt`**: Prisma fills in the time on every `update`. The database has no default for it.

### When Prisma refuses

Adding `updatedAt` to a table that already has rows is task 6 from DB-2: a new required column with nothing in it. So don't run `migrate dev` straight away. First let Prisma only write the file:

```powershell
npx prisma migrate dev --create-only --name reviews_and_price_history
```

Prisma prints a warning like *"Added the required column `updatedAt` to the `Product` table without a default value"* and writes `migration.sql` without applying it. You fix the SQL by hand, with the same three steps as on the coffee:

```sql
ALTER TABLE "Product" ADD COLUMN "updatedAt" TIMESTAMP(3);
UPDATE "Product" SET "updatedAt" = "createdAt";
ALTER TABLE "Product" ALTER COLUMN "updatedAt" SET NOT NULL;
```

Put a backfill for a history table at the end of the file, after Prisma's `CREATE TABLE`:

```sql
INSERT INTO "PriceChange" ("productId", "price", "changedAt")
SELECT "id", "price", "createdAt" FROM "Product";
```

Then `npm run db:migrate` applies the file and regenerates the client. Prisma keeps your edit: the migration is a normal file in git, and every other database (the test one, production later) runs exactly that SQL.

### Reading and writing a relation

```ts
// the detail with its relations, newest first
prisma.product.findUnique({
  where: { id },
  include: {
    reviews: { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] },
    priceChanges: { orderBy: [{ changedAt: 'desc' }, { id: 'desc' }] },
  },
});

// a product with its first history row, in one call
prisma.product.create({
  data: { name, price, priceChanges: { create: { price } } },
});

// a review for an existing product
prisma.review.create({ data: { productId, text } });
```

The second `orderBy` key (`id`) settles ties when two rows have the same time, the same trick as in the IA-5 list.

**An unknown product.** `review.create` with a `productId` that doesn't exist breaks the foreign key. Prisma throws `PrismaClientKnownRequestError` with code **`P2003`**. You turn it into 404 the same way you turn `P2025` into 404 in `updateStatus` now.

**On the interview:** *"Prisma can't add a required column to a table with data, so I create the migration with `--create-only` and write the backfill into its SQL. The fix then runs the same way on every environment."*

## 2. A transaction with a callback

You already know the **array form** from the list: `$transaction([findMany, count])` runs queries that don't depend on each other. When the second step depends on the first (read, decide, then write), you use the **callback form**:

```ts
changePrice(id: number, price: number) {
  return this.prisma.$transaction(async (tx) => {
    const product = await tx.product.findUnique({ where: { id } });
    if (!product) throw new NotFoundException(`Product ${id} not found`);

    await tx.priceChange.create({ data: { productId: id, price } });
    return tx.product.update({ where: { id }, data: { price } });
  });
}
```

- **Everything inside uses `tx`, not `this.prisma`.** A query through `this.prisma` runs outside the transaction, on another connection, and isn't rolled back.
- **A thrown error rolls the whole thing back**, your `NotFoundException` included. When the callback finishes without an error, Prisma commits.
- **Keep it short.** Rows changed in a transaction stay locked until it ends (DB-2, task 8). No e-mails or HTTP calls inside.
- **A nested write is atomic too:** `update({ data: { price, priceChanges: { create: { price } } } })` writes both rows in one transaction on its own. The callback is for when you need to read and decide first.

**The example above has the double-click problem from DB-3.** Two requests can both read the old price and both add a history row. The transaction doesn't prevent that. Put the check into the write itself and look at how many rows changed:

```ts
const { count } = await tx.product.updateMany({
  where: { id, price: { not: price } },   // WHERE id = … AND price <> …
  data: { price },
});
```

- **`updateMany`** takes any condition in `where`, and returns `{ count }`, the number of changed rows. It's the `UPDATE 1` or `UPDATE 0` you saw in psql.
- **It doesn't throw when it finds nothing.** `count` is 0 when the price is already the same **and** when the product doesn't exist. Your code has to tell those two apart.
- **It doesn't return the row.** If you need it, read it afterwards through `tx`.

**On the interview:** *"Two writes that only make sense together go into one transaction: either both happen or neither does. In Prisma I use `$transaction` with a callback and run every query through `tx`."*

## 3. N+1 and the query log

N+1 means **one query for the list, then one more for every row**. With 20 rows, that's 21 round trips to the database. It's invisible in the code, because each line looks innocent:

```ts
const rows = await this.prisma.product.findMany({ take: 20 });
const products = [];
for (const product of rows) {
  const reviewCount = await this.prisma.review.count({ where: { productId: product.id } });
  products.push({ ...product, reviewCount });
}
```

**See it in the log.** Turn on the query log in `PrismaService`, the only place the client is created:

```ts
super({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  log: ['query'],
});
```

The API window then prints every SQL statement. Call the list once and count the lines that start with `prisma:query`.

**The fix:** let the database count in the same query:

```ts
const rows = await this.prisma.product.findMany({
  take: 20,
  include: { _count: { select: { reviews: true } } },
});
const products = rows.map(({ _count, ...product }) => ({
  ...product,
  reviewCount: _count.reviews,
}));
```

One query, whatever the page size. Measured on this project's database with 4 rows: the loop made 5 queries, `_count` made 1. The `.map` renames `_count.reviews` to a plain field, so Prisma's naming doesn't leak into the API.

`include: { reviews: true }` would also avoid N+1, but it loads every review only to count them. Use `_count` when you only need the number.

Turn the log off again when you're done: it's slow and noisy.

**On the interview:** *"N+1 is a query per row on top of the list query. I find it in the query log, and I fix it by loading the relation or the count in the same query, with `include` or `_count` in Prisma."*

## 4. Tests first

So far you wrote the code, then the tests. Test-first turns it around, in three small steps:

1. **Red.** Write one test for behaviour that doesn't exist yet. Run it and **see it fail**, for the right reason (the expectation fails, not a typo).
2. **Green.** Write the least code that makes it pass.
3. **Refactor.** Clean up while the tests stay green. Then the next test.

What it gives you: you decide the rules before the code (what happens on the same status? on a missing id?), and every rule has a test that once failed, so you know it can catch a bug.

**Mocking the callback form.** The current spec mocks only the array form of `$transaction`. The callback form calls your function with a client, so the mock has to do the same:

```ts
prisma.$transaction.mockImplementation((arg) =>
  typeof arg === 'function' ? arg(prisma) : Promise.all(arg),
);
```

The mock passes itself in as `tx`, so `tx.product.update` is the same `vi.fn()` you check afterwards. Add the new models to the mock object too (`priceChange: { create: vi.fn() }`).

A rule that says "nothing happens" is checked with `not.toHaveBeenCalled()`:

```ts
it('writes nothing when the price is already the same', async () => {
  prisma.product.findUnique.mockResolvedValue(makeProduct({ id: 5, price: 120 }));

  await service.changePrice(5, 120);

  expect(prisma.priceChange.create).not.toHaveBeenCalled();
  expect(prisma.product.update).not.toHaveBeenCalled();
});
```

**For `updateStatus`, the tests are e2e, not mocks.** A mock can't show two requests racing for one row, so the tests in `inquiries.e2e-spec.ts` use the real database. They also don't care how you write the code, only what ends up in the tables.

**The limit of a mock:** a unit test proves your code calls `$transaction` and `tx`. It can't prove the database really rolls back. The automatic check does that against the running API: it makes one of the writes fail inside Postgres and looks at what's left.

**On the interview:** *"I write the test first and watch it fail, so I know it can catch the bug. Then the minimal code, then I clean up. It makes me decide the edge cases before I write the code."*
