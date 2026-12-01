# IA-5: Klára najde poptávku i mezi stovkami

**Zadal:** tech lead
**Odhad:** 4 až 5 hodin, klidně na dvakrát
**Procvičíš:** query parametry s validací, filtrování a stránkování v Prismě, index, stav obrazovky v adrese, hladké načítání další stránky

> Poptávek přibývá a Kláře se na jeden dlouhý seznam špatně kouká. Chce hledat podle jména nebo e-mailu, filtrovat podle stavu a listovat po stránkách. Když odkaz na vyfiltrovaný seznam pošle kolegovi, musí mu ukázat to samé.

## Co má platit

**API**

- **`GET /api/inquiries`** bere nepovinné parametry `q`, `status`, `page` a `pageSize`. Vrací `{ inquiries, total, page, pageSize }`.
- **`page`** je celé číslo od 1 (výchozí 1), **`pageSize`** od 1 do 100 (výchozí 20).
- **`status`** je `new` nebo `done`. Bez něj se vrátí oba stavy.
- **`q`** hledá ve jméně i v e-mailu, bez ohledu na velikost písmen a mezery kolem. Prázdné `q` nefiltruje.
- **`total`** je počet všech poptávek, které filtru odpovídají, ne jen těch na stránce.
- **Řazení** zůstává od nejnovější. Stránky na sebe musí navazovat: nic se neopakuje ani nechybí.
- **Stránka za koncem** vrátí 200 a prázdný seznam.
- **Neplatný parametr vrátí 400.**
- **Index** v databázi pro tenhle výpis, jako migrace.

**Web**

- **Hledání, stav a stránka jsou v adrese** (`/?q=jana&status=new&page=2`). Po obnovení stránky, otevření odkazu i po tlačítku Zpět v prohlížeči seznam i ovládání odpovídají adrese.
- **Nové hledání nebo jiný stav** vrátí seznam na stránku 1 a druhý filtr nechá.
- **Stránkování** ukazuje „Strana 2 z 3“. Na první stránce nejde kliknout na Předchozí, na poslední na Další.
- **Při načítání další stránky** zůstanou na obrazovce staré řádky, ne „Načítám…“.
- **Nesmysl v adrese** (`?page=abc`) stránku nerozbije a do API se nepošle.
- **Když nic neodpovídá,** ukáže se „Žádné poptávky“ a ovládání zůstane.
- **`npm run build` ve složce `web` projde.**

**Testy:** ty určíš, co mají hlídat, já je napíšu a ty je zkontroluješ (krok 6).

**Texty a popisky** (kontrola podle nich prvky hledá):

| Prvek | Text |
|---|---|
| pole hledání (`<label>`) | Jméno nebo e-mail |
| tlačítko hledání | Hledat |
| výběr stavu (`<label>`) | Stav |
| možnosti stavu | Všechny, Nové, Vyřízené |
| tlačítka stránek | Předchozí, Další |
| poloha | Strana 2 z 3 |

## Kostra ovládání

Vzhled je hotový v `InquiryPages.css`. Tohle je jen HTML bez logiky, vlož ho do `InquiryListPage` a napoj:

```tsx
<div className="list-controls">
  <form role="search">
    <div className="field">
      <label htmlFor="q">Jméno nebo e-mail</label>
      <input id="q" name="q" type="search" />
    </div>
    <button type="submit">Hledat</button>
  </form>
  <div className="field">
    <label htmlFor="status">Stav</label>
    <select id="status">
      <option value="">Všechny</option>
      <option value="new">Nové</option>
      <option value="done">Vyřízené</option>
    </select>
  </div>
</div>

<nav className="pagination" aria-label="Stránkování">
  <button type="button">Předchozí</button>
  <span>Strana 1 z 1</span>
  <button type="button">Další</button>
</nav>
```

## Co znáš a co je nové

**Znáš, píšeš sám:** controller, service, zod schéma, `useQuery`, klíče a obnovení cache.

**Nové, s ukázkou v [rychlokurzu 6](../course/06-lists-url-state-indexes.md):** query parametry a stránkování v API, stav v adrese s `keepPreviousData`, index. Kurz si přečti před začátkem.

## Postup

1. **API: parametry.** Schéma pro query parametry a `400` (kurz, část 1). Vyzkoušej v `requests.http`.
2. **API: filtr a stránky.** Filtr, stránka a `total` (kurz, část 1).
3. **Index.** Přidej ho do `schema.prisma` a ve složce `api` spusť (kurz, část 2):
   ```powershell
   npx prisma migrate dev --name inquiry_list_index
   ```
4. **Web: adresa a data.** Parametry z adresy do `useQuery` (kurz, část 3).
5. **Web: ovládání.** Hledání, stav a stránky mění adresu (kurz, část 3).
6. **Testy.** Napiš mi seznam: co má být pravda a jak by to šlo rozbít. Testy napíšu a opravím i ty staré, které nový tvar odpovědi rozbije.
7. **Proklikej to.** Hledání, stav, stránky, obnovení stránky, tlačítko Zpět. Aby bylo co stránkovat, řekni mi a přidám ti do vývojové databáze víc poptávek.

## Mimo zadání

Řazení podle sloupců a tabulka s TanStack Table jsou v IA-5b.

## Na konci mi odpověz anglicky

Nahlas a nadiktovaně, jako kolegovi na callu. U každé odpovědi řekni **co** a hned **proč**. Do kódu se dívat nemusíš.

1. Why are the search, status and page in the URL and not in `useState`?
2. When you paginate, why is sorting by `createdAt` alone not enough?
3. What does the index improve here, and what does it cost?
4. Why are the filters part of the query key, and what does `keepPreviousData` do for the user?

Potom klikni na **Kontrola**. Když projde, napiš „IA-5 hotovo“.
