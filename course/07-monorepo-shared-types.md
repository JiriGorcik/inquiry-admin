# Rychlokurz 7: Monorepo a sdílené typy

V IA-5 jsi seznam stavů napsal dvakrát: v API a ve webu. Když jeden přibude a druhý se zapomene, nic tě nevaruje a chyba se objeví až u uživatele. Řešení je jeden balíček se schématy a typy, který používá API i web. Nové jsou tři věci: npm workspaces, vlastní balíček a rozhodnutí, co sdílet. Ukázky jsou na `Product`.

## 1. npm workspaces: jeden projekt, víc balíčků

Teď má `api` i `web` vlastní `package.json`, `package-lock.json` a `node_modules`. S **workspaces** zůstane každá složka samostatný balíček, ale instaluje se jednou, v kořeni:

```json
{
  "name": "shop",
  "private": true,
  "workspaces": ["shared", "api", "web"]
}
```

- **Jeden `package-lock.json` v kořeni.** Ty ve složkách smaž, jinak se verze rozjedou.
- **Jeden `node_modules` v kořeni.** npm do něj dá balíčky všech složek. Do `api/node_modules` dá jen to, co se s ostatními nesnese (třeba jiná verze TypeScriptu).
- **`npm install` se pouští v kořeni.** Na konkrétní balíček míří `-w`: `npm install zod -w api`, `npm run build -w @shop/shared`.
- **Vlastní balíčky se propojí odkazem.** V `node_modules/@shop/shared` není kopie, ale odkaz na složku `shared`. Změna v ní je hned vidět.

Na Windows nejdřív **zastav API a web** (zavři jejich okna). Běžící server drží soubory v `node_modules` zamčené a mazání selže.

**On the interview:** *"It's a monorepo with npm workspaces: one install and one lockfile in the root, and the web and the API depend on a shared package that is linked, not copied."*

## 2. Sdílený balíček

```
shared/
  package.json
  tsconfig.json
  src/
    index.ts      // export * from './product.js';
    product.ts    // schémata a typy
```

```json
{
  "name": "@shop/shared",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "default": "./dist/index.js"
    }
  },
  "scripts": {
    "build": "tsc",
    "dev": "tsc --watch",
    "prepare": "tsc"
  },
  "dependencies": { "zod": "4.6.7" },
  "devDependencies": { "typescript": "^6.0.2" }
}
```

- **`name`** je to, co pak píšeš do importu: `from '@shop/shared'`. Zavináč a předpona jsou zvyk pro balíčky jednoho projektu.
- **`exports`** říká, co se při importu načte: typy pro TypeScript (`types`) a hotový JavaScript pro běh (`default`).
- **`prepare`** se spustí po každém `npm install`, takže po čerstvé instalaci je balíček rovnou sestavený.
- **Verze `zod` stejná jako v `api`.** Pak je v `node_modules` jen jedna kopie a schémata se chovají všude stejně.

```json
{
  "compilerOptions": {
    "target": "ES2023",
    "module": "nodenext",
    "moduleResolution": "nodenext",
    "rootDir": "src",
    "outDir": "dist",
    "declaration": true,
    "strict": true,
    "skipLibCheck": true,
    "verbatimModuleSyntax": true
  },
  "include": ["src"]
}
```

`declaration: true` vytvoří vedle `.js` i `.d.ts`, tedy typy. Importy mezi soubory v `shared` končí na `.js` jako v API.

**Proč zkompilovaný JavaScript, a ne rovnou `.ts`?** Vite si TypeScript z balíčku přeloží sám, ale Nest přeloží jen svoji složku `src` a pak spouští obyčejný Node. Ten by na `.ts` z cizího balíčku narazil. Hotový JavaScript funguje v obou.

**Použití:** do `dependencies` v `api` i `web` přidej `"@shop/shared": "*"` (hvězdička znamená „ten z workspace“) a v kořeni spusť `npm install`. Pak:

```ts
import { createProductSchema, type Product } from '@shop/shared';
```

**Vývoj:** `npm run dev -w @shop/shared` hlídá změny a přestaví `dist` po každém uložení. Web to přes Vite pozná sám. Nest ale hlídá jen svoje soubory, takže ho spusť tak, aby Node restartoval i po změně v balíčku:

```json
"start:dev": "nest start --watch --exec \"node --watch\""
```

`node --watch` restartuje server, když se změní kterýkoli načtený soubor, tedy i `shared/dist`.

**On the interview:** *"The shared package is compiled to JavaScript with type declarations, because the Nest app runs on plain Node. In development a watcher rebuilds it and both apps reload."*

## 3. Co sdílet a co ne

Sdílej **smlouvu mezi webem a API**, tedy to, co jde po síti:

| Sdílet | Proč |
|---|---|
| Výčty (stavy, druhy) | Jedno místo pro hodnoty, na které se ptají obě strany |
| Schéma těla požadavku (POST, PATCH) | API podle něj vrací 400, web podle něj ukazuje chyby ve formuláři |
| Schéma query parametrů | Web ví, co smí poslat |
| Typ odpovědi | Web ví, co dostane |

**Nesdílej:**

- **Typy z Prismy.** Popisují databázi, ne odpověď. Prisma vrátí `createdAt` jako `Date`, ale JSON datum neumí, takže na web dorazí text. Typ odpovědi proto má `createdAt: string`.
- **Pravidla jen pro jednu stranu.** Web čte filtry z adresy a nesmysl tiše nahradí výchozí hodnotou (`.catch`). API má naopak na nesmysl vrátit 400. Jsou to dvě různá pravidla, ale web si přitom může vzít sdílený kousek:

```ts
import { visibilitySchema } from '@shop/shared';

const paramsSchema = z.object({
  visibility: visibilitySchema.optional().catch(undefined),
  page: z.coerce.number().int().min(1).catch(1),
});
```

**Databáze zůstává svým zdrojem.** Výčet v `schema.prisma` je pořád potřeba, protože podle něj vzniká sloupec. Když ale do sdíleného balíčku přidáš hodnotu, kterou databáze nezná, TypeScript v API zahlásí chybu u dotazu do Prismy. Nesoulad se tak nedostane dál.

## 4. Formulář se sdíleným schématem

Sdílené schéma může data i upravit, třeba z prázdného telefonu udělat `null`:

```ts
export const createProductSchema = z.object({
  name: z.string().trim().min(1, 'Vyplň název'),
  note: z.string().trim().nullish().transform((note) => note || null),
});
export type CreateProductInput = z.input<typeof createProductSchema>;  // co vyplní formulář
export type CreateProductBody = z.output<typeof createProductSchema>;  // co odejde po validaci
```

Schéma s `.transform` má dva typy: **vstup** (`note` je text, `null` nebo nic) a **výstup** (`note` je text nebo `null`). `z.infer` je výstup. Formulář potřebuje oba:

```tsx
const { register, handleSubmit } = useForm<CreateProductInput, unknown, CreateProductBody>({
  resolver: zodResolver(createProductSchema),
});
// handleSubmit((values) => …): values jsou už CreateProductBody, s note: string | null
```

Prostřední `unknown` je typ pro kontext resolveru, ten tu nepotřebuješ.

**On the interview:** *"Web and API share the contract: enums, request schemas and response types. Database types stay in the API, because JSON turns a Date into a string, and rules that belong to one side, like forgiving URL parsing, stay on that side."*
