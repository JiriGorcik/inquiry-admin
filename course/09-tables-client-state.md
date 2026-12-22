# Crash course 9: Tables, server-side sorting and client state

The list becomes a real table: the user sorts it by clicking a header and chooses what to see. Three things are new: sorting in the API, TanStack Table, and Zustand for the user's settings. The examples are on `Product`, as always.

## 1. Sorting in the API

The URL says which column and which direction: `/api/products?sort=name&order=asc`.

A column name can't be a parameter like `$1` (DB-4), so the rule from there applies: **names come only from your own list.** In zod that list is an enum:

```ts
export const productSortColumns = ['createdAt', 'name', 'price'] as const;

sort: z.enum(productSortColumns).default('createdAt'),
order: z.enum(['asc', 'desc']).default('desc'),
```

`?sort=password` gets 400 and never reaches Prisma.

In Prisma, the column is a key in `orderBy`. When the key is in a variable, write it in square brackets. It's plain JavaScript, called a **computed key**:

```ts
const sort = 'price';
{ [sort]: 'asc' }   // the same as { price: 'asc' }
{ sort: 'asc' }     // wrong: a key named "sort"
```

Keep `id` as the second sort key, as in IA-5. It matters more now: many products can have the same price, so without it their order isn't guaranteed.

### Czech names end up in the wrong place

Sorting text needs rules: is `č` after `c`, or after `z`? A set of these rules is called a **collation**. Our database runs in a small Linux image that compares letters by their number in the character table, and all letters with diacritics have higher numbers than `z`:

| Our database now | Czech order |
|---|---|
| Adam, Chalupa, Cibulka, Hájek, Zeman, **Čapek** | Adam, Cibulka, **Čapek**, Hájek, **Chalupa**, Zeman |

Postgres has the Czech rules too, under the name `cs-x-icu`. You set them for one column:

```sql
ALTER TABLE "Product" ALTER COLUMN "name" SET DATA TYPE TEXT COLLATE "cs-x-icu";
```

`schema.prisma` has no way to write a collation, so the schema doesn't change. You create an empty migration with `--create-only` and write the line into it, as in IA-5c. Prisma doesn't mind: the next `migrate dev` doesn't try to undo it (tried).

**On the interview:** *"The sort column comes from a whitelist, because an identifier can't be a query parameter. The sort always ends with a unique column, and text columns need the right collation, otherwise Czech names sort after Z."*

---

## 2. TanStack Table

TanStack Table is **headless**: it has no look and draws nothing. It keeps track of the columns, the sorting and what's hidden, and you write the `<table>` yourself. That's why it fits any design.

We use **version 9**. Most tutorials and AI answers still show version 8, where the hook is called `useReactTable`. In version 9 it's `useTable`, and you list the features you want.

**Features and columns** go outside the component:

```tsx
import {
  columnVisibilityFeature,
  createColumnHelper,
  rowSortingFeature,
  tableFeatures,
} from '@tanstack/react-table';

const features = tableFeatures({ rowSortingFeature, columnVisibilityFeature });
const helper = createColumnHelper<typeof features, Product>();

const columns = helper.columns([
  helper.accessor('name', {
    header: 'Name',
    cell: ({ row }) => <Link to={`/products/${row.original.id}`}>{row.original.name}</Link>,
  }),
  helper.accessor('price', {
    header: 'Price',
    cell: (info) => `${info.getValue()} Kč`,
  }),
  helper.accessor('code', { header: 'Code', enableSorting: false }),
]);
```

- **`accessor('price', …)`** says which field the column reads. The field name is also the column's `id`.
- **`header`** is the text in the header, **`cell`** is what to draw. Without `cell`, it prints the value.
- **`info.getValue()`** is the value of this cell, **`row.original`** is the whole product.
- **`enableSorting: false`** means this column can't be sorted.
- **Outside the component**, because inside it a new array would be created on every render, and the table would calculate everything again.

**The table:**

```tsx
const ProductTable = ({ products, sort, order, onSortChange }: ProductTableProps) => {
  const sorting: SortingState = [{ id: sort, desc: order === 'desc' }];

  const table = useTable({
    features,
    columns,
    data: products,
    state: { sorting },
    manualSorting: true,
    enableSortingRemoval: false,
    enableMultiSort: false,
    onSortingChange: (updater) => {
      const [next] = functionalUpdate(updater, sorting);
      if (next) onSortChange(next.id, next.desc ? 'desc' : 'asc');
    },
  });
```

- **`state: { sorting }`**: the table doesn't remember the sorting, you give it. Here it comes from the URL. It's the same idea as `value` and `onChange` on an input.
- **`manualSorting: true`**: "the rows are already sorted, don't touch them". Without it, the table would sort too, but it has only the 20 rows of this page.
- **`onSortingChange`** is called after a click on a header. The table sends either a new value or a function that makes it from the old one, exactly like `setState`. `functionalUpdate` handles both.
- **`enableSortingRemoval: false`**: by default, the third click turns sorting off. We only switch the direction.
- **`enableMultiSort: false`**: sorting by several columns at once is off.

