# Rychlokurz 6: Dlouhé seznamy, stav v adrese a indexy

Seznam v IA-3 stáhl všechno najednou. U stovek řádků se to dělá jinak: server vrátí jen jednu stránku a filtruje sám. Nové jsou tři věci: query parametry a stránkování v API, index v databázi a stav obrazovky v adrese. Ukázky jsou zase na `Product`.

## 1. API: parametry, filtr a stránka

**Query parametry** jsou část adresy za otazníkem: `/api/products?q=stul&page=2`. Chodí **vždycky jako text**, takže číslo musíš převést. V zod to dělá `z.coerce`:

```ts
export const listProductsSchema = z.object({
  q: z.string().trim().optional(),
  visibility: z.enum(['public', 'hidden']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});
export type ListProductsQuery = z.infer<typeof listProductsSchema>;

@Get()
listProducts(@Query({ schema: listProductsSchema }) query: ListProductsQuery) {
  return this.productsService.findAll(query);
}
```

- **`z.coerce.number()`** udělá z `'2'` číslo 2. Z `'abc'` je `NaN` a zod vrátí 400.
- **`.default(1)`** se použije, když parametr chybí. Po validaci je tedy vždycky vyplněný.
- **`.max(50)`** je důležitá pojistka: bez ní si kdokoli řekne o `pageSize=1000000` a zahltí server.
- **Prázdný text není totéž jako chybějící parametr.** `?visibility=` pošle `''`, a to není žádná z povolených hodnot, takže 400. Když filtr není vybraný, parametr z adresy úplně vynech.

**Filtr a stránka v Prismě:**

```ts
const where: Prisma.ProductWhereInput = {
  visibility, // undefined znamená „nefiltruj podle tohohle pole“
  ...(q && {
    OR: [
      { name: { contains: q, mode: 'insensitive' } },
      { code: { contains: q, mode: 'insensitive' } },
    ],
  }),
};

const [products, total] = await this.prisma.$transaction([
  this.prisma.product.findMany({
    where,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    skip: (page - 1) * pageSize, // kolik řádků přeskočit
    take: pageSize,              // kolik jich vrátit
  }),
  this.prisma.product.count({ where }), // stejný filtr, jinak nesedí počet stránek
]);
```

- **`where`** je obyčejný objekt, takže ho použiješ v obou dotazech.
- **`...(q && { OR: … })`:** když je `q` prázdné, nerozbalí se nic a nehledá se.
- **`$transaction([...])`** pošle oba dotazy v jedné transakci a vrátí oba výsledky.
- **`id` v řazení** rozhoduje u řádků se stejným časem. Bez něj databáze jejich pořadí nezaručuje a při přechodu na další stránku se řádek může zopakovat nebo ztratit.

**Offset, nebo kurzor:** `skip` je stránkování offsetem. Je jednoduché a umí „Strana 2 z 3“. Na hlubokých stránkách je ale pomalé, protože databáze všechny přeskočené řádky projde (čísla jsou v části 2). Nekonečné seznamy proto používají kurzor: „dej mi dalších 20 za tímhle id“. Pro admin s pár stovkami řádků je offset správná volba.

**On the interview:** *"Query params arrive as strings, so I coerce and validate them at the boundary and cap the page size. The list returns the page plus the total for the same filter, and the sort has a unique tie-breaker so pages don't overlap."*

---

## 2. Index: ať databáze nečte celou tabulku

Bez indexu databáze projde všechny řádky, vyfiltruje je a seřadí, i když vrací jen dvacet. Index je seřazený pomocný seznam, jako rejstřík na konci knihy: databáze v něm skočí rovnou na správné místo.

```prisma
model Product {
  // ...
  @@index([visibility, createdAt(sort: Desc), id(sort: Desc)])
}
```

**Pořadí sloupců rozhoduje.** Nejdřív sloupec, podle kterého filtruješ na přesnou hodnotu, pak ty, podle kterých řadíš. Tenhle index pomůže seznamu filtrovanému podle `visibility`. Seznamu bez filtru ne, ten potřebuje index, který začíná na `createdAt`.

Změřeno na 200 000 produktech v Postgresu 17, prvních 20 řádků:

| Dotaz | Bez indexu | S indexem |
|---|---|---|
| filtr podle `visibility`, od nejnovějšího | 15,6 ms | 0,09 ms |
| bez filtru, od nejnovějšího | 19,7 ms | 0,10 ms |
| bez filtru, přeskočit 150 000 řádků | neměřeno | 65,5 ms |
| `name` obsahuje text, kdekoli v něm | neměřeno | 51,7 ms (index se nepoužil) |

