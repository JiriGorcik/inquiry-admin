-- DB-2 lab data: a small coffee e-shop in a separate database (schema_lab).
SET client_min_messages = warning;
-- It starts as one flat table, the way data often arrives from a spreadsheet export.

DROP TABLE IF EXISTS order_status_history, order_items, orders, products, customers, order_lines_flat CASCADE;

CREATE TABLE order_lines_flat (
  order_no       int           NOT NULL,
  ordered_at     timestamptz   NOT NULL,
  customer_email text          NOT NULL,
  customer_name  text          NOT NULL,
  product_code   text          NOT NULL,
  product_name   text          NOT NULL,
  product_tags   text          NOT NULL,  -- several values in one cell, comma-separated
  unit_price     numeric(10,2) NOT NULL,  -- price at the time of the order
  quantity       int           NOT NULL
);

WITH catalog (pos, code, name, tags, price) AS (
  VALUES
    (1,  'BR-SANTOS',   'Brazílie Santos',         'espresso,tmavé pražení',     289.00),
    (2,  'ET-YIRGA',    'Etiopie Yirgacheffe',     'filtr,světlé pražení',       349.00),
    (3,  'CO-HUILA',    'Kolumbie Huila',          'filtr,espresso',             319.00),
    (4,  'KE-NYERI',    'Keňa Nyeri',              'filtr,světlé pražení',       389.00),
    (5,  'GT-ANTIGUA',  'Guatemala Antigua',       'espresso',                   299.00),
    (6,  'IN-MONSOON',  'Indie Monsooned Malabar', 'espresso,tmavé pražení',     279.00),
    (7,  'CR-TARRAZU',  'Kostarika Tarrazú',       'filtr',                      339.00),
    (8,  'DECAF-CO',    'Kolumbie bez kofeinu',    'bez kofeinu,espresso',       309.00),
    (9,  'BLEND-HOUSE', 'Směs Domácí',             'espresso,směs',              259.00),
    (10, 'BLEND-MILK',  'Směs do mléka',           'espresso,směs,tmavé pražení', 249.00),
    (11, 'RW-HUYE',     'Rwanda Huye',             'filtr,světlé pražení',       369.00),
    (12, 'PE-CAJA',     'Peru Cajamarca',          'filtr,espresso',             309.00)
),
people AS (
  SELECT
    c,
    CASE WHEN c % 2 = 0
      THEN (ARRAY['Jana', 'Eva', 'Lucie', 'Klára', 'Tereza', 'Anna'])[1 + (c / 2) % 6]
      ELSE (ARRAY['Petr', 'Tomáš', 'Martin', 'Jakub', 'Ondřej', 'Jiří'])[1 + (c / 2) % 6]
    END AS first,
    CASE WHEN c % 2 = 0
      THEN (ARRAY['Nováková', 'Dvořáková', 'Procházková', 'Veselá', 'Němcová', 'Pokorná', 'Kučerová'])[1 + (c / 12) % 7]
      ELSE (ARRAY['Svoboda', 'Černý', 'Kučera', 'Horák', 'Marek', 'Beneš', 'Fiala'])[1 + (c * 3) % 7]
    END AS last
  FROM generate_series(1, 300) AS c
),
customers_src AS (
  SELECT
    c,
    first || ' ' || last AS name,
    lower(translate(first || '.' || last, 'ÁČĎÉĚÍŇÓŘŠŤÚŮÝŽáčďéěíňóřšťúůýž', 'ACDEEINORSTUUYZacdeeinorstuuyz')) || c || '@example.cz' AS email
  FROM people
),
orders_src AS (
  -- 1 000 orders, one every 17.5 hours from December 2024 to December 2026,
  -- each by one of the 300 customers.
  SELECT
    o,
    timestamptz '2024-12-10 09:00+01' + (o - 1) * interval '17 hours 30 minutes' AS ordered_at,
    1 + (o * 37) % 300 AS c
  FROM generate_series(1, 1000) AS o
)
INSERT INTO order_lines_flat
SELECT
  o.o,
  o.ordered_at,
  cs.email,
  -- The shop's old system, used until April 2025, could not store diacritics.
  CASE WHEN o.ordered_at < timestamptz '2025-04-01 00:00+02'
    THEN translate(cs.name, 'ÁČĎÉĚÍŇÓŘŠŤÚŮÝŽáčďéěíňóřšťúůýž', 'ACDEEINORSTUUYZacdeeinorstuuyz')
    ELSE cs.name
  END,
  p.code,
  p.name,
  p.tags,
  -- Prices went up by 10 % on 1 March 2026.
  CASE WHEN o.ordered_at >= timestamptz '2026-03-01 00:00+01' THEN round(p.price * 1.10) ELSE p.price END,
  1 + (o.o + k) % 3
FROM orders_src o
JOIN customers_src cs ON cs.c = o.c
-- One to three lines per order, each a different coffee.
CROSS JOIN LATERAL generate_series(1, 1 + o.o % 3) AS k
JOIN catalog p ON p.pos = 1 + (o.o * 7 + k * 5) % 12;

ANALYZE order_lines_flat;

SELECT count(*) AS lines, count(DISTINCT order_no) AS orders, count(DISTINCT customer_email) AS customers
FROM order_lines_flat;
