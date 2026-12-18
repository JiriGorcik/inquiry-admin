# Lab DB-3: Two users, one row

In step 4 of IA-5c, a status change writes two things: the new status on the inquiry and a row in the history. Two problems wait there. If the second write fails, the first one must not stay. And if Klára clicks "done" twice, or two people change the same inquiry at once, the history must not get two rows. This lab shows both on plain SQL first. Interviews for medior roles ask about transactions, race conditions and locks often.

- **Where:** a separate database, `concurrency_lab`, with the coffee shop from DB-2: products with stock, orders with a status and a status history. The app and your dev data don't change.
- **What you write yourself:** one transaction in task 1, the fix in task 4, and both queries in task 7. The rest is guided.

## Setup

1. The database must be running. In the `inquiry-admin` folder, run `docker compose up -d`.
2. In this folder, run `.\setup.cmd`. It creates the database and loads the data.
3. **Open two terminals** and run `.\psql.cmd` in each. They are two separate connections, like two users of the app. In the first one type `\set PROMPT1 'A%R%x%# '`, in the second `\set PROMPT1 'B%R%x%# '`, so you always know which is which. The prompt also shows the state of your transaction: `A=#` none open, `A=*#` inside a transaction, `A=!#` inside a failed one (every command is ignored until `ROLLBACK`), and a `-` instead of `=` means psql is still waiting for the `;` that ends your command.

Use psql for this lab, not DataGrip. Two psql windows are surely two separate connections, and psql prints exactly what this lab asks about (`UPDATE 0`, or `ROLLBACK` after a `COMMIT`). DataGrip has its own transaction settings (Auto/Manual) and may share one connection between consoles, which would hide the whole effect.

