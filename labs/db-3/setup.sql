-- DB-3 lab data: the coffee shop from DB-2, now with stock and order statuses,
-- in a separate database (concurrency_lab).
SET client_min_messages = warning;

DROP TABLE IF EXISTS order_status_history, orders, products CASCADE;

CREATE TABLE products (
  id    serial PRIMARY KEY,
  code  text NOT NULL UNIQUE,
  name  text NOT NULL,
  stock int  NOT NULL CHECK (stock >= 0)
);

CREATE TABLE orders (
  id         int         PRIMARY KEY,
  customer   text        NOT NULL,
  status     text        NOT NULL CHECK (status IN ('new', 'paid', 'shipped')),
  updated_at timestamptz NOT NULL
);

CREATE TABLE order_status_history (
  id         serial      PRIMARY KEY,
  order_id   int         NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  status     text        NOT NULL CHECK (status IN ('new', 'paid', 'shipped')),
  changed_at timestamptz NOT NULL
);
CREATE INDEX order_status_history_order_id_idx ON order_status_history (order_id);

INSERT INTO products (code, name, stock) VALUES
  ('BR-SANTOS',  'Brazílie Santos',     40),
  ('ET-YIRGA',   'Etiopie Yirgacheffe', 25),
  ('CO-HUILA',   'Kolumbie Huila',      18),
  ('KE-NYERI',   'Keňa Nyeri',           1),
  ('GT-ANTIGUA', 'Guatemala Antigua',   12);

-- 20 orders: 1–6 new, 7–12 paid, 13–16 shipped, 17–20 imported from the old system.
INSERT INTO orders (id, customer, status, updated_at)
SELECT o,
       (ARRAY['Jana Nováková', 'Petr Svoboda', 'Eva Dvořáková', 'Tomáš Černý', 'Lucie Veselá'])[1 + o % 5],
       CASE WHEN o <= 6 THEN 'new'
            WHEN o <= 12 THEN 'paid'
            WHEN o <= 16 THEN 'shipped'
            WHEN o <= 18 THEN 'paid'
            ELSE 'shipped' END,
       timestamptz '2026-12-01 09:00+01' + o * interval '5 hours'
FROM generate_series(1, 20) AS o;

-- History for orders 1–16: 'new', then every later status they reached.
-- Orders 17–20 came from the old system without any history.
INSERT INTO order_status_history (order_id, status, changed_at)
SELECT o.id, s.status, timestamptz '2026-12-01 09:00+01' + o.id * interval '5 hours' + s.step * interval '1 hour'
FROM orders AS o
CROSS JOIN (VALUES (0, 'new'), (1, 'paid'), (2, 'shipped')) AS s (step, status)
WHERE o.id <= 16
  AND s.step <= CASE o.status WHEN 'new' THEN 0 WHEN 'paid' THEN 1 ELSE 2 END
ORDER BY o.id, s.step;
