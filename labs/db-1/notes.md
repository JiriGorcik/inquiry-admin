# DB-1: moje poznámky

U každého 🎯 nejdřív tip, pak co se stalo doopravdy.

## 1. Primární klíč

- Tip:
- Výsledek:

## 2. Hledání podle e-mailu

- Tip:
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
