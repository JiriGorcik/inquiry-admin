# Příloha ke kurzu 5: Co za tebe dělají TanStack Query a react-hook-form

V kurzech 4 a 5 používáš z obou knihoven jen pár věcí. Tady uvidíš dvě věci. Zaprvé, jak by stejný kód vypadal bez knihovny a co všechno bys musel napsat sám. Zadruhé, co dalšího knihovny umí, abys věděl, po čem sáhnout, až to budeš potřebovat. Tohle se nehodnotí, je to přehled. Ukázky jsou zase na `Product`.

---

## Část A: Data ze serveru

### Bez TanStack Query

Hook `useProduct` z kurzu 4 je pět řádků. Kdybys chtěl totéž chování bez Query, tedy stavy načítání, chybu, opakování a zrušení starého požadavku, vypadal by zhruba takhle:

```tsx
function useProductByHand(id: number) {
  const [data, setData] = useState<Product | undefined>(undefined)
  const [error, setError] = useState<Error | null>(null)
  const [isPending, setIsPending] = useState(true)

  useEffect(() => {
    const controller = new AbortController() // zruší požadavek, když se id změní dřív, než přijde odpověď
    let timer: ReturnType<typeof setTimeout> | undefined
    let attempt = 0
    setIsPending(true)
    setError(null)

    async function load() {
      try {
        const product = await fetchProduct(id, controller.signal)
        setData(product)
        setIsPending(false)
      } catch (err) {
        if (controller.signal.aborted) return // odpověď na staré id, zahodit
        const notFound = err instanceof ApiError && err.status === 404
        if (!notFound && attempt < 3) {
          attempt++
          timer = setTimeout(load, 1000 * 2 ** attempt) // opakování s rostoucí pauzou
          return
        }
        setError(err instanceof Error ? err : new Error(String(err)))
        setIsPending(false)
      }
    }

    load()
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [id])

  return { data, error, isPending }
}
```

Čtyřicet řádků na jeden zdroj dat, a pořád to umí méně než `useQuery`:

| Co tomu chybí | Co bys musel dopsat | V Query |
|---|---|---|
| **Cache.** Po návratu na stránku je znovu prázdná obrazovka a „Načítám…“. | Sdílenou `Map` mimo komponenty a context, který ji rozdá. | Tabulka v `QueryClient`, kterou už znáš. |
| **Jeden požadavek pro víc komponent.** Dvě komponenty se stejným produktem pošlou dva požadavky. | Evidenci rozběhnutých požadavků podle klíče. | Stejný klíč = jeden požadavek. |
| **Obnovení po návratu do okna a po výpadku sítě.** | Posluchače `focus` a `online` a v nich znovu načíst všechno, co je na obrazovce. | Zapnuté ve výchozím nastavení. |
| **Obnovení po změně.** Jak se seznam dozví, že se detail změnil? | Context s funkcemi „načti znovu“, které si komponenty registrují. | `invalidateQueries` podle začátku klíče. |
| **Stará data během obnovy.** Tady obnova vždycky ukáže „Načítám…“. | Druhý příznak (`isFetching`) a nemazat `data` při novém načtení. | `isPending` pro „nic nemám“, `isFetching` pro „obnovuji na pozadí“. |
| **Úklid paměti.** Data, která už nikdo nezobrazuje, by v `Map` zůstala navždy. | Časovač, který je po čase smaže. | `gcTime`, výchozí 5 minut. |

Prvních pár řádků každý napíše sám. Zbytek tabulky je důvod, proč se ve firmách server state skoro všude dělá přes knihovnu (TanStack Query, SWR, RTK Query nebo Apollo u GraphQL).

### S TanStack Query

```tsx
function useProduct(id: number) {
  return useQuery({
    queryKey: ['products', id],
    queryFn: ({ signal }) => fetchProduct(id, signal), // signal: Query požadavek zruší, když ho už nikdo nepotřebuje
  })
}
```

`signal` je jediná novinka proti kurzu 4. Když ho předáš do `fetch`, Query zruší požadavek, který už nikdo nepotřebuje, třeba když uživatel odejde ze stránky dřív, než data přijdou.

### Co dalšího Query umí

Nemusíš to znát nazpaměť. Stačí vědět, že to existuje, a dohledat si to, až to budeš potřebovat.

