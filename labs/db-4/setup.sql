-- Lab DB-4: the coffee shop, as tables that Prisma maps (see schema.prisma)

CREATE TYPE order_status AS ENUM ('new', 'paid', 'shipped');

CREATE TABLE customers (
  id    serial PRIMARY KEY,
  email text NOT NULL UNIQUE,
  name  text NOT NULL,
  city  text NOT NULL
);

CREATE TABLE products (
  id    serial PRIMARY KEY,
  code  text NOT NULL UNIQUE,
  name  text NOT NULL,
  price int  NOT NULL CHECK (price > 0),   -- CZK
  stock int  NOT NULL CHECK (stock >= 0)
);

CREATE TABLE orders (
  id          serial PRIMARY KEY,
  customer_id int          NOT NULL REFERENCES customers (id),
  status      order_status NOT NULL DEFAULT 'new',
  created_at  timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX orders_customer_id_idx ON orders (customer_id);

CREATE TABLE order_items (
  order_id   int NOT NULL REFERENCES orders (id),
  product_id int NOT NULL REFERENCES products (id),
  quantity   int NOT NULL CHECK (quantity > 0),
  unit_price int NOT NULL,                  -- price at the time of the order
  PRIMARY KEY (order_id, product_id)
);

INSERT INTO customers (id, email, name, city) VALUES
  (1, 'jana@example.cz',   'Jana Nováková',  'Praha'),
  (2, 'petr@example.cz',   'Petr Svoboda',   'Brno'),
  (3, 'eva@example.cz',    'Eva Dvořáková',  'Brno'),
  (4, 'tomas@example.cz',  'Tomáš Černý',    'Ostrava'),
  (5, 'lucie@example.cz',  'Lucie Veselá',   'Praha'),
  (6, 'martin@example.cz', 'Martin Horák',   'Plzeň'),
  (7, 'klara@example.cz',  'Klára Marková',  'Brno'),
  (8, 'ondrej@example.cz', 'Ondřej Kučera',  'Praha');

INSERT INTO products (id, code, name, price, stock) VALUES
  (1, 'ET-YIRG',  'Ethiopia Yirgacheffe', 289, 14),
  (2, 'KE-NYERI', 'Kenya Nyeri',          319,  1),
  (3, 'CO-HUILA', 'Colombia Huila',       249, 25),
  (4, 'BR-CERR',  'Brazil Cerrado',       199, 40),
  (5, 'GT-ANTI',  'Guatemala Antigua',    269,  0),
  (6, 'FILTER',   'Paper filters',         89, 100);

INSERT INTO orders (id, customer_id, status, created_at) VALUES
  ( 1, 1, 'shipped', '2026-10-03 09:12+02'),
  ( 2, 2, 'shipped', '2026-10-11 18:40+02'),
  ( 3, 1, 'shipped', '2026-10-24 07:55+02'),
  ( 4, 3, 'shipped', '2026-11-02 12:03+01'),
  ( 5, 4, 'shipped', '2026-11-09 20:31+01'),
  ( 6, 2, 'shipped', '2026-11-15 08:47+01'),
  ( 7, 5, 'paid',    '2026-11-28 16:20+01'),
  ( 8, 1, 'paid',    '2026-12-02 10:05+01'),
  ( 9, 6, 'paid',    '2026-12-05 19:58+01'),
  (10, 3, 'paid',    '2026-12-09 11:14+01'),
  (11, 2, 'paid',    '2026-12-12 21:37+01'),
  (12, 4, 'new',     '2026-12-15 08:02+01'),
  (13, 5, 'new',     '2026-12-17 13:26+01'),
  (14, 2, 'new',     '2026-12-19 17:45+01'),
  (15, 6, 'new',     '2026-12-20 09:30+01');

INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES
  ( 1, 1, 2, 279), ( 1, 6, 1,  89),
  ( 2, 3, 1, 249),
  ( 3, 2, 1, 309), ( 3, 4, 2, 199),
  ( 4, 1, 1, 279),
  ( 5, 4, 3, 199), ( 5, 6, 2,  89),
  ( 6, 5, 1, 269), ( 6, 3, 1, 249),
  ( 7, 1, 1, 289),
  ( 8, 2, 1, 319), ( 8, 3, 2, 249), ( 8, 6, 1, 89),
  ( 9, 4, 1, 199),
  (10, 5, 2, 269),
  (11, 1, 1, 289), (11, 4, 1, 199),
  (12, 3, 1, 249),
  (13, 1, 2, 289), (13, 6, 1,  89),
  (14, 4, 2, 199),
  (15, 2, 1, 319);

ALTER SEQUENCE customers_id_seq RESTART WITH 9;
ALTER SEQUENCE products_id_seq RESTART WITH 7;
ALTER SEQUENCE orders_id_seq RESTART WITH 16;
