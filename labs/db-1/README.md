# Lab DB-1: Jak databáze hledá řádky

V IA-5 přidáš index jedním řádkem a bude to fungovat. Tady uvidíš, **proč** to funguje, kdy index nepomůže a co stojí. Na tohle se ptají na pohovoru na mediora.

- **Čas:** 1 až 2 hodiny, klidně na dvakrát.
- **Kde:** samostatná databáze `inquiry_lab` s 200 000 poptávkami. Aplikace ani tvoje vývojová data se nezmění.
- **Co píšeš sám:** dva indexy a jeden dotaz (úlohy 4 a 6). Zbytek jen spouštíš a vysvětluješ si, co vidíš.

## Příprava

1. Musí běžet databáze: ve složce `inquiry-admin` spusť `docker compose up -d` (když už běží, nic se nestane).
2. Spusť `setup.cmd` v téhle složce. Založí databázi a vloží data (pár sekund).
3. Spusť `psql.cmd`. Otevře se **psql**, příkazová řádka Postgresu. Používá se ve firmách všude, kde se ladí databáze.

V psql:

| Co | Jak |
|---|---|
| zapnout měření času | `\timing on` (hned po otevření) |
| spustit dotaz | vlož ho a odešli; dotaz končí středníkem `;` |
| předchozí dotaz | šipka nahoru |
| seznam indexů | `\di` |
| konec | `\q` |
| dlouhý výstup | mezerník listuje, `q` ukončí |

Celý lab znovu od začátku: spusť znovu `setup.cmd`.

## Jak číst `EXPLAIN ANALYZE`

`EXPLAIN ANALYZE` před dotazem dotaz opravdu spustí a místo dat ukáže **plán**, tedy jak databáze řádky hledala:

```
 Limit  (actual time=19.4..19.4 rows=20 loops=1)
   ->  Sort  (actual time=19.4..19.4 rows=20 loops=1)
         Sort Key: created_at DESC, id DESC
         ->  Seq Scan on lab_inquiries  (actual time=0.01..16.7 rows=3953 loops=1)
               Filter: (status = 'new'::text)
               Rows Removed by Filter: 196047
 Execution Time: 19.5 ms
```

- **Čti zdola nahoru.** Nejhlubší krok běží první a předává řádky kroku nad sebou: přečti tabulku → seřaď → vezmi 20.
- **`Seq Scan`** = databáze prošla celou tabulku řádek po řádku. **`Index Scan`** = skočila do indexu.
- **`rows=`** = kolik řádků krok opravdu vrátil. **`Rows Removed by Filter`** = kolik jich přečetla zbytečně a zahodila. To je nejlepší ukazatel zbytečné práce.
- **`Sort`** = řazení v paměti. S dobrým indexem zmizí, protože index už je seřazený.
- **`Execution Time`** = jak dlouho dotaz běžel celkem. Čísla `cost=` přeskoč, jsou to odhady plánovače.

Časy se mezi spuštěními trochu liší. Sleduj řády (20 ms vs. 0,1 ms), ne desetiny.

## Pravidlo labu: nejdřív tip

Před každým dotazem s 🎯 si tipni, co se stane, a zapiš to jednou větou do `notes.md`. Pak spusť a dopiš, co se stalo doopravdy. Špatný tip je v pořádku, právě na něm se nejvíc naučíš.

---

## 1. Primární klíč

🎯 Projde databáze celou tabulku, když hledá jedno `id`?

```sql
EXPLAIN ANALYZE SELECT email FROM lab_inquiries WHERE id = 123456;
```

Pak spusť dotaz bez `EXPLAIN ANALYZE` a e-mail si zkopíruj, budeš ho potřebovat.

> **Proč:** primární klíč má index automaticky (`lab_inquiries_pkey`). Proto je hledání podle `id` rychlé vždycky, i když jsi žádný index nezakládal.

## 2. Hledání podle e-mailu

🎯 Bude hledání podle e-mailu stejně rychlé jako podle `id`?

```sql
EXPLAIN ANALYZE SELECT * FROM lab_inquiries WHERE email = 'sem-vloz-email';
```

Teď přidej index a spusť stejný dotaz znovu:

