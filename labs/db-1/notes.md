# DB-1: moje poznámky

U každého 🎯 nejdřív tip, pak co se stalo doopravdy.

## 1. Primární klíč

- Tip: Ne, hledá se podle id=>Primary key což je určitý typ indexu 
- Výsledek:  Index Scan using lab_inquiries_pkey on lab_inquiries  (cost=0.42..8.44 rows=1 width=29) (actual time=0.082..0.083 rows=1 loops=1)
  Index Cond: (id = 123456)
  Planning Time: 0.164 ms
  Execution Time: 0.121 ms
  (4 rows)

## 2. Hledání podle e-mailu

- Tip: Nebude, bude to hledat řádek po řádku dokud to nenajde O(n)
- Bez indexu (čas, Rows Removed by Filter):
- S indexem:

## 3. Kdy index nepomůže

- `lower(email)` tip / výsledek:
- `ILIKE '%…%'` tip / výsledek:
- `status = 'done'` tip / výsledek:
- `status = 'new'` tip / výsledek:

## 4. Seznam z IA-5

- 4a tip / výsledek (oba dotazy):
- 4b můj index:
- Proč je `status` první:
- Pomůže i dotazu bez filtru?
- Které indexy potřebuje IA-5:

## 5. Cena indexu

- Tip:
- Velikost tabulky a indexů:
- INSERT bez indexů / se čtyřmi:

## 6. Offset a kurzor

- Tip:
- OFFSET 20 / OFFSET 190000:
- Můj dotaz s kurzorem:
- Čas s kurzorem:
- Proč v IA-5 offset:
