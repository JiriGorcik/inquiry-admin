# Rychlokurz 5: Formuláře, mutace a obnovení cache

V IA-3 jsi data jen četl. Teď je budeš měnit: nová poptávka z formuláře a změna stavu tlačítkem. Nové jsou čtyři věci: `useMutation`, obnovení cache po změně, react-hook-form se zod schématem a testy, které píšou do formuláře. Ukázky jsou zase na `Product`.

## 1. Mutace: když data měníš

`useQuery` je na čtení. Na zápis (POST, PATCH, DELETE) je `useMutation`:

```tsx
import { useMutation } from '@tanstack/react-query'

const create = useMutation({
  mutationFn: (input: NewProduct) => createProduct(input), // funkce, která pošle požadavek
  onSuccess: (product) => {
    // proběhne po úspěchu, product je to, co vrátila mutationFn
  },
})

create.mutate({ name: 'Stůl', description: 'Dubový' }) // spustí požadavek
create.isPending // true, dokud požadavek běží
create.isError   // true, když mutationFn vyhodila chybu
```

Rozdíl proti `useQuery`:

- **Nespustí se sama.** Pošle se až po `mutate()`, typicky po kliknutí nebo odeslání formuláře.
- **Nemá klíč a nic necachuje.** Výsledek zápisu se do cache sám nedostane, o to se staráš ty (část 2).
- **Ve výchozím nastavení se neopakuje.** Zápis se nemá posílat dvakrát jen proto, že první pokus vypadal neúspěšně. Server ho mohl přijmout.

`isPending` použij na tlačítko: `disabled={create.isPending}`. Jinak netrpělivý uživatel klikne dvakrát a vzniknou dvě stejné poptávky.

Funkce pro POST vypadá jako `fetchProduct` z kurzu 4, jen s metodou, hlavičkou a tělem:

```ts
const response = await fetch('/api/products', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(input),
})
```

Bez hlavičky `Content-Type` Nest tělo nepřečte jako JSON a validace vrátí 400.

**On the interview:** *"Queries read, mutations write. A mutation runs only when I call mutate, it doesn't retry by default, and I disable the submit button while it's pending so the user can't send it twice."*

---

## 2. Obnovení cache po změně

Po úspěšném zápisu má cache stará data. Detail by dál ukazoval starý stav, dokud by ho Query sama neobnovila. Řekneš jí to přes `invalidateQueries`:

```tsx
import { useQueryClient } from '@tanstack/react-query'

const queryClient = useQueryClient()

const rename = useMutation({
  mutationFn: (name: string) => renameProduct(id, name),
  onSuccess: () => queryClient.invalidateQueries({ queryKey: ['products'] }),
})
```

- `invalidateQueries` označí data pod klíčem za zastaralá. Ta, která má některá komponenta právě na obrazovce, hned stáhne znovu.
- Klíč funguje jako **začátek**: `['products']` zasáhne seznam `['products']` i všechny detaily `['products', 7]`. Proto jste v IA-3 dali oběma stejný začátek.
- `invalidateQueries` vrací Promise. Když po něm hned přecházíš na jinou stránku, můžeš na něj počkat (`await`), ať nová stránka začne s čerstvými daty.

Druhá možnost je `queryClient.setQueryData(['products', 7], product)`: data z odpovědi zapíšeš do cache rovnou, bez dalšího požadavku. Je to rychlejší, ale musíš vědět, kterých všech klíčů se změna týká. Invalidace je jednodušší a pro začátek bezpečnější.

**On the interview:** *"After a mutation I invalidate the related queries by key prefix, so every list and detail of that resource refetches. setQueryData is the faster option when the response already has the new data."*

---

## 3. Formulář: react-hook-form a zod

Formulář by šel postavit přes `useState` pro každé pole a vlastní kontroly. Ve firmách se na to skoro všude používá **react-hook-form**: drží hodnoty polí, chyby a stav odesílání a nepřekresluje celý formulář při každém stisku klávesy. Pravidla polí popíšeš **zod schématem**, stejně jako v API.

```tsx
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

const productSchema = z.object({
  name: z.string().trim().min(1, 'Vyplň název.'),
  description: z.string().trim(), // nepovinné, prázdný text projde
})
type ProductForm = z.infer<typeof productSchema> // typ hodnot formuláře ze schématu

function NewProductForm() {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ProductForm>({
    resolver: zodResolver(productSchema),
    defaultValues: { name: '', description: '' },
  })

  return (
    <form noValidate onSubmit={handleSubmit((values) => console.log(values))}>
      <label htmlFor="name">Název</label>
      <input id="name" {...register('name')} />
      {errors.name && <span>{errors.name.message}</span>}

      <button type="submit">Uložit</button>
    </form>
  )
}
```