```sql
CREATE INDEX lab_email_idx ON lab_inquiries (email);
```

Zapiš si oba časy a `Rows Removed by Filter` před a po.

> **Proč:** index je seřazený seznam e-mailů a u každého odkaz na řádek. V seřazeném seznamu databáze najde hodnotu na pár kroků (jako ty slovo ve slovníku), místo aby četla 200 000 řádků.

## 3. Kdy index nepomůže

Index na `email` teď existuje. 🎯 U každého dotazu si tipni: `Seq Scan`, nebo `Index Scan`?

```sql
EXPLAIN ANALYZE SELECT * FROM lab_inquiries WHERE lower(email) = 'sem-vloz-email';
EXPLAIN ANALYZE SELECT * FROM lab_inquiries WHERE email ILIKE '%pokorna123%';
```

> **Proč:** index obsahuje e-mail **přesně tak, jak je uložený**, seřazený od prvního písmene. `lower(email)` je jiná hodnota, která v indexu není. A text „někde uprostřed“ v seřazeném seznamu najít nejde, stejně jako ve slovníku nenajdeš všechna slova, která obsahují „kol“. Obojí jde vyřešit: index přímo na `lower(email)`, nebo rozšíření `pg_trgm` na hledání uvnitř textu. Teď stačí vědět, že existují.

Třetí případ. Nejdřív se podívej, kolik je kterých stavů:

```sql
SELECT status, count(*) FROM lab_inquiries GROUP BY status;
CREATE INDEX lab_status_idx ON lab_inquiries (status);
```

🎯 Použije databáze index pro `done`? A pro `new`?

```sql
EXPLAIN ANALYZE SELECT * FROM lab_inquiries WHERE status = 'done';
EXPLAIN ANALYZE SELECT * FROM lab_inquiries WHERE status = 'new';
DROP INDEX lab_status_idx;
```

> **Proč:** když dotaz vrací skoro celou tabulku, je rychlejší ji prostě přečíst než pro každý řádek skákat z indexu do tabulky. O tom rozhoduje **plánovač**: podle statistik odhadne, kolik řádků dotaz vrátí, a vybere levnější cestu. Index tedy pomáhá hlavně u dotazů, které vrátí malou část tabulky.

## 4. Seznam z IA-5 (hlavní úloha)

Tohle jsou dva dotazy, které bude posílat tvůj seznam: bez filtru (výchozí „Všechny“) a s filtrem stavu.

```sql
EXPLAIN ANALYZE SELECT id, name, status, created_at FROM lab_inquiries
ORDER BY created_at DESC, id DESC LIMIT 20;

EXPLAIN ANALYZE SELECT id, name, status, created_at FROM lab_inquiries
WHERE status = 'new' ORDER BY created_at DESC, id DESC LIMIT 20;
```

Kvůli 20 řádkům databáze přečte všech 200 000 a seřadí je.

**4a.** Přidej index podle řazení a spusť oba dotazy znovu:

```sql
CREATE INDEX lab_created_idx ON lab_inquiries (created_at DESC, id DESC);
```

🎯 Zrychlí se oba? Podívej se u druhého dotazu na `Rows Removed by Filter`: co tam databáze dělá?

**4b. Napiš sám** index, se kterým dotaz s filtrem přečte jen těch 20 řádků, které vrátí (v plánu nebude `Rows Removed by Filter` ani `Sort`). Nápověda: index je seřazený nejdřív podle prvního sloupce, uvnitř stejné hodnoty podle druhého a tak dál. Jako telefonní seznam: příjmení, pak jméno.

**4c.** Odpověz si do `notes.md`:

- Proč ve tvém indexu musí být `status` jako první sloupec a ne poslední?
- Pomůže tvůj index i dotazu **bez** filtru? Proč?
- Seznam v IA-5 posílá oba druhy dotazů. Které indexy tedy aplikace potřebuje?

> **Pravidlo:** nejdřív sloupce, které filtruješ na přesnou hodnotu (`=`), potom sloupce, podle kterých řadíš, ve stejném pořadí a směru jako v `ORDER BY`.

## 5. Cena indexu

