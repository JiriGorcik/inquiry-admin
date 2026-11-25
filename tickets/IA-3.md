# IA-3: Klára vidí poptávky v aplikaci

**Zadal:** tech lead
**Odhad:** 3 až 4 hodiny, klidně na dvakrát
**Procvičíš:** React Router, TanStack Query, stavy obrazovky, testy komponent s Testing Library a MSW

> API pro poptávky je hotové a otestované. Klára ho ale přes `requests.http` používat nebude. Chci první obrazovky: seznam poptávek a detail jedné poptávky. Ať je vždycky jasné, jestli se načítá, jestli nic není, nebo jestli se něco pokazilo.

## Co má platit

- **Seznam na `/`:** u každé poptávky jméno jako odkaz na detail, druh zakázky, stav a datum. Pořadí nech takové, jaké vrátí API.
- **Detail na `/inquiries/:id`:** jméno jako nadpis, e-mail, telefon (když chybí, ukaž „—“), druh zakázky, stav, datum a zpráva. Odkaz „Zpět na seznam“.
- **Stav česky:** `new` je „Nová“, `done` je „Vyřízená“.
- **Datum česky,** třeba `1. 11. 2026`.
- **Texty stavů obrazovky** (přesně takhle, ať je Klára pozná):

  | Situace | Text |
  |---|---|
  | načítá se | Načítám… |
  | seznam je prázdný | Zatím žádné poptávky. |
  | seznam se nenačetl | Poptávky se nepodařilo načíst. |
  | poptávka neexistuje (404) | Poptávka neexistuje. |
  | detail se nenačetl (jiná chyba) | Poptávku se nepodařilo načíst. |

- **Na 404 se aplikace neptá znovu.** Chyby serveru zkusit znovu smí.
- **`App.tsx` je celá aplikace:** `QueryClientProvider`, router a trasy. `main.tsx` jen vykreslí `<App />`. Ukázkový obsah z Vite (počítadlo, loga, `App.css`) pryč.
- **`npm run build` ve složce `web` projde,** tedy i typová kontrola.
- **Testy komponent** (`*.test.tsx` vedle komponent): aspoň 3, s falešným API přes `server.use`. Pokrývají seznam s daty, 404 v detailu a chybu serveru. `npm test` projde.

## Co znáš a co je nové

**Znáš, píšeš sám** a ptáš se, když potřebuješ radu: komponenty, props, podmíněné vykreslování, seznamy s `key`, TypeScript typy, `fetch` s `async`/`await`, Vitest a `expect`.

**Nové, s ukázkou v [rychlokurzu 4](../course/04-react-router-query.md)**: React Router, `ApiError` a `response.ok`, TanStack Query včetně pravidla pro opakování, testy s Testing Library a MSW. Kurz si přečti před začátkem.

Testovací prostředí webu jsem připravil já (`vite.config.ts` část `test`, `src/test/server.ts`, `src/test/setup.ts`). Přečti si ho, ať víš, co dělá, ale nic v něm neměň.

## Postup

1. **Knihovny.** Ve složce `web` nainstaluj router a TanStack Query:
   ```powershell
   npm install react-router@8.5.1 @tanstack/react-query@5.107.1
   ```
2. **Úklid.** Odstraň ukázkový obsah z Vite. V `index.css` stačí pár řádků, vzhled teď neřešíme.
3. **Volání API.** V `src/api/inquiries.ts` typ poptávky, `ApiError` a dvě funkce: seznam a jedna poptávka (kurz, část 2).
4. **Kostra.** V `App.tsx` `QueryClient`, provider, router a dvě trasy. Stránky zatím jen s nadpisem. Ověř v prohlížeči, že `/` i `/inquiries/1` ukážou svou stránku (kurz, části 1 a 3).
5. **Seznam.** `useQuery` a všechny stavy (kurz, části 3 a 4).
6. **Detail.** `useParams`, `useQuery` s id v klíči, rozlišení 404 od jiné chyby.
7. **Opakování.** Pravidlo `retry`: na 404 se znovu neptat (kurz, část 3). Ověř v prohlížeči na `/inquiries/999999` v záložce Network, že odešel jediný požadavek.
8. **Testy.** Pomocná funkce na vykreslení, pak testy seznamu a detailu (kurz, část 5).
9. **Proklikej to.** Proti skutečnému API: seznam, detail, zpět, neexistující id. Pak zastav API a obnov stránku: musí se ukázat chyba, ne prázdná stránka.

Commitů můžeš udělat víc, jeden za každý hotový kus.

## Mimo zadání

Změna stavu tlačítkem, formuláře a obnovení cache po změně přijdou v IA-4. Vzhled a filtry později.

## Na konci mi odpověz anglicky

Nahlas a nadiktovaně, jako kolegovi na callu. U každé odpovědi řekni **co** a hned **proč**.

1. Why did you load the data with TanStack Query instead of `useEffect` and `useState`?
2. What does the query key do, and why does the detail key contain the id?
3. Why doesn't the detail page retry a 404, and how does your code tell a 404 from a server error?
4. Why do your component tests fake the API with MSW instead of mocking `fetch` or your hooks?

Potom klikni na **Kontrola**. Když projde, napiš „IA-3 hotovo“.
