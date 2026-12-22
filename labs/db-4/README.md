# Lab DB-4: Prisma ↔ SQL

You write Prisma, and the database only ever sees SQL. In IA-5c you saw that the two look very different, and the bugs from DB-3 (a missing condition, a count of 0, N+1) are easiest to spot in the SQL. This lab trains both directions:

- **Prisma → SQL:** read a Prisma call, write the SQL you think it sends, then compare with what it really sends.
- **SQL → Prisma:** read SQL, write the Prisma call that does the same, then check that its SQL matches.

Interviewers ask "what does your ORM do under the hood?" often. By the end you can answer it from your own runs.

- **Where:** a separate database, `prisma_lab`, with a small coffee shop: `customers`, `products`, `orders` (status `new`/`paid`/`shipped`) and `order_items`. It has its own Prisma schema (`schema.prisma`), so the app and your dev data don't change.
- **What you write yourself:** the SQL guesses in tasks 1–6, the Prisma calls in tasks 7–10, and the raw query in task 11. The new parts (`some`/`none`, `groupBy`, `decrement`, `$queryRaw`) are shown first.

## Setup

1. The database must be running. In the `inquiry-admin` folder, run `docker compose up -d`.
2. In the `inquiry-admin` folder, run `.\labs\db-4\setup.cmd`. It creates the database, loads the data and generates the lab's Prisma client.
3. Run `npx tsx labs/db-4/play.ts` (also from `inquiry-admin`). You should see the warm-up: one `SELECT` from `products`, then six products.

**How you work:** `play.ts` is your playground. Put the task's Prisma call inside `show(...)` and run the command again. `show()` prints every SQL query the call sends, then the result.

```ts
await show('Task 1', () =>
  prisma.order.findMany({ where: { status: 'paid' } }),
);
```

`.\labs\db-4\psql.cmd` opens psql on the same database, if you want to run your own SQL to compare.

**Reading the log:** `db.ts` tidies the SQL a bit: it removes the `"public".` prefix and the double quotes, and puts each clause on its own line. Everything else is exactly what Prisma sent. Three things you'll see everywhere:

- `$1`, `$2`…: **parameters**. Prisma never pastes your values into the SQL text. It sends them separately (the `-- params:` line), so a value can't change the query.
- `OFFSET $n` with the value `0`: Prisma adds it to every read. It skips nothing.
- `CAST($1::text AS order_status)`: `status` is a Postgres enum, so Prisma converts the text to that type.

To start again, run `.\labs\db-4\setup.cmd`.

## Lab rule: predict first

As in DB-1 to DB-3: before every 🎯, write your guess in `notes.md`, then run it and write what really happened. In tasks 1–6 the guess is the SQL itself. It doesn't have to match Prisma's SQL word for word. What counts is that yours returns the same rows.

---

## Part A: Prisma → SQL

### 1. The basics

```ts
prisma.order.findMany({
  where: { status: 'paid' },
  select: { id: true, createdAt: true },
  orderBy: { createdAt: 'desc' },
  take: 3,
})
```

🎯 Write the SQL. Which part of the call becomes which clause?

### 2. `include` and `select` on a relation

```ts
prisma.order.findMany({
  where: { id: { in: [1, 2] } },
  include: { customer: true, items: true },
})
```

🎯 One query with a `JOIN`, or several queries? If several, how many, and what does each one ask for?

Then change it to:

```ts
prisma.order.findMany({
  where: { id: { in: [1, 2] } },
  select: { id: true, customer: { select: { name: true } } },
})
```

🎯 Which columns does each query read now?

> **Why:** `include: { customer: true }` means "the order with all its columns, plus the customer with all its columns". `true` always means "all columns of that thing". `select` means "only these". Inside a `select` you can nest another `select` to pick columns of the relation too. Prisma still reads the keys it needs to connect the rows (`customer_id`, `customers.id`), even if you didn't ask for them.

### 3. Filtering by a relation: `some` and `none`

On a list relation (a customer has many orders), `where` can ask about the related rows:

- `some: { … }`: at least one related row matches.
- `none: { … }`: no related row matches.
- `every: { … }`: all related rows match.

An empty `{}` matches any row. So `none: {}` means "has no related rows at all".

Example, customers with at least one new order:

```ts
prisma.customer.findMany({
  where: { orders: { some: { status: 'new' } } },
  select: { name: true },
})
```

Run it first and read its SQL. Then:

```ts
prisma.customer.findMany({
  where: { orders: { none: {} } },
  select: { name: true },
})
```

🎯 Write the SQL for the `none` query before you run it. Which customers will it return?

### 4. Counting related rows: `_count`

```ts
prisma.customer.findMany({
  select: { name: true, _count: { select: { orders: true } } },
  orderBy: { id: 'asc' },
})
```

You wrote this kind of query yourself in DB-3, task 7.

🎯 Write the SQL. What will Klára get, and how does the SQL make sure she isn't missing from the list?

