# IA-2b: API pro poptávky má e2e testy

**Zadal:** tech lead
**Odhad:** 1,5 až 2 hodiny
**Procvičíš:** e2e testy se supertestem, testovací databázi, sdílené nastavení aplikace

> Detail a změna stavu fungují, unit testy máme. Jenže 400 za špatné tělo hlídá pipe z `main.ts` a to žádný test neověřuje. Kdyby ho někdo smazal, nikdo si toho nevšimne. Chci testy, které pošlou skutečný požadavek do celé aplikace.

## Co má platit

- `npm run test:e2e` projde. Projde i podruhé za sebou a vývojová databáze zůstane netknutá.
- Testy poptávek jsou ve vlastním souboru `api/test/inquiries.e2e-spec.ts` a pokrývají:
  - seznam: vrátí poptávky od nejnovější,
  - detail: 200 s poptávkou, 404 pro neexistující, 400 pro id `abc`,
  - změnu stavu: 200 a stav je opravdu uložený v databázi; 400 za neplatný stav a v databázi se nic nezmění; 400 bez stavu; 404 pro neexistující.
- Aplikace v testech má stejný prefix i validaci jako běžící server, ze stejného kódu. Když z něj globální pipe zmizí, testy spadnou.
- Každý test si data vytvoří sám a nezávisí na seedu ani na jiném testu. Žádné id napevno.

## Co znáš a co je nové

**Znáš, píšeš sám** a ptáš se, když potřebuješ radu: Vitest, `describe`/`it`/`expect`, `beforeEach`, práci s Prismou.

**Nové, s ukázkou v [rychlokurzu 3](../course/03-e2e-tests.md)**: testovací databáze, aplikace v testu a past s `main.ts`, supertest, příprava dat v e2e testu. Kurz si přečti před začátkem.

Testovací databázi a konfiguraci e2e jsem připravil já (`.env.test`, projekt `e2e` ve `vitest.config.ts`, `test/global-setup.ts`, `test/test-env.ts`). Přečti si je, ať víš, co dělají, ale nic v nich neměň.

## Postup

1. **Spusť, co už je.** `npm run test:e2e` ve složce `api`. Poprvé se založí testovací databáze. Starý test `app.e2e-spec.ts` by měl projít.
2. **Sdílené nastavení.** Vytáhni prefix a globální pipe z `main.ts` do funkce `configureApp` v `src/app.setup.ts` a zavolej ji v `main.ts` (kurz, část 2). Ověř, že server dál funguje (`requests.http`).
3. **Kostra testu.** Založ `api/test/inquiries.e2e-spec.ts`: aplikace v `beforeAll` i s `configureApp`, `PrismaService` z aplikace, prázdná tabulka v `beforeEach`, zavření v `afterAll` (kurz, části 2 a 4).
4. **Detail.** Testy na 200, 404 a 400 (kurz, část 3).
5. **Změna stavu.** Úspěch s kontrolou databáze, dvakrát 400, 404.
6. **Seznam.** Dvě poptávky a pořadí od nejnovější.
7. **Starý test.** `app.e2e-spec.ts` testuje `GET /` s „Hello World!“. Uprav ho, ať používá `configureApp` a testuje `GET /api/health`.
8. **Mutační kontrola.** Zakomentuj globální pipe v `configureApp` a pusť `npm run test:e2e`. Které testy spadnou a proč? Pak ho vrať.

Commitů můžeš udělat víc, jeden za každý hotový kus.

## Mimo zadání

CI, které by e2e testy pouštělo samo, přijde v IA-7. React v IA-3.

## Na konci mi odpověz anglicky

Nahlas a nadiktovaně, jako kolegovi na callu. U každé odpovědi řekni **co** a hned **proč**.

1. What can your e2e tests catch that your unit tests can't? Give one example from this brief.
2. Why do the e2e tests run against their own database, and what stops them from wiping the development one?
3. Why does every test create its own inquiry and use the returned id instead of a fixed id like 1?

Potom klikni na **Kontrola**. Když projde, napiš „IA-2b hotovo“.