| Funkce | K čemu | Kdy na to narazíš |
|---|---|---|
| `staleTime` | Jak dlouho jsou data čerstvá. Do té doby se při mountu znovu nestahují. | Data, která se mění zřídka (číselníky, profil). |
| `gcTime` | Jak dlouho zůstanou nepoužívaná data v paměti. | Skoro nikdy, výchozí hodnota stačí. |
| `refetchInterval` | Pravidelné obnovení, třeba každých 30 s. | Přehledy a stavy, které se mění samy (objednávky, fronta). |
| `enabled` | Dotaz se spustí, až když platí podmínka. | Data, která závisí na jiných datech nebo na vyplněném poli. |
| `select` | Z odpovědi vybere nebo přepočítá jen část. Komponenta se překreslí, jen když se ta část změní. | Počet nevyřízených poptávek ze stejného seznamu. |
| `placeholderData: keepPreviousData` | Při změně klíče nechá na obrazovce stará data, dokud nepřijdou nová. | Stránkování a filtry (IA-5), aby seznam neproblikl na „Načítám…“. |
| `useQueries` | Proměnný počet dotazů najednou. | Detail pro každé id ze seznamu. |
| `useInfiniteQuery` | Načítání po stránkách s tlačítkem „Načíst další“ nebo nekonečným scrollem. | Dlouhé seznamy, feedy. |
| `queryClient.prefetchQuery` | Stáhne data dopředu. | Detail při najetí myší na odkaz, ať je po kliknutí hned. |
| `setQueryData` / `getQueryData` | Zápis a čtení cache bez požadavku. | Odpověď mutace už obsahuje nová data. |
| `useIsFetching` | Počet právě běžících dotazů. | Jeden globální indikátor načítání v hlavičce. |
| `useSuspenseQuery` | Varianta pro React Suspense, `data` je vždycky definované. | Projekty postavené na Suspense a v Next.js. |
| Hydratace (`HydrationBoundary`) | Data stažená na serveru předá do cache v prohlížeči. | Next.js a jiné SSR. |

**Mutace** mají navíc:

| Funkce | K čemu |
|---|---|
| `onMutate`, `onError`, `onSettled` | Optimistická změna: ukážeš nový stav hned, při chybě vrátíš starý. `onSettled` proběhne po úspěchu i po chybě, typicky na invalidaci. |
| `variables` | Co se právě odesílá. Jednodušší cesta k optimistickému zobrazení bez zápisu do cache. |
| `mutateAsync` | Vrací Promise, když potřebuješ na výsledek počkat přes `await`. Chybu pak musíš zachytit sám. |
| `useMutationState` | Stav mutací z jiné komponenty, třeba seznam právě ukládaných položek. |

### Podívej se do cache

Devtools ukážou tabulku cache naživo: klíče, data, stav (fresh, stale, fetching, inactive) i to, kdy se co obnovilo. Ve složce `web`:

```powershell
npm install -D @tanstack/react-query-devtools@5.107.1
```

```tsx
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'

<QueryClientProvider client={queryClient}>
  {/* … */}
  <ReactQueryDevtools />
</QueryClientProvider>
```

V dev režimu se vpravo dole objeví ikona. Do produkčního buildu se Devtools nedostanou. Zkus si otevřít detail, vrátit se na seznam a přepnout okno a sleduj, co se v tabulce děje.

**On the interview:** *"Server state is a cache of data the server owns, so I don't keep it in useState. TanStack Query gives me caching, deduplication, retries, background refetching and invalidation by key. Writing that by hand means a lot of code and bugs, like race conditions when the id changes."*

---

## Část B: Formulář

### Bez react-hook-form

Formulář z kurzu 5 (název povinný, popis nepovinný), jen s `useState`:

```tsx
type ProductValues = { name: string; description: string }
type ProductErrors = Partial<Record<keyof ProductValues, string>>

function validate(values: ProductValues): ProductErrors {
  const errors: ProductErrors = {}
  if (values.name.trim() === '') errors.name = 'Vyplň název.'
  return errors
}

function NewProductFormByHand({ onSave }: { onSave: (values: ProductValues) => Promise<void> }) {
  const [values, setValues] = useState<ProductValues>({ name: '', description: '' })
  const [errors, setErrors] = useState<ProductErrors>({})
  const [submitted, setSubmitted] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  function change(field: keyof ProductValues) {
    return (event: ChangeEvent<HTMLInputElement>) => {
      const next = { ...values, [field]: event.target.value }
      setValues(next) // překreslí celý formulář při každém stisku klávesy
      if (submitted) setErrors(validate(next)) // po prvním odeslání kontrolovat průběžně
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault() // jinak prohlížeč pošle formulář a znovu načte stránku
    setSubmitted(true)
    const found = validate(values)
    setErrors(found)
    if (Object.keys(found).length > 0) return
    setIsSubmitting(true)
    try {
      await onSave({ name: values.name.trim(), description: values.description.trim() })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form noValidate onSubmit={submit}>
      <label htmlFor="name">Název</label>
      <input id="name" value={values.name} onChange={change('name')} />
      {errors.name && <span>{errors.name}</span>}

      <label htmlFor="description">Popis</label>
      <input id="description" value={values.description} onChange={change('description')} />

      <button type="submit" disabled={isSubmitting}>
        Uložit
      </button>
    </form>
  )
}
```

