# DB-3: my notes

For every 🎯, first your guess, then what really happened.

## 1. All or nothing

- 1a guess / result:
- 1b why the `SELECT` fails, guess / result:
- 1b what `COMMIT` did, guess / result:
- My transaction for order 2:

## 2. What the other user sees

- Does B see `shipped`, guess / result:
- B's `UPDATE`, guess / result:

## 3. The last bag of coffee

- Lost update, guess / result:
- Fix 1, B at step 3 and after step 4, guess / result:
- Fix 2, B's `SELECT` after step 6, guess / result:

## 4. The double click

- How many `paid` rows for order 3, guess / result:
- My `UPDATE` for order 5:
- Numbers after `UPDATE` in A and B, guess / result:
- REPEATABLE READ, B after step 7, guess / result:

## 5. Isolation levels

- READ COMMITTED, same number twice? guess / result:
- REPEATABLE READ, second `SELECT` and step 5, guess / result:

## 6. Deadlock

- Step 5 and after step 6, guess / result:

## 7. On your own

- Orders with no history, `count(*)` prediction:
- My query:
- Orders with more than one `paid` row, prediction:
- My query:
