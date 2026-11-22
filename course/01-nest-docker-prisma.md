# Rychlokurz: Nest, Docker, Prisma

Tři nástroje, na kterých stojí backend tohohle projektu. U každého najdeš, co to je, proč se používá, kde ho v projektu najdeš a jak bys ho vysvětlil na pohovoru.

## Jak teče požadavek

```
prohlížeč (React, web/)
  → GET /api/inquiries
  → Controller   přečte požadavek a vrátí odpověď           inquiries.controller.ts
  → Service      pravidla aplikace                          inquiries.service.ts
  → Prisma       přeloží volání na SQL                      prisma.service.ts
  → PostgreSQL   v Dockeru                                  compose.yaml
```

Je to stejné rozdělení do vrstev, jaké jsi navrhl v Inquiry Desk. Rozdíl je v tom, že tady ho Nest vyžaduje a pomáhá ti ho dodržet.

---

## 1. NestJS

**Co to je:** framework pro backend v Node a TypeScriptu. Pod ním běží Express, Nest k němu přidává strukturu.

**Tři stavební kameny:**

| Kámen | Co dělá | Ve vzorku |
|---|---|---|
| **Modul** (`@Module`) | Skupina, která patří k jedné věci, třeba poptávkám. Říká, jaké controllery a services k ní patří. | `src/app.module.ts` |
| **Controller** (`@Controller`, `@Get`) | Přiřadí adresu k metodě. Přečte parametry a vrátí odpověď. Žádná pravidla, žádné SQL. | `src/app.controller.ts` |
| **Provider / Service** (`@Injectable`) | Logika aplikace. Controller ji volá. | `src/app.service.ts` |

**Dekorátory** jsou to `@Něco` nad třídou nebo metodou. Popisují, co třída je: „tohle je controller na adrese `/inquiries`“, „tahle metoda odpovídá na GET“. Nest je při startu přečte a podle nich aplikaci poskládá.

**Dependency injection (DI)** je nejdůležitější pojem z celého Nestu. Podívej se do `app.controller.ts`:

```ts
constructor(private readonly appService: AppService) {}
```

Controller si `AppService` nevytváří přes `new`. Jen v konstruktoru napíše, že ho potřebuje, a Nest mu ho při startu předá. Proč se to tak dělá:

1. **Jedna instance pro celou aplikaci.** Třeba `PrismaService` drží spojení s databází a nechceš ho mít v každém souboru znovu.
2. **Testy.** V testu Nestu řekneš „místo skutečné databáze dej tomuhle service falešnou“. Service se nemusí nijak měnit.
3. **Volné vazby.** Controller neví, jak service vzniká ani na čem závisí. Jen ho používá.

Z Reactu to znáš jako `Context`: komponenta si hodnotu nevyrábí, dostane ji od providera výš ve stromu. DI v Nestu je stejný nápad, jen pro třídy na serveru.

**Příkazy:**

- `npm run start:dev`: spustí server a po každé změně ho restartuje.
- `npx nest g module inquiries`, `npx nest g controller inquiries`, `npx nest g service inquiries`: vygeneruje soubory a rovnou je zapojí do modulu.

**Na pohovoru:** „Nest dává backendu strukturu: moduly, controllery a services. Controller řeší HTTP, service logiku. Závislosti si třídy nevytvářejí samy, Nest jim je předá přes dependency injection, a díky tomu se dají snadno vyměnit v testech.“

---

## 2. Docker

**Co to je:** nástroj, který spustí program v **kontejneru**. Kontejner je izolovaný balík s programem a vším, co potřebuje. U nás je to PostgreSQL.

**Proč:** bez Dockeru bys PostgreSQL instaloval do Windows. Každý v týmu by pak měl jinou verzi a jiné nastavení. S Dockerem stačí jeden soubor a všichni mají stejnou databázi, na Windows, Macu i na serveru. Proto ho znají skoro všechny firmy.

**Pojmy:**

