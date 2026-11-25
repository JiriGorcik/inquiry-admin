# Rychlokurz 4: React Router, TanStack Query a testy komponent

React znáš. Nové jsou tři věci, které se v React aplikacích ve firmách používají skoro všude: router pro víc stránek, TanStack Query pro data ze serveru a testy komponent s falešným API. Ukázky jsou zase na `Product`, ne na poptávkách.

## 1. Router: víc stránek v jedné aplikaci

React Router podle adresy v prohlížeči rozhodne, kterou komponentu ukázat. Stránka se při tom nenačítá znovu, jen se vymění obsah.

```tsx
import { BrowserRouter, Link, Route, Routes, useParams } from 'react-router'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<ProductListPage />} />
        <Route path="/products/:id" element={<ProductDetailPage />} />
      </Routes>
    </BrowserRouter>
  )
}

function ProductListPage() {
  return <Link to="/products/7">Stůl</Link> // odkaz bez nového načtení stránky
}

function ProductDetailPage() {
  const { id } = useParams() // z /products/7 dostaneš '7'
  // ...
}
```

- `:id` v cestě je parametr. `useParams()` ho vrátí jako **text** (nebo `undefined`), na číslo si ho převedeš sám (`Number(id)`).
- `<Link>` místo `<a href>`: obyčejný odkaz by načetl celou stránku znovu a přišel bys o stav aplikace.

**On the interview:** *"React Router maps the URL to a component. Links change the URL without reloading the page, and useParams reads values like the id from the path."*

---

## 2. Volání API a chyby

Vite v tomhle projektu přeposílá všechno pod `/api` na Nest server (`vite.config.ts`, `proxy`). Proto v kódu píšeš jen `/api/products`, bez `http://localhost:3000`. Prohlížeč pak vidí jednu adresu a nemusíš řešit CORS.

`fetch` nevyhodí chybu, když server vrátí 404 nebo 500. Vyhodí ji jen při výpadku sítě. Chybový stav musíš poznat sám přes `response.ok`:

```ts
export class ApiError extends Error {
  readonly status: number

  constructor(status: number) {
    super(`API responded with ${status}`)
    this.status = status
  }
}

export async function fetchProduct(id: number): Promise<Product> {
  const response = await fetch(`/api/products/${id}`)
  if (!response.ok) throw new ApiError(response.status)
  const body = (await response.json()) as { product: Product }
  return body.product
}
```

Vlastní třída chyby se stavem ti později dovolí rozlišit „neexistuje“ (404) od „server je rozbitý“ (500) přes `error instanceof ApiError && error.status === 404`.

Typ `Product` si napíšeš sám podle toho, co API vrací. Pozor na `createdAt`: přes JSON přijde jako **text**, ne jako `Date`.

---

## 3. TanStack Query: data ze serveru

Data ze serveru by šla načíst přes `useEffect` a `useState`. V praxi to znamená ručně psát stav načítání, chybu, zrušení starého požadavku, opakování a cache. TanStack Query tohle všechno dělá za tebe a je to dnes standard.

Jednou nastavíš klienta a obalíš jím aplikaci:

```tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const queryClient = new QueryClient()

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      {/* router a stránky */}
    </QueryClientProvider>
  )
}
```

V komponentě pak řekneš, **jak** data získat a **pod jakým klíčem** je uložit:

```tsx
import { useQuery } from '@tanstack/react-query'

function useProduct(id: number) {
  return useQuery({
    queryKey: ['products', id],      // klíč do cache, pro každé id jiný
    queryFn: () => fetchProduct(id), // funkce, která data přinese
  })
}

function ProductDetailPage() {
  const { id } = useParams()
  const { data: product, isPending, error } = useProduct(Number(id))

  if (isPending) return <p>Načítám…</p>
  if (error) return <p role="alert">Produkt se nepodařilo načíst.</p>
  return <h1>{product.name}</h1> // tady už TypeScript ví, že product existuje
}
```

- **`queryKey`** je adresa dat v cache. Když se na stejný klíč zeptají dvě komponenty, požadavek odejde jen jednou. Když se vrátíš na stránku, kterou už jsi viděl, data se ukážou hned z cache a na pozadí se obnoví.
- **`isPending`** je `true`, dokud data nejsou. **`error`** je chyba vyhozená z `queryFn`. Po kontrole obou TypeScript ví, že `data` už je načtené.
- Vlastní hook (`useProduct`) není povinný, ale drží klíč a funkci na jednom místě. Když stejná data potřebují dvě stránky, nemůžou se jim klíče rozjet.

