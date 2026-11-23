# IA-1: Klára vidí poptávky přes API

**Zadala:** Klára, obchod
**Odhad:** 90 až 120 minut, klidně na dvakrát
**Procvičíš:** první modul v Nestu, model a migrace v Prismě, seed, unit test service

> Chceme pro mě postavit aplikaci, kde budu mít všechny poptávky na jednom místě. Začněte prosím tím, aby šly poptávky vůbec přečíst. Obrazovku uděláte v dalším kroku.

Tohle je první zadání v Nestu, takže je vedené krok po kroku. Než začneš, přečti si [rychlokurz](../course/01-nest-docker-prisma.md). Ke každému kroku se pak můžeš vracet.

## Co má platit

- V Prismě je model poptávky s poli z tabulky níž. Databáze ho dostane migrací, která je uložená v `prisma/migrations`.
- Seed naplní databázi aspoň třemi ukázkovými poptávkami.
- `GET /api/inquiries` vrátí `{ "inquiries": [...] }` se všemi poptávkami od nejnovější.
- Kód pro poptávky je ve vlastním modulu: modul, controller, service.
- Service má vlastní unit test, který nesahá do skutečné databáze.

## Poptávka

| Pole | Typ | Povinné | Poznámka |
|---|---|---|---|
| `id` | celé číslo | ano | přiděluje databáze |
| `name` | text | ano | |
| `email` | text | ano | |
| `phone` | text | ne | |
| `service` | text | ano | id typu zakázky, třeba `kuchyne` |
| `message` | text | ano | |
| `status` | `new` nebo `done` | ano | nová poptávka má `new` |
| `createdAt` | datum a čas | ano | doplní databáze |

## Postup

1. **Model.** Do `api/prisma/schema.prisma` napiš model `Inquiry`. Vzor `Product` máš v rychlokurzu. Pro `status` použij `enum`, tedy výčet povolených hodnot:
   ```prisma
   enum Color {
     red
     blue
   }
   ```
   Pak ho v modelu použiješ jako typ: `color Color @default(red)`. Dokumentace: https://www.prisma.io/docs/orm/prisma-schema/data-model/models
2. **Migrace.** Ve složce `api` spusť `npm run db:migrate` a migraci pojmenuj `add_inquiry`. Otevři vygenerovaný `migration.sql` a přečti si ho. Poznáš v něm `CREATE TABLE` ze SQL-1?
3. **Seed.** Založ `api/prisma/seed.ts`, který přes `PrismaClient` vloží aspoň tři poptávky. Spustíš ho `npx prisma db seed`. Klienta v seedu vytvoříš stejně jako v `src/prisma/prisma.service.ts`. Dokumentace: https://www.prisma.io/docs/orm/prisma-migrate/workflows/seeding
4. **Modul.** Ve složce `api` spusť:
   ```
   npx nest g module inquiries
   npx nest g controller inquiries
   npx nest g service inquiries
   ```
   Podívej se, co vzniklo a co se změnilo v `app.module.ts`.
5. **Service.** Do konstruktoru si nech předat `PrismaService` a napiš metodu, která vrátí poptávky od nejnovější.
6. **Controller.** Metoda s `@Get()`, která zavolá service a vrátí `{ inquiries }`.
7. **Test.** Nest ti k service vygeneroval `inquiries.service.spec.ts`. V `Test.createTestingModule` místo skutečného `PrismaService` předej falešný objekt, například `{ provide: PrismaService, useValue: { inquiry: { findMany: vi.fn() } } }`. Ověř, že service vrátí to, co dal `findMany`, a že ho volá s řazením od nejnovější. Vygenerovaný test controlleru po kroku 6 spadne s „Nest can't resolve dependencies“. Přečti si tu chybu a oprav test stejným způsobem, falešným `InquiriesService`.
8. **Ověř to.** Otevři http://localhost:5173/api/inquiries. Požadavek jde přes Vite do Nestu a vrátí poptávky ze seedu. V `npm run db:studio` nebo v DBeaveru se podívej, jak tabulka vypadá v databázi.

Commitů můžeš udělat víc, jeden za každý hotový kus.

## Mimo zadání

Vytváření a úpravy poptávek, filtrování a obrazovka přijdou v dalších zadáních.

## Na konci mi odpověz anglicky

Odpověz nahlas a nadiktuj to, jako bys to vysvětloval kolegovi na callu. Na gramatice nezáleží, jde o to, aby to bylo srozumitelné.

1. Co je v Nestu dependency injection a k čemu ti tady pomohla v testu?
2. Proč je migrace uložená v gitu, a ne jen spuštěná u tebe?
3. Jaké SQL vygenerovala Prisma pro `status` a proč?

Potom klikni na **Kontrola**. Když projde, napiš „IA-1 hotovo“.
