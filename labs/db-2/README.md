# Lab DB-2: Designing tables that keep data right

In IA-5c, an inquiry gets notes and a status history. That means new tables, relations between them, and a migration over inquiries that already exist. This lab gives you the base for that: how to split data into tables, how to connect them, and how to change a table that already has data. Interviews for medior roles ask about all three.

- **Time:** 1.5 to 2.5 hours. Two sittings are fine.
- **Where:** a separate database, `schema_lab`, with a small coffee e-shop. The app and your dev data don't change.
- **What you write yourself:** the `orders` and `order_items` tables, two data moves, a migration with a backfill, and all of task 7. The rest is guided.

## Setup

1. The database must be running. In the `inquiry-admin` folder, run `docker compose up -d` (if it's already running, nothing happens).
2. Run `setup.cmd` in this folder. It creates the database and loads the data. In a PowerShell terminal, type `.\setup.cmd` (PowerShell needs the `.\` to run a file from the current folder). Or double-click the file in File Explorer.
3. Run `psql.cmd`. Same as in DB-1: `\d` lists tables, `\d orders` shows one table with its keys and constraints, `\q` quits.

To start the whole lab again, run `setup.cmd` again.

**Errors are part of this lab.** Many tasks end with an `ERROR`, on purpose. Read the `DETAIL` line: it says which rule stopped the change and why.

## Lab rule: predict first

As in DB-1: before every 🎯, write one sentence in `notes.md` with what you expect, then run it and write what really happened.

---

## 1. What's wrong with one big table

The shop exported everything into one table, `order_lines_flat`: one row per coffee in an order, with the customer and the product copied into every row.

```sql
SELECT * FROM order_lines_flat ORDER BY order_no LIMIT 6;
```

**1a.** The customer `jana.dvorakova96@example.cz` changes her e-mail address. 🎯 How many rows do you have to update?

```sql
SELECT count(*) AS lines, count(DISTINCT order_no) AS orders
FROM order_lines_flat WHERE customer_email = 'jana.dvorakova96@example.cz';
```

**1b.** 🎯 Is every customer's name stored the same way in all their rows?

```sql
SELECT customer_email, string_agg(DISTINCT customer_name, ' | ') AS names
FROM order_lines_flat
GROUP BY customer_email
HAVING count(DISTINCT customer_name) > 1
LIMIT 5;
```

The shop's old system, used until April 2025, couldn't store diacritics. So the same person now exists under two names, and nothing in the table stopped it.

**1c.** 🎯 Does a coffee always cost the same?

```sql
SELECT DISTINCT unit_price, ordered_at >= '2026-03-01' AS after_march
FROM order_lines_flat WHERE product_code = 'ET-YIRGA' ORDER BY 1;
```

Prices went up on 1 March 2026. Is the second price a mistake? Keep your answer for task 3.

> **Why:** when one fact (a customer's e-mail or name) is copied into many rows, every change must hit all the copies. Miss one, and the data contradicts itself. **Normalisation** means storing each fact **once** and pointing to it from other tables. Also, one cell holds one value: `product_tags` with `espresso,filtr` in one cell breaks that rule (task 7). But not every repeated value is a copy of the same fact. The price in 1c is a different fact each time: what the customer paid then.

## 2. One-to-many: customers and orders

One customer has many orders, and each order belongs to exactly one customer. The "many" side gets a column that points to the "one" side: a **foreign key**.

The customers table:

```sql
CREATE TABLE customers (
  id    serial PRIMARY KEY,
  email text NOT NULL UNIQUE,
  name  text NOT NULL
);
```

- `serial PRIMARY KEY` gives every row a new number automatically.
- `UNIQUE` on `email` means one e-mail can belong to only one customer. That's the rule the flat table couldn't enforce.

**Write it yourself:** the `orders` table with these columns:
- `id`: the order number from the shop (`order_no`), so a plain `int` primary key, not `serial`.
- `customer_id`: which customer placed the order. It must always be filled in, and it must point to an existing customer: `REFERENCES customers (id)`.
- `ordered_at`: when the order was placed.

Check it with `\d orders`. You should see a `Foreign-key constraints` section.

🎯 Both tables are still empty. What happens with this insert?

```sql
INSERT INTO orders (id, customer_id, ordered_at) VALUES (1, 999, now());
```

> **Why:** the foreign key is a rule the database checks on every write. An order can't point to a customer who doesn't exist, whatever the code above it does. One more thing for later: Postgres automatically creates an index for `PRIMARY KEY` and `UNIQUE`, but **not** for a foreign key. With 1 000 orders it doesn't matter. With a million, "all orders of this customer" needs an index on `customer_id`, as you saw in DB-1.

## 3. Many-to-many: orders and products

One order has many coffees, and one coffee is in many orders. A foreign key in either table can't express that, because a single column would hold only one value. So a **join table** sits in the middle, with one row per pair: one coffee in one order.

The products table:

```sql
CREATE TABLE products (
  id    serial PRIMARY KEY,
  code  text NOT NULL UNIQUE,
  name  text NOT NULL,
  price numeric(10,2) NOT NULL CHECK (price >= 0)
);
```

- `numeric(10,2)` stores money exactly. Never use `float` for money, because it rounds.
- `CHECK` is a condition every row must meet.

**Write it yourself:** the `order_items` table, one row per coffee in an order:
- `order_id` and `product_id`: foreign keys to `orders` and `products`.
- `quantity`: always more than zero.
- `unit_price`: the price the customer paid, never negative.
- The same coffee may appear in one order only once. Hint: a primary key can have two columns, `PRIMARY KEY (order_id, product_id)`, and then the **pair** must be unique.

🎯 Answer in `notes.md`: `products` already has a `price`. Why does `order_items` need its own `unit_price`? Think about task 1c.

> **Why:** a relation can carry its own data. The quantity belongs neither to the order nor to the coffee, but to "this coffee in this order", so it lives in the join table. In Prisma you'll write the same thing as a model with two relations and `@@id([orderId, productId])`.

## 4. Move the data

The tables exist, and now the data moves into them. This is what a data migration does in a real project.

Customers first. When the two spellings disagree, the migration has to pick one. The rule here: **the latest order wins**, because the new system stores diacritics correctly.

```sql
INSERT INTO customers (email, name)
SELECT DISTINCT ON (customer_email) customer_email, customer_name
FROM order_lines_flat
ORDER BY customer_email, ordered_at DESC;
```

`DISTINCT ON (customer_email)` keeps one row per e-mail: the first one in the `ORDER BY` order, which here is the latest.

**Write it yourself:** fill `orders` from `order_lines_flat`. Each order appears in the flat table once per coffee, but you need it in `orders` only once. And `customer_id` isn't in the flat table: you get it by joining `customers` on the e-mail.

Products, at their current price:

```sql
INSERT INTO products (code, name, price)
SELECT DISTINCT ON (product_code) product_code, product_name, unit_price
FROM order_lines_flat
ORDER BY product_code, ordered_at DESC;
```

**Write it yourself:** fill `order_items`. Every row of the flat table becomes one row here. `product_id` comes from joining `products` on the code.

**Check that nothing got lost.** 🎯 The counts should be 300, 1 000, 12 and 2 000, and both totals should be equal:

```sql
SELECT (SELECT count(*) FROM customers) AS customers, (SELECT count(*) FROM orders) AS orders,
       (SELECT count(*) FROM products) AS products, (SELECT count(*) FROM order_items) AS items;

SELECT (SELECT sum(unit_price * quantity) FROM order_lines_flat) AS before,
       (SELECT sum(unit_price * quantity) FROM order_items) AS after;
```

And the name problem is gone:

```sql
SELECT name FROM customers WHERE email = 'anna.dvorakova274@example.cz';
```

> **Why:** a data migration needs a check you trust, not a feeling. Counts and a total of money before and after are the usual proof. If they differ, you lost or duplicated rows, most often through a JOIN that matched more rows than you expected.

## 5. Constraints catch what code forgets

The tables now have data. 🎯 For each statement, guess whether it passes or fails, and which rule stops it. Run them one by one:

```sql
INSERT INTO customers (email, name) VALUES ('jana.dvorakova96@example.cz', 'Jana Dvořáková');
INSERT INTO orders (id, customer_id, ordered_at) VALUES (5000, NULL, now());
INSERT INTO order_items VALUES (1, (SELECT id FROM products WHERE code = 'KE-NYERI'), 0, 389);
INSERT INTO order_items VALUES (1, (SELECT id FROM products WHERE code = 'BR-SANTOS'), 1, 289);
UPDATE products SET price = -10 WHERE code = 'BR-SANTOS';
DELETE FROM customers WHERE email = 'jana.dvorakova96@example.cz';
DELETE FROM orders WHERE id = 1;
```

The last two fail for the same reason: rows in another table still point to them. That's the default behaviour (`NO ACTION`, which works like `RESTRICT`), and for customers it's what we want: a customer with orders can't just disappear. For an order it's different: its items mean nothing without it.

**Write it yourself:** change the foreign key `order_items.order_id` so that deleting an order deletes its items too (`ON DELETE CASCADE`). You can't edit a constraint, so drop it and add it again:

```sql
ALTER TABLE order_items
  DROP CONSTRAINT order_items_order_id_fkey,
  ADD CONSTRAINT order_items_order_id_fkey FOREIGN KEY (...) REFERENCES ... ON DELETE CASCADE;
```

Try it inside a transaction, so you can take it back. `ROLLBACK` undoes everything since `BEGIN` (more on transactions in DB-3):

```sql
BEGIN;
DELETE FROM orders WHERE id = 1;
SELECT count(*) FROM order_items WHERE order_id = 1;
ROLLBACK;
SELECT count(*) FROM order_items WHERE order_id = 1;
```

> **Why:** zod in the API checks what comes over HTTP. But data also gets written by scripts, migrations, another service, an admin in psql, or two requests at the same moment. Constraints are the last line of defence, and they hold for every writer. The usual choices for `ON DELETE`: `RESTRICT` when the child has a life of its own (an order of a customer), `CASCADE` when the child is part of the parent (an item of an order, a note of an inquiry), `SET NULL` when the link is optional.

## 6. A new required column on a table with data

The shop wants a status on every order. 🎯 What happens?

```sql
ALTER TABLE orders ADD COLUMN status text NOT NULL;
```

You have two options:

- **`DEFAULT`:** `ADD COLUMN status text NOT NULL DEFAULT 'new'`. It's one step, but every existing order gets the same value. Here that would be wrong: an order from 2025 isn't new.
- **Three steps:** add the column as nullable, fill it in for the existing rows (**backfill**), then make it `NOT NULL`.

**Write it yourself** with the three steps. The rule: orders placed before 25 November 2026 are `'delivered'`, later ones are `'new'`. At the end, add a `CHECK` that allows only those two values. 🎯 How many orders will be `'new'`?

```sql
SELECT status, count(*) FROM orders GROUP BY status ORDER BY status;
```

**Status history** (this is IA-5c on coffee). A new table keeps every change of an order's status:

```sql
CREATE TABLE order_status_history (
  id         serial PRIMARY KEY,
  order_id   int NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  status     text NOT NULL CHECK (status IN ('new', 'delivered')),
  changed_at timestamptz NOT NULL
);
```

The orders that already exist have no history, so the history would start empty and lie. **Write it yourself:** a backfill that gives every existing order one history row, with its current status and its `ordered_at` as the time. 🎯 How many rows will the history have?

> **Why:** a schema change on an empty table is easy. On a table with data, the old rows must make sense under the new rules. In IA-5c, Prisma will stop you with "Added the required column … without a default value". Then you'll know the options. A backfill goes into the migration's SQL file: `npx prisma migrate dev --create-only` creates the file, you add the `UPDATE` or `INSERT … SELECT`, and then you apply it.

## 7. On your own: tags

`product_tags` still has several values in one cell, and the products table doesn't have them at all. Model tags properly, with no hints this time:

1. Create the tables. A tag has a unique name, a product has many tags, and a tag belongs to many products.
2. Fill them from `order_lines_flat`. Postgres splits text into rows with `string_to_table(product_tags, ',')`. Try `SELECT string_to_table('espresso,filtr', ',');` first.
3. Write a query that lists the names of all products tagged `espresso`. 🎯 How many are there?

## 8. A backfill on a big table: locks and batches

In task 6 the `UPDATE` changed 1 000 rows in a moment. Here you try the same thing on a million rows, in **psql** (two windows), so you can see what a long `UPDATE` does to the rest of the app.

**Setup**, in the first psql window. `\timing on` makes psql print how long each statement took:

```sql
\timing on
CREATE TABLE big_orders AS
SELECT g AS id, now() - g * interval '1 minute' AS ordered_at, NULL::text AS status
FROM generate_series(1, 1000000) AS g;
ALTER TABLE big_orders ADD PRIMARY KEY (id);
```

**A. One big `UPDATE` locks the rows.** In window 1:

```sql
BEGIN;
UPDATE big_orders SET status = 'delivered';
```

Don't commit yet. That transaction now holds a lock on every row it changed, as a long migration would while it runs. Open a second psql window (`.\setup.cmd` again) and, as the app would, change one order:

```sql
UPDATE big_orders SET status = 'new' WHERE id = 5;
```

🎯 What happens in window 2? Then type `ROLLBACK;` in window 1 and watch window 2 again.

**B. Batches.** Back in window 1, run this several times (arrow up, Enter):

```sql
UPDATE big_orders SET status = 'delivered'
WHERE id IN (SELECT id FROM big_orders WHERE status IS NULL LIMIT 100000);
```

Each run changes at most 100 000 rows and commits right away, so it holds its locks for about a second. 🎯 How many runs until psql says `UPDATE 0`? In a real migration a script runs this loop for you.

Clean up: `DROP TABLE big_orders;`

> **Why:** on a big table, the risk of a backfill isn't that it fails halfway (one statement is all or nothing). It's that it locks the rows for minutes, and the running app waits. Batches keep each lock short. The same idea for indexes is `CREATE INDEX CONCURRENTLY`, which builds an index without blocking writes.

---

## At the end, answer me in English

Out loud, as if to a colleague on a call. For each answer, say **what** and then right away **why**. You can look at your notes.

1. What is normalisation, and what goes wrong in a table that stores the same fact many times?
2. How do you model a many-to-many relation, and where does data that belongs to the relation, like the quantity, go?
3. `products` has a price. Why does `order_items` store the price again?
4. The API already validates input with zod. Why add constraints in the database too?
5. You need a new required column on a table that already has rows. How do you add it?
6. **Growth:** the shop grows to 10 million orders. What would you watch out for in this schema and in its migrations?

Then write "DB-2 hotovo" and send me `notes.md`.