- **`register('name')`** napojí pole na formulář: hodnotu, změny i opuštění pole. Proto `{...register(...)}` přímo na `<input>`.
- **`handleSubmit(fn)`** nejdřív zvaliduje přes schéma. `fn` zavolá jen tehdy, když je všechno v pořádku, a dostane už zkontrolované hodnoty. Když něco neplatí, vyplní `errors` a nic neodešle.
- **`zodResolver(schema)`** propojí react-hook-form se zod schématem.
- **`noValidate`** vypne bublinky prohlížeče, ať chyby ukazuje tvůj formulář, ne prohlížeč.
- **`<label htmlFor>` a `id`** spojí popisek s polem. Čtečka ho přečte a testy pole najdou podle popisku (část 5).

Schéma ve webu a v API se trochu opakuje. Web je kvůli rychlé odezvě uživateli, API kvůli bezpečnosti, protože API může zavolat kdokoli i bez formuláře. Ve větších projektech se schéma sdílí v jednom balíčku pro oba. Tady máš web a API jako dva oddělené projekty, takže je napíšeš zvlášť.

**On the interview:** *"I use react-hook-form with a zod resolver. The schema gives me the validation rules and the form's TypeScript type in one place. The API validates again, because anyone can call it without the form."*

---

## 4. Zod v API: úprava hodnot a pole navíc

Dvě věci se ti budou hodit u nového endpointu.

**Úprava hodnoty po kontrole** přes `.transform`. Třeba když prázdná poznámka má znamenat „žádná poznámka“:

```ts
const createProductSchema = z.object({
  name: z.string().trim().min(1),
  note: z
    .string()
    .nullish()                         // smí chybět nebo být null
    .transform((note) => note || null), // '' i undefined uloží jako null
})
```

**Pole, která schéma nezná, `z.object` zahodí.** Když klient pošle `{ name: 'Stůl', id: 999, createdAt: '…' }`, do služby se dostane jen `name`. Klient si tak nemůže sám nastavit věci, o kterých rozhoduje server. Tomuhle útoku se říká *mass assignment*.

V Nestu vrací `@Post()` ve výchozím nastavení stav **201 Created**, nic dalšího nastavovat nemusíš.

**On the interview:** *"The create schema lists only the fields a client may set. Zod drops everything else, so nobody can set the id or the status through the request body."*

---

## 5. Testy formulářů: user-event

V testu musíš do formuláře psát a klikat jako uživatel. Na to je `@testing-library/user-event` (už je nainstalovaný):

```tsx
import userEvent from '@testing-library/user-event'

it('sends the new product', async () => {
  let body: unknown
  server.use(
    http.post('/api/products', async ({ request }) => {
      body = await request.json() // co formulář opravdu poslal
      return HttpResponse.json({ product: { id: 9, name: 'Stůl' } }, { status: 201 })
    }),
  )
  const user = userEvent.setup()
  // ... vykreslit formulář (tvoje pomocná funkce z IA-3)

  await user.type(screen.getByLabelText('Název'), 'Stůl')
  await user.click(screen.getByRole('button', { name: 'Uložit' }))

  await waitFor(() => expect(body).toEqual({ name: 'Stůl', description: '' }))
})
```

- **`userEvent.setup()`** na začátku testu, pak `await user.type(...)` a `await user.click(...)`. Každá akce je asynchronní.
- **`getByLabelText('Název')`** najde pole podle popisku. Funguje jen tehdy, když je `<label>` s polem spojený přes `htmlFor` a `id`.
- **Tělo požadavku** přečteš v handleru přes `await request.json()`. Tím ověříš, co formulář poslal na server.
- **„Nic se neodeslalo“** ověříš počítadlem v handleru (`posted++`) a na konci `expect(posted).toBe(0)`.
- **`waitFor`** opakuje kontrolu, dokud neprojde nebo nevyprší čas. Hodí se tam, kde nečekáš na prvek na obrazovce, ale na hodnotu v proměnné.

**On the interview:** *"I test forms like a user: find fields by their label, type, click submit, then check what the fake API received and what the screen shows."*

---

Co dalšího obě knihovny umí a jak by stejný kód vypadal bez nich: [příloha 5b](05b-what-the-libraries-do.md).