### Opakování požadavků

Když `queryFn` vyhodí chybu, TanStack Query to ve výchozím nastavení zkusí ještě **třikrát**, s rostoucí pauzou. U výpadku sítě to dává smysl. U 404 ne: poptávka nezačne existovat, když se zeptáš znovu, a uživatel jen déle čeká. Pravidlo se dá nastavit pro celou aplikaci:

```ts
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => /* true = zkusit znovu */,
    },
  },
})
```

`failureCount` je počet dosavadních neúspěchů, `error` chyba z `queryFn`. Co přesně vrátit, vymyslíš sám.

**On the interview:** *"TanStack Query handles server state: loading and error states, caching by query key, deduplication and retries. I don't retry 4xx errors, because asking again won't change the answer."*

---

## 4. Stavy obrazovky

Každá obrazovka s daty ze serveru má čtyři stavy a uživatel musí vždycky vědět, ve kterém je:

| Stav | Co uživatel vidí |
|---|---|
| načítá se | text nebo indikátor načítání |
| chyba | srozumitelná hláška, ne prázdná stránka ani pád aplikace |
| prázdno | že nic není, ne prázdný seznam bez vysvětlení |
| data | obsah |

Chybu označ `role="alert"`, čtečka obrazovky ji pak přečte hned. Testy ji podle té role taky snadno najdou.

---

## 5. Testy komponent: Testing Library a MSW

Testing Library vykreslí komponentu do simulovaného prohlížeče (jsdom) a hledá v ní tak, jak by hledal uživatel: podle textu a podle role (`link`, `heading`, `alert`). Nehledá podle tříd ani podle vnitřního stavu komponenty.

MSW (Mock Service Worker) je falešné API. Nemockuje tvůj `fetch` ani tvoje hooky, odchytí až samotný síťový požadavek. Tvůj kód tak běží celý, včetně `fetch`, `response.ok` a TanStack Query. Mockuješ jen hranici aplikace, tedy server.

Připravil jsem to za tebe (je to prostředí, ne úkol):

- `vite.config.ts`, část `test`: testy běží v jsdom a před nimi se načte `src/test/setup.ts`.
- `src/test/server.ts`: falešné API. Začíná bez cest, každý test si řekne, co má API odpovědět.
- `src/test/setup.ts`: zapne falešné API, po každém testu ho vyčistí a **shodí test, který zavolá adresu, kterou žádný test nepopsal**. Překlep v URL tak neprojde.

Test pak vypadá takhle:

```tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes } from 'react-router'
import { expect, it } from 'vitest'
import { server } from '../test/server'

it('shows the product from the URL', async () => {
  server.use(
    http.get('/api/products/:id', ({ params }) =>
      HttpResponse.json({ product: { id: Number(params.id), name: 'Stůl' } }),
    ),
  )

  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/products/7']}>
        <Routes>
          <Route path="/products/:id" element={<ProductDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )

  expect(await screen.findByRole('heading', { name: 'Stůl' })).toBeInTheDocument()
})

it('shows an error when the server fails', async () => {
  server.use(http.get('/api/products/:id', () => new HttpResponse(null, { status: 500 })))
  // ... vykreslit stejně jako nahoře
  expect(await screen.findByRole('alert')).toHaveTextContent('Produkt se nepodařilo načíst.')
})
```

- **`MemoryRouter`** místo `BrowserRouter`: adresu mu dáš rovnou v testu (`initialEntries`).
- **Nový `QueryClient` v každém testu**, jinak by si testy předávaly data přes cache. **`retry: false`**, jinak by test chyby čekal na tři opakování.
- To obalení se opakuje v každém testu, takže si na něj napiš malou pomocnou funkci.
- **`findBy…`** čeká, až se prvek objeví (data přijdou asynchronně), proto `await`. **`getBy…`** hledá hned a spadne, když prvek není. **`queryBy…`** vrátí `null`, hodí se na „tohle tu být nemá“.
- `toBeInTheDocument`, `toHaveTextContent`, `toHaveAttribute` jsou matchery z `@testing-library/jest-dom`, už jsou zapnuté.

**On the interview:** *"I test components the way a user sees them, by role and text, with Testing Library. MSW fakes the API at the network level, so my fetch code and TanStack Query run for real and only the server is mocked."*

---

## Spuštění

Ve složce `web`:

```powershell
npm test
```

Aplikaci v prohlížeči spustí ikona Trénink (Vite na `http://localhost:5173`). API musí běžet, ikona ho spustí taky.