U dvou polí je to v pohodě a nikdo ti nebude vyčítat, že jsi na to knihovnu nepoužil. Problémy přijdou s velikostí formuláře:

| Co tomu chybí | Co bys musel dopsat | V react-hook-form |
|---|---|---|
| **Kurzor na první chybné pole** po odeslání. | Ref na každé pole a najít první s chybou. | Ve výchozím nastavení (`shouldFocusError`). |
| **„Máte neuložené změny“.** | Uložit původní hodnoty a porovnávat. | `formState.isDirty`, `dirtyFields`. |
| **Chyba až po opuštění pole**, ne během psaní. | Další stav `touched` pro každé pole a `onBlur`. | `mode: 'onTouched'` nebo `'onBlur'`. |
| **Úprava existujícího záznamu.** Hodnoty přijdou ze serveru až po načtení. | Efekt, který po načtení přepíše `values`, a nesmí přepsat, co uživatel už změnil. | `reset(data)` nebo `values` v `useForm`. |
| **Chyba ze serveru u pole**, třeba „Tento e-mail už existuje“. | Namapovat odpověď na `errors`. | `setError('email', { message })`. |
| **Výkon.** Každý stisk klávesy překreslí celý formulář. | `memo` na pole nebo neřízená pole s refy. | Pole jsou neřízená, překreslí se jen to, co se změnilo. |
| **Typy a pravidla na jednom místě.** Tady `ProductValues`, `validate` a schéma v API žijí zvlášť. | Hlídat ručně, aby se nerozjely. | `zodResolver` a `z.infer` ze stejného schématu. |

### S react-hook-form

Stejný formulář je v kurzu 5, část 3. Rozdíl: místo čtyř `useState`, funkce `change` a vlastní `submit` máš `register` a `handleSubmit`. Stav „kdy validovat“, který tady drží `submitted`, je v react-hook-form výchozí chování: poprvé při odeslání, potom při každé změně (`reValidateMode: 'onChange'`).

### Co dalšího react-hook-form umí

| Funkce | K čemu | Kdy na to narazíš |
|---|---|---|
| `mode`, `reValidateMode` | Kdy validovat: při odeslání, opuštění pole, změně. | Dlouhé formuláře, kde chceš chybu dřív než po odeslání. |
| `formState.isSubmitting` | `true`, dokud běží funkce z `handleSubmit`. Funguje jen tehdy, když ta funkce vrací Promise (je `async`). | Odesílání bez `useMutation` nebo s `mutateAsync`. |
| `formState.isDirty`, `dirtyFields`, `touchedFields` | Co uživatel změnil nebo navštívil. | Varování před odchodem, posílání jen změněných polí v PATCH. |
| `reset(values)` | Nastaví nové výchozí hodnoty a vyčistí chyby i příznak „změněno“. | Po uložení, nebo když dorazí data k úpravě. |
| `setError`, `clearErrors` | Vlastní chyby, i ze serveru. `setError('root', …)` je chyba celého formuláře. | 409 „už existuje“, 400 z API u konkrétního pole. |
| `watch`, `useWatch` | Sleduje hodnotu pole. | Pole, které se ukáže jen při určité volbě. |
| `setValue`, `getValues`, `trigger` | Nastaví hodnotu, přečte hodnoty, spustí validaci ručně. | Vícekrokový formulář: validovat jen pole aktuálního kroku. |
| `Controller`, `useController` | Napojí komponentu, která není obyčejný `<input>`. | Select, date picker nebo combobox z shadcn/ui. `register` na ně nestačí. |
| `useFieldArray` | Opakující se skupina polí, která jde přidávat a mazat. | Víc telefonů, položky faktury. |
| `useFormContext` | Sdílí formulář s vnořenými komponentami bez předávání props. | Velký formulář rozdělený do sekcí. |

**Zod ve formulářích** navíc:

| Funkce | K čemu |
|---|---|
| `.refine`, `.superRefine` | Pravidlo přes víc polí: heslo a jeho potvrzení, datum „do“ po datu „od“. |
| `z.coerce.number()` | `<input type="number">` vrací text. Coerce ho převede na číslo. |
| `z.discriminatedUnion` | Formulář, který má jiná pole podle typu (firma nebo osoba). |
| `z.input` vs. `z.output` | Když schéma používá `.transform`, hodnoty v polích mají jiný typ než výsledek po validaci. Formulář pak typuješ `useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>`. |

**On the interview:** *"For small forms useState is fine. I use react-hook-form with a zod resolver because it handles touched and dirty state, focus on the first error, server errors per field and resetting for edit forms. Its inputs are uncontrolled, so typing doesn't re-render the whole form."*