- **Hluboká stránka** je pomalá i s indexem. To je ta cena offsetu z části 1.
- **Hledání „obsahuje“** běžný index použít neumí, protože text nezačíná od kraje. Ve velkých tabulkách se na to používá rozšíření `pg_trgm` nebo fulltext. Tady ho nepotřebuješ.
- **Index něco stojí:** místo na disku a práci při každém uložení a změně, protože se musí upravit taky. Proto se neindexuje všechno, jen to, podle čeho se opravdu hledá.
- Jestli se index použil, ukáže `EXPLAIN ANALYZE` před dotazem: `Index Scan` ano, `Seq Scan` ne.

Na malé tabulce rozdíl neuvidíš: pár řádků přečte databáze rychleji rovnou. Index přidáváš pro chvíli, kdy jich budou tisíce.

**On the interview:** *"I index for the query: equality columns first, then the sort columns. It turns a full scan and a sort into reading the first twenty entries. The cost is slower writes and extra storage, so I only index what the app really filters and sorts by."*

---

## 3. Web: stav v adrese a plynulé stránkování

Filtr v `useState` zmizí po obnovení stránky a nejde poslat odkazem. Proto ho drž **v adrese** a nikde jinde. V React Routeru na to je `useSearchParams`, které funguje skoro jako `useState`:

```tsx
const [searchParams, setSearchParams] = useSearchParams();

searchParams.get('page');            // '2' nebo null, vždycky text
setSearchParams({ q: 'stul', page: '2' }); // změní adresu a stránku překreslí
```

Adresu může uživatel přepsat na cokoli, je to tedy neověřený vstup. Ověří ho zod. Na rozdíl od API ale nechceš chybu, ale rozumnou náhradu. Na to je **`.catch()`**:

```tsx
const paramsSchema = z.object({
  q: z.string().trim().catch(''),
  visibility: z.enum(['public', 'hidden']).optional().catch(undefined),
  page: z.coerce.number().int().min(1).catch(1), // 'abc' i chybějící → 1
});

const params = paramsSchema.parse(Object.fromEntries(searchParams));
```

**Data.** Parametry patří do klíče, protože každá kombinace je jiný výsledek:

```tsx
useQuery({
  queryKey: ['products', params],
  queryFn: () => fetchProducts(params),
  placeholderData: keepPreviousData, // import z @tanstack/react-query
});
```

- **Změna klíče = nový požadavek.** Stránku, kterou už uživatel viděl, ukáže Query hned z cache.
- **`['products', …]`** má pořád stejný začátek, takže `invalidateQueries({ queryKey: ['products'] })` obnoví všechny stránky.
- **`keepPreviousData`:** nový klíč nemá data, takže by `isPending` ukázalo „Načítám…“ a seznam by problikl. S tímhle zůstanou staré řádky, dokud nové nedorazí. Mezitím je `isPlaceholderData` `true`, čehož využiješ na zablokování tlačítek.

**Adresa pro `fetch`.** `URLSearchParams` správně zakóduje mezery i diakritiku, proto adresu neskládej ručně:

```ts
const search = new URLSearchParams({ page: String(page) });
if (q) search.set('q', q); // prázdný filtr vynech
fetch(`/api/products?${search}`);
```

**Ovládání.** Výběr i tlačítka jen změní adresu, zbytek se stane sám: adresa → `params` → klíč → požadavek → nové řádky. Po změně filtru vrať stránku na 1, jinak zůstaneš třeba na páté stránce výsledku, který má jen dvě.

Hledání se odešle až tlačítkem nebo Enterem, ne při každém písmenu. Textové pole proto neřídí React, jen si po odeslání přečteš jeho hodnotu:

```tsx
<form
  onSubmit={(event) => {
    event.preventDefault();
    const q = String(new FormData(event.currentTarget).get('q') ?? '').trim();
    // ... změnit adresu
  }}
>
  <input name="q" defaultValue={params.q} key={params.q} />
</form>
```

- **`defaultValue`** nastaví hodnotu jen při prvním vykreslení. Po tlačítku Zpět by v poli zůstal starý text.
- **`key={params.q}`** to řeší: když se `q` v adrese změní, React pole vytvoří znovu s novou hodnotou.

V aplikacích, které hledají už při psaní, se požadavek zpožďuje (**debounce**): pošle se až po chvíli, kdy uživatel přestane psát.

**On the interview:** *"Filters and pagination live in the URL, so refresh, back and shared links work. The parsed params are part of the query key, and keepPreviousData keeps the old rows on screen while the next page loads."*