**Drawing it:**

```tsx
<thead>
  {table.getHeaderGroups().map((group) => (
    <tr key={group.id}>
      {group.headers.map((header) => (
        <th key={header.id} scope="col">
          <button type="button" onClick={header.column.getToggleSortingHandler()}>
            <table.FlexRender header={header} />
          </button>
        </th>
      ))}
    </tr>
  ))}
</thead>
<tbody>
  {table.getRowModel().rows.map((row) => (
    <tr key={row.id}>
      {row.getVisibleCells().map((cell) => (
        <td key={cell.id}>
          <table.FlexRender cell={cell} />
        </td>
      ))}
    </tr>
  ))}
</tbody>
```

- **Header groups** are rows of headers. Bigger tables can have more of them, ours has one.
- **`FlexRender`** draws what you wrote in `header` or `cell`, text or JSX.
- **`header.column.getCanSort()`** says if the column can be sorted, **`getIsSorted()`** returns `'asc'`, `'desc'` or `false`.
- **`getVisibleCells()`** skips hidden columns. `getAllCells()` doesn't.

**Screen readers** can't see an arrow. The attribute `aria-sort="ascending"` or `"descending"` on the `<th>` tells them how the table is sorted. The arrow in our CSS is drawn from the same attribute, so they can't disagree.

**Why a separate component:** the page has early returns (`if (isPending) return …`), and a hook can never be called after one. React needs the same hooks in the same order on every render. A component that gets finished data has no such problem.

**On the interview:** *"TanStack Table is headless, so it gives me state and logic and I own the markup. With server-side pagination I turn on manual sorting, keep the sort in the URL and make it part of the query key."*

---

## 3. Where state lives

"State" is anything the screen remembers. The most useful question is **who else needs it**:

| State | Example | Where | Why there |
|---|---|---|---|
| Server state | inquiries | TanStack Query | the truth is in the database, the web has only a copy |
| URL state | filter, page, sorting | the address | reload, Back and a shared link must keep it |
| Client state, shared | hidden columns, row height | Zustand | several components need it, and it's only this user's |
| Local state | an open menu | `useState` | only one component needs it |

If you put the inquiries into Zustand too, you'd have two copies and you'd have to keep them in sync yourself. That's the most common mistake with these libraries.

**What about React context?** It passes a value down the tree, but it doesn't choose who re-renders: when the value changes, every component that reads the context renders again. It's good for things that rarely change, like the signed-in user.

**And Redux?** It does the same job as Zustand with more rules: actions, reducers, one big store. You'll meet Redux Toolkit in older and bigger applications.

### Zustand

A **store** is an object with values and functions that change them. It lives outside components, and it needs no provider:

```ts
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type CatalogState = {
  view: 'grid' | 'list';
  favourites: Record<string, boolean>;
  setView: (view: 'grid' | 'list') => void;
  toggleFavourite: (code: string) => void;
};

export const useCatalogSettings = create<CatalogState>()(
  persist(
    (set) => ({
      view: 'grid',
      favourites: {},
      setView: (view) => set({ view }),
      toggleFavourite: (code) =>
        set((state) => ({
          favourites: { ...state.favourites, [code]: !state.favourites[code] },
        })),
    }),
    { name: 'catalog-settings' },
  ),
);
```

- **`set({ view })`** changes only `view`, the rest stays. But it merges only the first level, so for the object inside you copy the old one with `...`.
- **`set((state) => …)`** is for when the new value depends on the old one.
- **`persist`** saves the store to **localStorage**, a small storage in the browser that survives a reload. `name` is the key it's saved under.
- **`create<CatalogState>()(…)`**: the empty brackets look odd, but TypeScript needs them for `persist`.

In a component, you take only what you need:

```tsx
const view = useCatalogSettings((state) => state.view);
const setView = useCatalogSettings((state) => state.setView);
```

The function that picks a value is called a **selector**. The component renders again only when that value changes.

**Honestly:** for one page, `useState` and a few lines with localStorage would be enough. Here you learn Zustand on something small, because companies use it, and because it pays off when a second page needs the same settings.

**On the interview:** *"I split state by who owns it: server data stays in Query, anything a link should carry goes to the URL, and only real client state goes to a store. I pick values with selectors so components re-render only when their part changes."*

---

## 4. Your first pull request

A **pull request** (PR) asks: "please take my branch into `main`". The team reads the changes and writes comments, and the branch is merged only after someone approves. At most companies, it's the only way into `main`.

The description matters, because the reviewer wasn't there when you wrote the code:

```md
## What
The product list is a table with server-side sorting by name, price and date.

## Why
The shop has 400 products and people couldn't find the cheapest ones.

## How to test
1. Open /products and click "Price".
2. Reload the page, the sorting stays.

## Notes
The migration changes the collation of `name`, so Czech letters sort correctly.
```

Keep it short. **What** and **why** are more useful than a list of changed files, because GitHub shows the files itself.
