# Rychlokurz 3: e2e testy

V IA-2 jsi u unit testů narazil na hranici: odpověď 400 za špatné tělo jimi neotestuješ, protože pipe je zapnutý v `main.ts` a ten se v unit testu nespouští. E2E testy tuhle mezeru zavřou. Ukázky jsou zase na `Product`.

## Unit test vs. e2e test

| | Unit test (IA-1, IA-2) | E2E test (teď) |
|---|---|---|
| Co běží | jedna třída, závislosti jsou mocky | celá aplikace: pipe, controller, service, Prisma |
| Databáze | žádná, mock vrátí, co mu nastavíš | skutečná, testovací |
| Jak ho voláš | `service.findOne(5)` | HTTP požadavek `GET /api/products/5` |
| Co chytí | chybu v logice jedné metody | chybu ve spojení vrstev: chybějící pipe, špatná cesta, dotaz, který v databázi nefunguje |
| Rychlost | milisekundy | stovky milisekund |

Unit testů bývá hodně, e2e méně, jen na důležité cesty. Navzájem se nenahrazují.

**On the interview:** *"Unit tests check my logic in isolation with mocks. E2E tests send real HTTP requests to the whole app with a test database, so they catch wiring problems like a missing validation pipe."*

---

## 1. Testovací databáze

E2E testy do databáze zapisují a mažou v ní. Proto nikdy nesmí běžet proti vývojové databázi, natož produkční. Připravil jsem to za tebe (je to prostředí, ne úkol), ale měl bys vědět, co se děje:

- `api/.env.test` má vlastní `DATABASE_URL`: stejný Docker kontejner, jiná databáze `inquiry_admin_test`.
- `vitest.config.ts` má dva projekty, `unit` a `e2e`. Projekt `e2e` předá testovací databázi testům a před nimi spustí `test/global-setup.ts`. Ten pustí `prisma migrate deploy`, takže testovací databáze má vždycky aktuální schéma. Poprvé ji i založí.
- `test/test-env.ts` zastaví běh, když jméno databáze nekončí na `_test`. Pojistka proti tomu, aby někdo omylem přepsal `.env.test` na vývojovou databázi.

Proč `migrate deploy`, a ne `migrate dev`: testy se na nic neptají a nemají vytvářet nové migrace, jen použít ty z gitu. Stejně jako server.

---

## 2. Aplikace v testu a `main.ts`

Test si aplikaci postaví sám z `AppModule`:

```ts
const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
const app = module.createNestApplication();
await app.init();
```

**Past:** `main.ts` se v testu nespustí. Všechno, co je v něm, testovací aplikace nemá: prefix `/api` ani globální pipe. `GET /api/products/5` by vrátil 404 a validace by nefungovala.

Kopírovat ty řádky do testu je špatně: test by pak ověřoval svou vlastní kopii nastavení, ne to, co opravdu běží. Správně se nastavení vytáhne do jedné funkce a volají ji oba:

```ts
// src/app.setup.ts
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new SomePipe());
}
```

```ts
// main.ts
const app = await NestFactory.create(AppModule);
configureApp(app);
```

```ts
// v testu
const app = module.createNestApplication();
configureApp(app);
await app.init();
```

Do `configureApp` patří jen to, co mění chování požadavků. Věci jen pro běžící server (`listen`, `enableShutdownHooks`) zůstávají v `main.ts`.

**On the interview:** *"main.ts doesn't run in tests, so I moved the global prefix and pipes into one `configureApp` function. The app and the tests call the same code, so the tests check what really runs."*

---

## 3. Požadavky přes supertest

`supertest` pošle HTTP požadavek přímo do aplikace, bez spuštěného serveru na portu. Je už nainstalovaný.

```ts
import request from 'supertest';

// GET a kontrola stavu
await request(app.getHttpServer()).get('/api/products/abc').expect(400);

// PATCH s tělem, pak práce s odpovědí
const response = await request(app.getHttpServer())
  .patch(`/api/products/${product.id}`)
  .send({ price: 200 })
  .expect(200);

expect(response.body.product.price).toBe(200);
```

- `.get()`, `.post()`, `.patch()`, `.delete()` podle metody, cesta i s `/api`.
- `.send({...})` pošle tělo jako JSON.
- `.expect(200)` zkontroluje stav. Když nesedí, test spadne a vypíše, co přišlo.
- `response.body` je už rozparsovaný JSON. Kontroluješ ho běžným `expect`.

---

## 4. Data v testu

Každý test si připraví data, která potřebuje, a nesmí záviset na jiném testu ani na seedu.

```ts
let app: INestApplication;
let prisma: PrismaService;

beforeAll(async () => {
  // aplikaci postav jednou pro celý soubor, je to pomalé
  // ...
  prisma = app.get(PrismaService);
});

beforeEach(async () => {
  await prisma.product.deleteMany(); // každý test začíná s prázdnou tabulkou
});

afterAll(async () => {
  await app.close(); // zavře i spojení do databáze
});

it('PATCH saves the new price', async () => {
  const product = await prisma.product.create({ data: { name: 'Stůl', price: 100 } });

  await request(app.getHttpServer())
    .patch(`/api/products/${product.id}`)
    .send({ price: 200 })
    .expect(200);

  const saved = await prisma.product.findUnique({ where: { id: product.id } });
  expect(saved?.price).toBe(200);
});
```

- `app.get(PrismaService)` ti dá stejného klienta, kterého používá aplikace. Ten už míří na testovací databázi.
- **Id nikdy nepiš napevno.** Po `deleteMany` jde `autoincrement` dál (to jsi viděl u seedu), takže id 1 skoro nikdy existovat nebude. Vezmi id z toho, co ti vrátil `create`.
- U změny ověř i databázi (`findUnique` po požadavku), ne jen odpověď. Odpověď může tvrdit „uloženo“, i když se nic neuložilo.
- U odmítnutého požadavku (400) ověř, že se v databázi nic nezměnilo.
- Na „neexistující“ id stačí velké číslo, které v čisté tabulce určitě není.

**On the interview:** *"Each e2e test cleans the table and creates its own data, so tests don't depend on each other or on the seed. I take ids from what `create` returns, never hard-code them."*

---

## Spuštění

Ve složce `api`:

```powershell
npm run test:e2e
```

Docker s databází musí běžet (ikona Trénink ho spustí). Server na portu 3000 e2e testy nepotřebují, aplikaci si staví samy.
