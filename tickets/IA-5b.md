# IA-5b: The inquiry list as a table

**From:** tech lead
**You'll practise:** server-side sorting, TanStack Table, client state in Zustand, your first pull request

> Klára has dozens of inquiries now. She wants to sort them by name when somebody calls, and by status to see what's still waiting. She doesn't care about the service, so she'd like to hide it. On her laptop she wants more rows on the screen. And she doesn't want to set it up again every morning.

## What must hold

**API**

- **`GET /api/inquiries`** takes `sort` (`createdAt`, `name` or `status`) and `order` (`asc` or `desc`). Without them, the list is the same as today: newest first.
- **Anything else in `sort` or `order` gets 400.**
- **Rows with the same value** (the same name, the same status) go from the highest `id`, so pages never overlap.
- **Names are in Czech order:** Č right after C, Ch after H. The change is in a migration.

**Table**

- **The list is a `<table>`** with the columns Zákazník, Služba, Přijato, Poznámky and Stav. The customer's name links to the detail.
- **Zákazník, Přijato and Stav** can be sorted by clicking the header. Služba and Poznámky can't, and they have no button.
- **The first click** sorts ascending (A–Z, oldest first), the next click turns the direction. Sorting never switches off. Přijato is sorted from the newest at the start, so its first click turns it to the oldest.
- **The server sorts.** The table only shows the rows in the order they came.
- **The sorting is in the URL** (`?sort=name&order=asc`). A new sorting goes back to page 1 and keeps the search and the status. Nonsense in the URL never reaches the API.
- **The sorted column has `aria-sort`** on its `<th>`: `ascending` or `descending`.

**Klára's settings**

- **She can hide** Služba, Přijato, Poznámky and Stav. Zákazník always stays.
- **Row height:** Normální or Nízká.
- **Both survive a reload.** They aren't in the URL, because a link she sends to a colleague shouldn't change the colleague's table.

**Tests**

- E2E: Czech order by name, and 400 for a wrong `sort` and `order`.
- Web: a click on a header, the settings after a reload.

**`npm run build` in `web` passes.**

## Markup

The styles are ready in `InquiryPages.css`. This is HTML only, with no logic. `<main>` gets one more class, `wide`:

```tsx
<main className="inquiry-page wide">
```

The settings go between the filters and the list:

```tsx
<div className="table-preferences">
  <fieldset>
    <legend>Sloupce</legend>
    <label>
      <input type="checkbox" />
      Služba
    </label>
    {/* Přijato, Poznámky, Stav */}
  </fieldset>
  <div className="field">
    <label htmlFor="density">Výška řádků</label>
    <select id="density">
      <option value="normal">Normální</option>
      <option value="compact">Nízká</option>
    </select>
  </div>
</div>
```

The table replaces the `<ul>`. For low rows, `<table>` gets the class `compact`:

```tsx
<div className="table-scroll">
  <table className="compact">
    <thead>
      <tr>
        <th scope="col" aria-sort="ascending">
          <button type="button">Zákazník</button>
        </th>
        <th scope="col">Služba</th>
      </tr>
    </thead>
    <tbody>…</tbody>
  </table>
</div>
```

You don't write the arrows, the CSS adds them from `aria-sort`.

## What you know and what's new

**You know, you write it yourself:** a zod schema in `shared`, `orderBy` in Prisma, a migration with `--create-only`, `useSearchParams` with `.catch()`, params in the query key.

**Tests (our deal since IA-5):** you say what each test must check, I write it, you review it.

**New, with examples in [crash course 9](../course/09-tables-client-state.md):** a sort column from a list and collation (part 1), TanStack Table (part 2), where state lives and Zustand (part 3), a pull request (part 4).

## Steps

1. **Sorting in the API** (course, part 1). `sort` and `order` in the schema in `shared`, `orderBy` in the service. An old API test will break, because it calls `findAll` without them: tell me and I'll fix it. Try it in the browser: `/api/inquiries?sort=name&order=asc`, then `?sort=password`.
2. **Czech order** (course, part 1). Create an inquiry for "Čapek" and find it in the list sorted by name. Then make the empty migration in `api`, write the line into it, apply it and look again:
   ```powershell
   npx prisma migrate dev --create-only --name czech_name_order
   npm run db:migrate
   ```
3. **The table without sorting** (course, part 2). Install the libraries in the project root:
   ```powershell
   npm install -w web @tanstack/react-table@9.3.1 zustand@5.1.0
   ```
   Make a new component `InquiryTable.tsx` that gets the inquiries and draws the five columns. Put it into the page instead of the `<ul>`. Some old list tests will break: they look for `<li>`. Tell me and I'll fix them.
4. **Sorting in the table** (course, part 2). `sort` and `order` in `paramsSchema` and in `fetchInquiries`, the click on a header changes the URL, `aria-sort`.
5. **Klára's settings** (course, part 3). The store in `tablePreferencesStore.ts`, the settings in their own component `TablePreferences.tsx`, and the table reads them.
6. **Tests.** Tell me what each one must check.
7. **Click Kontrola** and answer the questions below.
8. **Pull request** (course, part 4). Before it, we do the short lab **GIT-1**. Then you push the branch, open a PR on GitHub and write the description. I review it like a colleague, you react, and then it's merged.

The exact library versions are there on purpose: they've been out for weeks. The newest ones are only a day or two old, and we don't want to be the first to find their bugs.

## Out of scope

Sorting by the number of notes, moving columns around, their width. Settings shared between computers: see question 3.

## At the end, answer me in English

1. The inquiries, the sorting and the hidden columns are kept in three different places. Which ones, and why not all in one?
2. TanStack Table can sort by itself. Why do we let the server do it?
3. **Growth:** Klára hides a column on her laptop and wants it hidden on her phone too. Where would you keep the settings then, and what would you have to add?

When Kontrola passes and the questions are done, write "IA-5b hotovo".
