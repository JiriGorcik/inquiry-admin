# IA-5c: Klára's notes and the status history

**From:** tech lead
**You'll practise:** relations in Prisma, a migration over existing rows, a transaction, N+1, writing tests first

> Klára phones customers and then forgets what they agreed. She wants short notes on each inquiry. She also wants to see when an inquiry was marked as done, and when it went back to new. In the list she wants to see at a glance which inquiries already have notes.

## What must hold

**Database**

- **Two new tables:** notes and status changes (the history). Each row belongs to one inquiry. When the inquiry is deleted, its notes and history go with it.
- **Both foreign keys have an index.** Postgres doesn't create one for a foreign key by itself (DB-2, question 6).
- **The inquiry gets `updatedAt`,** required, filled in by Prisma on every change. Existing inquiries get their `createdAt` as the value.
- **Every inquiry has at least one history row,** the old ones too. The backfill is part of the migration, not a separate script.

**API**

- **`GET /api/inquiries/:id`** also returns `notes` and `statusChanges`, both newest first. A note is `{ id, text, createdAt }`, a history row is `{ id, status, changedAt }`.
- **A new inquiry** starts its history with one row: `new`.
- **`PATCH /api/inquiries/:id`** with a different status changes it and adds a history row, both in **one transaction**. If either write fails, nothing changes. The same status as now writes nothing and returns 200.
- **`POST /api/inquiries/:id/notes`** with `{ text }` returns 201 and `{ note }`. The text is trimmed and must be 1 to 2 000 characters long, otherwise 400. An unknown inquiry gets 404.
- **`GET /api/inquiries`** has `noteCount` on every row, with no extra query per row (no N+1).

**Web**

- **The detail** shows the status history and the notes, both newest first, and a form for a new note. After saving, the note appears and the field empties. An empty note isn't sent.
- **The list** shows the number of notes on every row.
- **`npm run build` in `web` passes.**

**Tests**

- **`updateStatus` is written test-first:** history on a change, nothing on the same status, 404 with no write.
- **E2E for the notes:** 201, 400 and 404.

**Texts** (the check finds the elements by them):

| Element | Text |
|---|---|
| history heading | Historie stavu |
| history row | Nová · 3. 11. 2026 (status label · date) |
| notes heading | Poznámky |
| note field (`<label>`) | Nová poznámka |
| button | Přidat poznámku |
| no notes yet | Zatím žádné poznámky |
| validation messages | Napiš text poznámky, Poznámka je moc dlouhá |
| list row | … · Poznámky: 3 |

## Detail markup

The styles are ready in `InquiryPages.css`. This is HTML only, with no logic. Put it in `InquiryDetailPage` under the status button and connect it:

```tsx
<section aria-labelledby="history-heading">
  <h2 id="history-heading">Historie stavu</h2>
  <ol className="history">
    <li>Vyřízená · 5. 11. 2026</li>
  </ol>
</section>

<section aria-labelledby="notes-heading">
  <h2 id="notes-heading">Poznámky</h2>
  <form className="note-form" noValidate>
    <label htmlFor="note">Nová poznámka</label>
    <textarea id="note" />
    <span className="error">Napiš text poznámky</span>
    <button>Přidat poznámku</button>
  </form>
  <ul className="notes">
    <li>
      <p>Volala, chce dub.</p>
      <span className="meta">4. 11. 2026</span>
    </li>
  </ul>
</section>
```

## What you know and what's new

**You know, you write it yourself:** a controller route, a zod schema in `shared`, a form with react-hook-form, a mutation and cache invalidation. From DB-2: 1:N, foreign keys, `ON DELETE CASCADE`, the three-step backfill, the history table.

**Tests (our deal since IA-5):** you say what each test must check, I write it, you review it.

**New, with examples in [crash course 8](../course/08-relations-transactions-n-plus-one.md):** relations and a hand-edited migration in Prisma, `$transaction` with a callback, N+1 and the query log, test-first. Read the course before you start.

**Before step 4** we do the short lab **DB-3** (two users change the same row at once). It's the base for the transaction.

## Steps

1. **Schema and migration** (course, part 1). Add the two models and `updatedAt` to `schema.prisma`, then in `api`:
   ```powershell
   npx prisma migrate dev --create-only --name notes_and_status_history
   ```
   Read the warning Prisma prints, then edit the generated `migration.sql`: the three steps for `updatedAt` and the history backfill. Apply it with `npm run db:migrate`. In DataGrip, check that every inquiry has one history row and no `updatedAt` is empty.
2. **Detail and a new inquiry** (course, part 1). The types in `shared`, notes and history in `findOne`, the first history row in `createInquiry`. When `web/src/test/fixtures.ts` stops compiling, tell me and I'll fix it: it's my file.
3. **Notes in the API.** The schema in `shared`, the route, 404 for an unknown inquiry. E2E tests: 201 with the trimmed text, 400, 404.
4. **Status change** (course, parts 2 and 4), after DB-3. **The three tests for `updateStatus` come first:** you say what each one checks, I write them, you watch them fail, then you write the code until they pass. They're e2e tests, because a mock can't show two requests at once. The old `updateStatus` unit tests are gone.
5. **The note count, N+1 on purpose** (course, part 3). Turn on the query log and write `noteCount` with a loop first: one count per row. Count the queries for one list request. Then rewrite it with `_count` and count again. Tell me both numbers, then turn the log off.
6. **Web.** Detail with the history and notes, the note form, the count in the list. One old detail test breaks because the response has a new shape. Tell me and I'll name the fix.
7. **Click through it.** Add notes, change the status back and forth, look at the history and the list.

## Out of scope

Editing and deleting notes. Who wrote a note: that comes with login in IA-6.

## At the end, answer me in English

Out loud, as if to a colleague on a call. For each answer, say **what** and then right away **why**. You don't need to look at the code.

1. Prisma refused to add `updatedAt` on its own. Why, and what did you do instead?
2. Why do the status change and the history row go into one transaction? What could happen without it?
3. What is N+1, how did you see it here, and how did you fix it?
4. The `updateStatus` tests existed before the code. What did that change for you?
5. **Growth:** Klára and a colleague click "Označit jako vyřízenou" on the same inquiry at the same moment. What ends up in the history, and how would you stop a duplicate row?

Then click **Kontrola**. When it passes, write "IA-5c hotovo".
