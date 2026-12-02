-- DB-1 lab data: 200 000 inquiries in a separate database (inquiry_lab).
-- Same columns as the app's Inquiry, in snake_case so psql needs no quotes.

-- Plain plans that are easy to read: no parallel workers, no JIT.
SET max_parallel_workers_per_gather = 0;
SET jit = off;

DROP TABLE IF EXISTS lab_inquiries;

CREATE TABLE lab_inquiries (
  id         serial PRIMARY KEY,
  name       text NOT NULL,
  email      text NOT NULL,
  message    text NOT NULL,
  status     text NOT NULL CHECK (status IN ('new', 'done')),
  created_at timestamptz NOT NULL
);

-- Same data on every run.
SELECT setseed(0.42);

-- Even rows are women, odd rows men, so first name and surname match.
INSERT INTO lab_inquiries (name, email, message, status, created_at)
SELECT
  p.first || ' ' || p.last,
  lower(translate(p.first || '.' || p.last, 'ÁČĎÉĚÍŇÓŘŠŤÚŮÝŽáčďéěíňóřšťúůýž', 'ACDEEINORSTUUYZacdeeinorstuuyz')) || i || '@example.cz',
  'Dobrý den, poptávám ' || (ARRAY['web', 'e-shop', 'logo', 'správu webu', 'fotky'])[1 + i % 5] || '.',
  CASE WHEN random() < 0.02 THEN 'new' ELSE 'done' END,
  timestamptz '2026-12-01 12:00+01' - random() * interval '3 years'
FROM generate_series(1, 200000) AS i
CROSS JOIN LATERAL (
  SELECT
    CASE WHEN i % 2 = 0
      THEN (ARRAY['Jana', 'Eva', 'Lucie', 'Klára', 'Tereza', 'Anna'])[1 + (i / 2) % 6]
      ELSE (ARRAY['Petr', 'Tomáš', 'Martin', 'Jakub', 'Ondřej', 'Jiří'])[1 + (i / 2) % 6]
    END AS first,
    CASE WHEN i % 2 = 0
      THEN (ARRAY['Nováková', 'Dvořáková', 'Procházková', 'Veselá', 'Němcová', 'Pokorná', 'Kučerová'])[1 + (i / 12) % 7]
      ELSE (ARRAY['Svoboda', 'Černý', 'Kučera', 'Horák', 'Marek', 'Beneš', 'Fiala'])[1 + (i * 3) % 7]
    END AS last
) AS p;

-- Fresh statistics, so the planner knows how many rows and values there are.
ANALYZE lab_inquiries;

SELECT status, count(*) FROM lab_inquiries GROUP BY status ORDER BY status;
