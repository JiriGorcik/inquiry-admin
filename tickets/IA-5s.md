# IA-5s: Jedno místo pro to, na čem se web a API musí shodnout

**Zadal:** tech lead
**Odhad:** 2 až 3 hodiny
**Procvičíš:** monorepo s npm workspaces, vlastní sdílený balíček, schémata a typy společné pro web i API

> Při IA-5 jsi seznam stavů psal dvakrát, v API i ve webu. Až přibude nový stav, někdo na jedno místo zapomene a nikdo ho nevaruje. Chceme jeden balíček, ze kterého bere API i web. Klára nic nového neuvidí, všechno má fungovat jako dřív.

## Co má platit

**Projekt**

- **V kořeni je `package.json` s workspaces** `shared`, `api` a `web`. Instaluje se jen v kořeni.
- **Jeden `package-lock.json` v kořeni.** Ve složkách `api` a `web` žádný není.

**Balíček `shared`** (jméno `@inquiry-admin/shared`)

- **Obsahuje:** seznam stavů a druhů zakázky, schéma nové poptávky, změny stavu a parametrů seznamu, typy `Inquiry` a `InquiryPage` (tvar odpovědi API).
- **`exports`** ukazuje na zkompilovaný JavaScript a na typy.
- **Po `npm install` se sestaví sám** a `npm run dev` ho při změně přestaví.
- **`api` i `web`** ho mají v `dependencies`.

**API**

- **Schémata bere ze `shared`.** Vlastní `z.object` ani seznam stavů v `api/src` nezůstane.
- **`start:dev`** restartuje API i po změně ve `shared`:
  ```json
  "start:dev": "nest start --watch --exec \"node --watch\""
  ```

**Web**

- **Stav, typy poptávky a schéma formuláře bere ze `shared`.** Vlastní typ `Inquiry` ani seznam stavů ve `web/src` nezůstane.
- **Čtení filtrů z adresy** (`.catch`) zůstává ve webu, ale stav v něm je ze `shared`.

**Chování se nemění:** testy a build API i webu projdou a formulář, seznam i filtry fungují jako po IA-5.

## Co znáš a co je nové

**Znáš:** zod schémata, `z.infer`, importy a exporty, `package.json`.

**Nové, s ukázkou v [rychlokurzu 7](../course/07-monorepo-shared-types.md):** npm workspaces, vlastní balíček s `exports`, `z.input` a `z.output` u formuláře. Kurz si přečti před začátkem.

## Postup

1. **Workspaces** (kurz, část 1). Nejdřív zavři okna „Inquiry Admin API“ a „Inquiry Admin web“. Pak:
   - v kořeni vytvoř `package.json` s workspaces,
   - smaž `package-lock.json` a `node_modules` ve složkách `api` a `web`,
   - v kořeni spusť `npm install`,
   - ověř, že `npm test` projde v `api` i ve `web`.
2. **Balíček `shared`** (kurz, část 2). Vytvoř `package.json`, `tsconfig.json` a `src/index.ts`, zatím jen se seznamem stavů. Přidej ho do `dependencies` v `api` i `web` a v kořeni znovu spusť `npm install`. Ve `shared/dist` se mají objevit soubory `.js` a `.d.ts`.
3. **API** (kurz, část 3). Přesuň schémata ze `inquiries.schemas.ts` do `shared` a importuj je odtud. Ve složce `api` projde `npm run build` a `npm test`.
4. **Web** (kurz, části 3 a 4). Typy, stav a schéma formuláře ze `shared`. Formulář dostane `z.input` a `z.output`. Ve složce `web` projde `npm run build` a `npm test`.
5. **Vývoj.** Změň `start:dev` v `api`, zavři okno „Inquiry Admin API“ a spusť **Trénink** (spustí i hlídání `shared`) a vyzkoušej si to: ve `shared` změň maximum `pageSize` na 50 a `?pageSize=60` v `requests.http` vrátí do pár sekund 400. Pak to vrať.

Nové testy nepotřebuješ, chování se nemění. Když starý test přestane jít kvůli importu typu, řeknu ti přesnou opravu.

## Na konci mi odpověz anglicky

Nahlas a nadiktovaně, jako kolegovi na callu. U každé odpovědi řekni **co** a hned **proč**. Do kódu se dívat nemusíš.

1. Why is the shared package compiled to JavaScript instead of the API importing its TypeScript files directly?
2. The web reads the filters from the URL with its own schema instead of the API's one. Why not use the same schema?
3. Prisma returns `createdAt` as a `Date`, but the shared `Inquiry` type says `string`. Why?
4. Someone adds a status `archived` only in the shared package. What happens, and what else has to change?

Potom klikni na **Kontrola**. Když projde, napiš „IA-5s hotovo“.