- **Image** je šablona, třeba `postgres:17-alpine`. Stáhne se z Docker Hubu.
- **Kontejner** je spuštěná image. Z jedné image jde spustit víc kontejnerů.
- **Volume** je místo, kam kontejner ukládá data. Bez něj by se data smazala spolu s kontejnerem.
- **Port** `5433:5432` znamená: port 5432 v kontejneru je u tebe vidět jako 5433. Jiné číslo je tam proto, aby se to nebilo s PostgreSQL, kdybys ho měl nainstalovaný i ve Windows.

**V projektu:** `compose.yaml` v kořeni. Popisuje jednu službu `db`: image, jméno, heslo, port a volume. Heslo `inquiry` je jen pro tvůj počítač, na serveru by bylo jiné a tajné.

**Příkazy** (v kořeni projektu, ikona Trénink je spouští sama):

- `docker compose up -d`: spustí databázi na pozadí.
- `docker compose ps`: ukáže, co běží.
- `docker compose down`: databázi zastaví, data zůstanou ve volume.
- `docker compose down -v`: zastaví ji a **smaže i data**. Hodí se, když chceš začít s čistou databází.

**Na pohovoru:** „Docker spouští programy v kontejnerech, takže prostředí je všude stejné. Lokálně tak pouštím databázi přes Docker Compose, a když se něco rozbije, smažu kontejner a mám čistou databázi.“

---

## 3. Prisma

**Co to je:** ORM, tedy knihovna mezi tvým kódem a databází. Místo SQL píšeš volání v TypeScriptu a Prisma ho přeloží:

```ts
prisma.inquiry.findMany({ orderBy: { id: 'desc' } })
// SELECT * FROM "Inquiry" ORDER BY id DESC
```

To SQL pod tím znáš ze SQL-1.

**Tři části:**

1. **Schéma** (`api/prisma/schema.prisma`). Tady popíšeš tabulky jako **modely**. Je to jediné místo pravdy o tom, jak databáze vypadá. Místo `CREATE TABLE` píšeš:
   ```prisma
   model Product {
     id        Int      @id @default(autoincrement())
     name      String
     price     Int
     note      String?          // ? = nepovinné, jako sloupec bez NOT NULL
     createdAt DateTime @default(now())
   }
   ```
2. **Migrace** (`npm run db:migrate`). Prisma porovná schéma s databází a vygeneruje SQL soubor se změnou, třeba `ALTER TABLE`. Soubor uloží do `prisma/migrations/` a spustí ho. Je to přesně to, co jsi v PD-4 psal ručně: kontrola v `pragma_table_info` a `ALTER TABLE`. Prisma si navíc pamatuje, které migrace už proběhly, a pustí jen nové. Migrace se commitují, aby je dostal každý.
3. **Client** (`PrismaService`). Z modelů vygeneruje typy, takže TypeScript ví, že `inquiry.email` je `string`, a překlep se ukáže hned v editoru. Po každé změně schématu se musí přegenerovat (`prisma generate`). Prisma 7 to po migraci sama nedělá, proto to `npm run db:migrate` v tomhle projektu spouští za tebe.

**V projektu:** `src/prisma/prisma.service.ts` a `prisma.module.ts` jsem připravil já. `PrismaService` je provider jako každý jiný, takže ho do svého service dostaneš přes konstruktor (DI).

**Příkazy** (ve složce `api`):

- `npm run db:migrate`: vytvoří a spustí migraci. Zeptá se na název, třeba `add_inquiry`.
- `npm run db:studio`: otevře v prohlížeči tabulky a data. Je to jako DBeaver, jen pro Prismu.

DBeaver funguje taky: PostgreSQL, `localhost`, port `5433`, databáze `inquiry_admin`, uživatel i heslo `inquiry`.

**Na pohovoru:** „Prisma je ORM. Schéma je jedno místo pravdy, z něj vznikají migrace i typy pro TypeScript. Migrace jsou v gitu, takže databáze je všude stejná, a pod tím pořád běží SQL, které umím přečíst.“