```sql
SELECT pg_size_pretty(pg_relation_size('lab_inquiries')) AS tabulka;
SELECT indexrelname AS index, pg_size_pretty(pg_relation_size(indexrelid)) AS velikost
FROM pg_stat_user_indexes WHERE relname = 'lab_inquiries';
```

Teď zápis. Pokus vloží 200 000 řádků do kopie tabulky nejdřív bez indexů, pak se čtyřmi. 🎯 Kolikrát pomalejší bude zápis se čtyřmi indexy?

```sql
CREATE TABLE lab_write_test (LIKE lab_inquiries);
INSERT INTO lab_write_test SELECT * FROM lab_inquiries;
TRUNCATE lab_write_test;

CREATE INDEX ON lab_write_test (email);
CREATE INDEX ON lab_write_test (name);
CREATE INDEX ON lab_write_test (created_at DESC, id DESC);
CREATE INDEX ON lab_write_test (status, created_at DESC, id DESC);
INSERT INTO lab_write_test SELECT * FROM lab_inquiries;

SELECT pg_size_pretty(pg_relation_size('lab_write_test')) AS tabulka,
       pg_size_pretty(pg_indexes_size('lab_write_test')) AS indexy;
DROP TABLE lab_write_test;
```

Porovnej časy obou `INSERT` (vypíše je `\timing`).

> **Proč:** každý index je další seřazený seznam. Při každém vložení, změně a smazání řádku ho databáze musí upravit, takže zápis se zpomalí a indexy zaberou místo, klidně víc než samotná data. Proto se indexuje podle dotazů, které aplikace opravdu posílá, ne „pro jistotu všechno“.

## 6. Stránkování: offset a kurzor

🎯 Bude dvacátá stránka stejně rychlá jako stránka 9 500?

```sql
EXPLAIN ANALYZE SELECT id, name, created_at FROM lab_inquiries
ORDER BY created_at DESC, id DESC LIMIT 20 OFFSET 20;

EXPLAIN ANALYZE SELECT id, name, created_at FROM lab_inquiries
ORDER BY created_at DESC, id DESC LIMIT 20 OFFSET 190000;
```

Podívej se na `rows=` u `Index Scan`. `OFFSET` řádky nepřeskočí, ale přečte a zahodí.

**Kurzor** se ptá jinak: „dej mi dalších 20 **za tímhle řádkem**“. Nejdřív si najdi poslední řádek stránky před tou hlubokou:

```sql
SELECT id, created_at FROM lab_inquiries
ORDER BY created_at DESC, id DESC LIMIT 1 OFFSET 189999;
```

**Napiš sám** dotaz, který vrátí stejných 20 řádků jako `OFFSET 190000`, ale bez `OFFSET`: jen řádky, které jsou v pořadí **za** tímhle řádkem. Nápověda: Postgres umí porovnat dvojici najednou, `(created_at, id) < ('…', …)`, a porovnává ji jako slova ve slovníku (nejdřív první hodnota, při shodě druhá). Spusť ho s `EXPLAIN ANALYZE` a porovnej čas.

Že vrací stejné řádky, ověříš takhle (výsledek musí být prázdný):

```sql
(SELECT id FROM lab_inquiries ORDER BY created_at DESC, id DESC LIMIT 20 OFFSET 190000)
EXCEPT
(tvůj dotaz, jen se sloupcem id);
```

🎯 Do `notes.md`: v IA-5 přesto použiješ offset. Proč? Co kurzor neumí?

> **Proč `id`:** kdyby dvě poptávky měly stejný čas, samotné `created_at` by nevědělo, kde přesně skončit, a řádek by se ztratil nebo zopakoval. Proto je `id` v řazení i v kurzoru.

---

## Na konci mi odpověz anglicky

Nahlas, jako kolegovi na callu. U každé odpovědi **co** a hned **proč**. Do poznámek se dívat můžeš.

1. How do you find out whether a query uses an index, and what do you look at in the plan?
2. Why does the order of columns in a composite index matter?
3. Give two cases where an index exists but the database does not use it, and say why.
4. What does an index cost?
5. Offset or cursor pagination: when do you use which?
6. **Growth:** the inquiry table grows to 50 million rows. What breaks first in the list and the search, and what would you change?

Pak mi napiš „DB-1 hotovo“ a pošli `notes.md`.