### 5. The conditional update

This is the fix from DB-3 and `updateStatus` in IA-5c:

```ts
prisma.order.updateMany({
  where: { id: 12, status: 'new' },
  data: { status: 'paid' },
})
```

🎯 Write the SQL. Run it twice. What does it return the first time, and the second time?

### 6. Nested create

An order with two items in one call:

```ts
prisma.order.create({
  data: {
    customerId: 7,
    items: {
      create: [
        { productId: 1, quantity: 1, unitPrice: 289 },
        { productId: 6, quantity: 2, unitPrice: 89 },
      ],
    },
  },
  include: { items: true },
})
```

🎯 How many `INSERT`s, in what order, and how does the second one know the new order's `id`? What makes the whole thing all or nothing?

> **Note:** the log prints the `COMMIT`, but not the `BEGIN` before it. The transaction starts without a log line.

---

## Part B: SQL → Prisma

Now the other way. For each query, write the Prisma call in `play.ts`. It's right when it returns the same rows as the SQL. Its SQL may look different. Run the SQL in `psql.cmd` too if you want to compare the rows.

### 7.

```sql
SELECT name, price
FROM products
WHERE stock > 0 AND price < 300
ORDER BY price;
```

### 8.

```sql
SELECT o.id, c.name
FROM orders o
JOIN customers c ON c.id = o.customer_id
WHERE o.status = 'new' AND c.city = 'Brno';
```

Hint: on a relation to **one** row (an order has one customer), you filter by writing its fields straight inside: `customer: { … }`.

🎯 Before you run it: which orders will it return? Look at what task 6 did.

### 9. `groupBy`

`groupBy` is Prisma's `GROUP BY`. Example: how many bags of each product were sold, best seller first:

```ts
prisma.orderItem.groupBy({
  by: ['productId'],
  _sum: { quantity: true },
  orderBy: { _sum: { quantity: 'desc' } },
})
```

`by` lists the columns to group by. `_sum`, `_count`, `_avg`, `_min` and `_max` are the aggregate functions. `_count: { _all: true }` is `count(*)`.

Run the example, then write the Prisma call for:

```sql
SELECT status, count(*)
FROM orders
GROUP BY status;
```

### 10. The last bag, in Prisma

From DB-3, task 3. Kenya Nyeri (`id` 2) has one bag left:

```sql
UPDATE products
SET stock = stock - 1
WHERE id = 2 AND stock > 0;
```

New: in `data`, a number field can take `{ decrement: 1 }` instead of a value. Prisma then writes `stock = stock - 1`, and the database does the subtraction. There are also `increment`, `multiply` and `divide`.

Write the Prisma call. 🎯 Run it twice. What does it return each time?

---

## Part C: when Prisma isn't enough: `$queryRaw`

### 11. Revenue per month

How much did shipped orders earn each month? You need to group by month (`date_trunc('month', created_at)`) and add up `quantity * unit_price`. `groupBy` can only group by plain columns and add up plain columns, so Prisma can't write this. That's what `$queryRaw` is for: you write the SQL yourself and Prisma runs it.

The shape:

```ts
const city = 'Brno';
prisma.$queryRaw`SELECT name FROM customers WHERE city = ${city}`
```

It's a **tagged template**: SQL in backticks, values inside `${…}`. Each `${…}` becomes a parameter (`$1`), exactly like in Prisma's own queries. It's never pasted into the text.

Write the query: month and revenue of shipped orders, oldest month first, with the status as `${status}`. Two details:

- The status column is an enum, so write `${status}::order_status`.
- `sum()` of integers returns a `bigint`, which JavaScript shows as `1603n`. Add `::int` after the `sum(…)` to get a normal number.

🎯 Then predict what this returns, and why:

```ts
const city = "Brno' OR '1'='1";
await show('Unsafe', () =>
  prisma.$queryRawUnsafe(`SELECT name, city FROM customers WHERE city = '${city}'`),
);
await show('Safe', () =>
  prisma.$queryRaw`SELECT name, city FROM customers WHERE city = ${city}`,
);
```

> **Why:** `$queryRawUnsafe` takes a finished string. The `${city}` there is plain JavaScript, so the value becomes part of the SQL text. A value that contains a quote changes the query. That's **SQL injection**. `$queryRaw` with backticks sends the value as a parameter. Use raw SQL only when Prisma can't express the query: functions like `date_trunc`, sums of expressions, window functions, `FOR UPDATE`. Always use the tagged template.

---

## Final questions

Answer them in English, in the chat, one at a time:

1. `include: { customer: true, items: true }` sent three queries. Is that the N+1 problem from IA-5c? Why or why not?
2. What does `none: {}` turn into in SQL? Give a real case from Inquiry Admin where you'd use `some` or `none`.
3. When do you reach for `$queryRaw`, and why must the value go in `${…}` of a tagged template and never into a string you build yourself?