To start again, run `.\setup.cmd` (close both psql windows first, otherwise the database can't be dropped).

## Lab rule: predict first

As in DB-1 and DB-2: before every 🎯, write one sentence in `notes.md` with what you expect, then run it and write what really happened. When a step says **A:** or **B:**, type it in that window. The order of the steps matters.

---

## 1. All or nothing

An order changes from `new` to `paid`. Two writes: the status, and a history row. The second one has a typo (`payed`), so the `CHECK` on the history table stops it.

**1a. Without a transaction.** In A:

```sql
UPDATE orders SET status = 'paid', updated_at = now() WHERE id = 1;
INSERT INTO order_status_history (order_id, status, changed_at) VALUES (1, 'payed', now());
```

🎯 What is the status of order 1 now, and what does its history say?

```sql
SELECT status FROM orders WHERE id = 1;
SELECT status, changed_at FROM order_status_history WHERE order_id = 1 ORDER BY id;
```

**1b. In a transaction.** The same on order 2, in A:

```sql
BEGIN;
UPDATE orders SET status = 'paid', updated_at = now() WHERE id = 2;
INSERT INTO order_status_history (order_id, status, changed_at) VALUES (2, 'payed', now());
SELECT status FROM orders WHERE id = 2;
```

The `SELECT` fails too. 🎯 Read its error. Why does a plain `SELECT` fail? Then type `COMMIT;` and read what psql answers. 🎯 What is the status of order 2 now?

**Write it yourself:** the correct change of order 2 from `new` to `paid`, in one transaction with its history row. Check both tables afterwards.

> **Why:** a transaction is **atomic**: all its writes happen, or none do. After an error, Postgres refuses every further command in that transaction, and `COMMIT` turns into `ROLLBACK`, so a half-done change can't be saved by mistake. In IA-5c this is `this.prisma.$transaction(async (tx) => { … })`: when anything inside throws, Prisma sends `ROLLBACK`.

## 2. What the other user sees

**A:**

```sql
BEGIN;
UPDATE orders SET status = 'shipped', updated_at = now() WHERE id = 7;
```

Don't commit yet. **B:**

```sql
SELECT status FROM orders WHERE id = 7;
```

🎯 Does B see `shipped`?

**B:**

```sql
UPDATE orders SET updated_at = now() WHERE id = 7;
```

🎯 What happens in B? Then **A:** `ROLLBACK;` and watch B.

> **Why:** other connections never see changes that aren't committed yet (no "dirty reads" in Postgres). Reading never waits. But a second **write** to the same row waits until the first transaction ends: the first one holds a **row lock** until `COMMIT` or `ROLLBACK`. You saw this in DB-2 task 8. Keep it in mind: the waiting is what makes the fixes in tasks 3 and 4 work.

## 3. The last bag of coffee

`KE-NYERI` has `stock = 1`. Two customers buy it at the same moment. The app code does what a lot of code does: read the stock, check it's more than zero, write back the new number.

| Step | A | B |
|---|---|---|
| 1 | `SELECT stock FROM products WHERE code = 'KE-NYERI';` | |
| 2 | | `SELECT stock FROM products WHERE code = 'KE-NYERI';` |
| 3 | `UPDATE products SET stock = 0 WHERE code = 'KE-NYERI';` | |
| 4 | | `UPDATE products SET stock = 0 WHERE code = 'KE-NYERI';` |

Both saw `1`, both computed `1 - 1 = 0`, both wrote `0`. 🎯 How many bags did the shop sell, and how many did it have? This is a **lost update**: the second write silently overwrote the first one, based on a number that was already old.

Put the bag back: `UPDATE products SET stock = 1 WHERE code = 'KE-NYERI';`

**Fix 1: let the database do the math, with a condition.**

| Step | A | B |
|---|---|---|
| 1 | `BEGIN;` | |
| 2 | `UPDATE products SET stock = stock - 1 WHERE code = 'KE-NYERI' AND stock > 0;` | |
| 3 | | `UPDATE products SET stock = stock - 1 WHERE code = 'KE-NYERI' AND stock > 0;` |
| 4 | `COMMIT;` | |

🎯 What does B do at step 3, and what does it print after step 4? Look at the number after `UPDATE`.

Put the bag back again.

**Fix 2: lock the row when you read it.** `FOR UPDATE` takes the same lock as an `UPDATE` would:

| Step | A | B |
|---|---|---|
| 1 | `BEGIN;` | |
| 2 | `SELECT stock FROM products WHERE code = 'KE-NYERI' FOR UPDATE;` | |
| 3 | | `BEGIN;` |
| 4 | | `SELECT stock FROM products WHERE code = 'KE-NYERI' FOR UPDATE;` |
| 5 | `UPDATE products SET stock = 0 WHERE code = 'KE-NYERI';` | |
| 6 | `COMMIT;` | |
| 7 | | `ROLLBACK;` |

🎯 What does B's `SELECT` return after step 6, and so what would B's app code tell the customer?

> **Why:** the bug is "read, decide in code, write back". Between the read and the write, someone else can change the row. Fix 1 is the usual choice: one statement that checks and changes at once. When B's `UPDATE` waits for A's lock, Postgres checks the `WHERE` again on the new row after A commits, finds `stock = 0`, and changes nothing. `UPDATE 0` tells the app "sold out". Fix 2 (`SELECT … FOR UPDATE`, a **pessimistic lock**) is for cases where the decision needs more than one `WHERE` can express.

## 4. The double click

Back to IA-5c. The rule from your brief: changing to the same status writes nothing. The obvious code: read the status, and if it's different, update it and add a history row. Klára double-clicks "paid" on order 3, and the two requests run at the same moment, each in its own transaction:

| Step | A | B |
|---|---|---|
| 1 | `BEGIN;` | |
| 2 | `SELECT status FROM orders WHERE id = 3;` | |
| 3 | | `BEGIN;` |
| 4 | | `SELECT status FROM orders WHERE id = 3;` |
| 5 | `UPDATE orders SET status = 'paid', updated_at = now() WHERE id = 3;` | |
| 6 | `INSERT INTO order_status_history (order_id, status, changed_at) VALUES (3, 'paid', now());` | |
| 7 | | `UPDATE orders SET status = 'paid', updated_at = now() WHERE id = 3;` |
| 8 | `COMMIT;` | |
| 9 | | `INSERT INTO order_status_history (order_id, status, changed_at) VALUES (3, 'paid', now());` |
| 10 | | `COMMIT;` |

Both saw `new` at steps 2 and 4, so both decided "it's different, write". 🎯 How many `paid` rows does order 3 have in its history?

```sql
SELECT status, changed_at FROM order_status_history WHERE order_id = 3 ORDER BY id;
```

Both requests were in a transaction, and it still happened. A transaction makes your writes all-or-nothing. It doesn't stop another transaction from reading the same old value at the same time.

**Write it yourself:** the fix, on order 5 (status `new`). Change the `UPDATE` so that it only changes the row when the status is really different, the same idea as `stock > 0` in task 3. Run it in both windows like this:

| Step | A | B |
|---|---|---|
| 1 | `BEGIN;` | |
| 2 | your `UPDATE` | |
| 3 | | `BEGIN;` |
| 4 | | your `UPDATE` |
| 5 | `COMMIT;` | |
| 6 | | `COMMIT;` |

🎯 What number does each window print after `UPDATE`? Only a window that printed `UPDATE 1` would go on to insert the history row, so add it there yourself before that window's `COMMIT`.

**One more way: a stricter isolation level.** Order 4 is `new`. This time both transactions start with `BEGIN ISOLATION LEVEL REPEATABLE READ;`

| Step | A | B |
|---|---|---|
| 1 | `BEGIN ISOLATION LEVEL REPEATABLE READ;` | |
| 2 | `SELECT status FROM orders WHERE id = 4;` | |
| 3 | | `BEGIN ISOLATION LEVEL REPEATABLE READ;` |
| 4 | | `SELECT status FROM orders WHERE id = 4;` |
| 5 | `UPDATE orders SET status = 'paid', updated_at = now() WHERE id = 4;` | |
| 6 | | `UPDATE orders SET status = 'paid', updated_at = now() WHERE id = 4;` |
| 7 | `COMMIT;` | |
| 8 | | `ROLLBACK;` |

🎯 What happens in B after step 7?

> **Why:** a transaction alone doesn't prevent a race. Three fixes, from the most common: a **conditional write** that checks and changes in one statement (`WHERE status <> 'paid'`, then look at how many rows changed); a **row lock** (`SELECT … FOR UPDATE`) before you decide; or a **stricter isolation level**, where Postgres refuses the second transaction with "could not serialize access", and the app must catch that error and **retry** the whole transaction.

## 5. Isolation levels

The default level in Postgres is **READ COMMITTED**: each statement sees everything committed before it started. Watch what that means inside one transaction. `GT-ANTIGUA` has `stock = 12`.

| Step | A | B |
|---|---|---|
| 1 | `BEGIN;` | |
| 2 | `SELECT stock FROM products WHERE code = 'GT-ANTIGUA';` | |
| 3 | | `UPDATE products SET stock = 30 WHERE code = 'GT-ANTIGUA';` |
| 4 | `SELECT stock FROM products WHERE code = 'GT-ANTIGUA';` | |
| 5 | `COMMIT;` | |

🎯 Do A's two `SELECT`s return the same number?

Now the same with **REPEATABLE READ**:

| Step | A | B |
|---|---|---|
| 1 | `BEGIN ISOLATION LEVEL REPEATABLE READ;` | |
| 2 | `SELECT stock FROM products WHERE code = 'GT-ANTIGUA';` | |
| 3 | | `UPDATE products SET stock = 50 WHERE code = 'GT-ANTIGUA';` |
| 4 | `SELECT stock FROM products WHERE code = 'GT-ANTIGUA';` | |
| 5 | `UPDATE products SET stock = stock - 1 WHERE code = 'GT-ANTIGUA';` | |
| 6 | `ROLLBACK;` | |

🎯 What does A's second `SELECT` return? And what happens at step 5?

> **Why:** under REPEATABLE READ, a transaction works on a **snapshot** taken at its first statement: it keeps seeing the data as it was then. That's useful for a report that must add up. But when it tries to change a row someone else already changed, Postgres can't pretend the other change didn't happen, so it fails, and the app retries. **SERIALIZABLE** goes one step further and also catches races where the two transactions write different rows. The stricter the level, the more errors to retry. Most apps stay on READ COMMITTED and use conditional writes or `FOR UPDATE` where it matters.

## 6. Deadlock

Two transactions, each needs two rows, and they take them in the opposite order:

| Step | A | B |
|---|---|---|
| 1 | `BEGIN;` | |
| 2 | `UPDATE products SET stock = stock + 1 WHERE code = 'BR-SANTOS';` | |
| 3 | | `BEGIN;` |
| 4 | | `UPDATE products SET stock = stock + 1 WHERE code = 'ET-YIRGA';` |
| 5 | `UPDATE products SET stock = stock + 1 WHERE code = 'ET-YIRGA';` | |
| 6 | | `UPDATE products SET stock = stock + 1 WHERE code = 'BR-SANTOS';` |

🎯 What happens at step 5, and what about a second after step 6? Then `ROLLBACK;` in both windows.

> **Why:** A waits for B and B waits for A, so neither could ever finish. Postgres checks for this after a second of waiting, kills one of them with `deadlock detected`, and the other goes on. The usual cure is to always lock rows in the same order (for example by `id`), and to keep transactions short.

## 7. On your own: check the history

No hints this time. Write each query yourself:

1. Orders that have **no** history row at all. 🎯 First predict: if you count with `count(*)` instead of counting a column of the history table, what will your query return, and why?
2. Orders that have **more than one** `paid` row in their history. 🎯 Which order do you expect, and why?

---

## At the end, answer me in English

Out loud, as if to a colleague on a call. For each answer, say **what** and then right away **why**. You can look at your notes.

1. What is a transaction, and what happens to its writes when one statement inside fails?
2. Two requests read the stock, subtract one in code, and write it back. What goes wrong, and how do you fix it?
3. Klára double-clicks "paid". The code runs in a transaction, and the history still gets two rows. Why, and what would you change?
4. What's the difference between READ COMMITTED and REPEATABLE READ, and what must the app do when it uses the stricter one?
5. What is a deadlock, and how do you avoid it?
6. **Growth:** a flash sale, 500 people try to buy the last 20 bags in the same second. What would you watch out for?

Then write "DB-3 hotovo" and send me `notes.md`.
