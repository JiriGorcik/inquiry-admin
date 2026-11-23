# IA-2: Klára otevře poptávku a označí ji jako vyřízenou

**Zadala:** Klára, obchod
**Odhad:** 2 až 3 hodiny, klidně na dvakrát
**Procvičíš:** parametry v cestě, chyby jako HTTP odpovědi, validace vstupu, testy chybových cest

> Seznam poptávek už mám. Teď potřebuju otevřít jednu konkrétní a po vyřízení ji označit jako hotovou, ať vím, co mi ještě zbývá.

## Co má platit

- `GET /api/inquiries/:id` vrátí `{ "inquiry": {...} }`.
- `PATCH /api/inquiries/:id` s tělem `{ "status": "done" }` změní stav a vrátí `{ "inquiry": {...} }` už se změněným stavem. Povolené jsou jen stavy ze schématu Prismy (`new`, `done`).
- Neexistující poptávka: **404**, u `GET` i u `PATCH`.
- Id, které není číslo (`/api/inquiries/abc`): **400**.
- Chybný nebo chybějící stav v těle: **400** a v databázi se nic nezmění.
- Seed jde spustit opakovaně a poptávky se nezdvojí.
- Service má testy pro úspěch i pro chybu u obou nových metod. Testovací poptávky vyrábí factory (`makeInquiry`), ne ručně psané objekty.

## Co znáš a co je nové

**Znáš z IA-1, píšeš sám** a ptáš se, když potřebuješ radu: nové metody v service a controlleru, unit testy s mocky, seed.

**Nové, s ukázkou v [rychlokurzu 2](../course/02-params-errors-validation.md)**: `ParseIntPipe`, `NotFoundException`, validace těla se zod, chyba `P2025` z Prismy a test chybové cesty. Kurz si přečti před začátkem.

Zod je už nainstalovaný (commit `chore: add zod`).

## Postup

1. **Detail.** Metoda `findOne` v service a `GET :id` v controlleru. Id převeď přes `ParseIntPipe`, neexistující poptávku ohlas přes `NotFoundException` (kurz, části 1 a 2).
2. **Validace.** Zapni `StandardSchemaValidationPipe` v `main.ts`. Ve složce `inquiries` založ soubor se schématem těla pro změnu stavu. Povolené hodnoty vezmi z výčtu Prismy, ať nejsou napsané dvakrát (kurz, část 3).
3. **Změna stavu.** Metoda `updateStatus` v service a `PATCH :id` v controlleru. Chybu `P2025` přelož na 404 (kurz, část 4).
4. **Factory.** Založ `api/test/factories/inquiry.factory.ts` s funkcí `makeInquiry`. Tvar jsem ti ukazoval v chatu u IA-1: výchozí poptávka se všemi poli a `overrides`, kterými změníš jen to, co test potřebuje. Typ `Inquiry` importuj z `src/generated/prisma/client.js`.
5. **Testy.** Pro `findOne` a `updateStatus` vždycky úspěch i chybu (kurz, část 5). Starý test `findAll` přepiš na factory. Na konci udělej mutační kontrolu: rozbij podmínku a ověř, že test spadne.
6. **Seed.** Uprav ho tak, aby druhé spuštění nepřidalo další kopie.
7. **Ověř to ručně.** Ve WebStormu založ soubor `api/requests.http` a pošli si požadavky přímo z editoru:
   ```http
   GET http://localhost:3000/api/inquiries/1

   ###
   PATCH http://localhost:3000/api/inquiries/1
   Content-Type: application/json

   { "status": "hotovo" }
   ```
   Vyzkoušej i id `abc`, neexistující id a tělo bez stavu. Podívej se, co přesně API vrací.

Commitů můžeš udělat víc, jeden za každý hotový kus.

## Mimo zadání

Obrazovka v Reactu, vytváření a mazání poptávek přijdou v dalších zadáních.

## Na konci mi odpověz anglicky

Nahlas a nadiktovaně, jako kolegovi na callu. U každé odpovědi řekni **co** a hned **proč**.

1. Why do you validate the request body when TypeScript already has a type for it?
2. Where do you throw `NotFoundException`, in the controller or in the service, and why?
3. Why do you catch `P2025` instead of calling `findUnique` before `update`?

Potom klikni na **Kontrola**. Když projde, napiš „IA-2 hotovo“.
