\set ON_ERROR_STOP on
BEGIN;
DO $$ BEGIN
  IF current_database() <> 'orders_lab' THEN RAISE EXCEPTION 'Use an isolated orders_lab database'; END IF;
END $$;
CREATE TABLE IF NOT EXISTS demo_orders (
  id integer PRIMARY KEY,
  owner text NOT NULL CHECK (owner IN ('lin','zhou')),
  item text NOT NULL,
  cents integer NOT NULL CHECK (cents > 0),
  status text NOT NULL CHECK (status IN ('pending','paid','cancelled')),
  placed date NOT NULL
);
CREATE INDEX IF NOT EXISTS demo_by_owner ON demo_orders(owner,id DESC);
INSERT INTO demo_orders
SELECT base+i, actor, (ARRAY['便携录音笔','石墨色机械键盘','桌面收纳架','双口充电器','亚麻笔记本','无线耳机'])[1+i%6],
  (i*1741)%50000+3200, (ARRAY['pending','paid','cancelled'])[1+i%3], DATE '2026-12-01'+i
FROM (VALUES (1000,'lin'),(2000,'zhou')) AS actors(base,actor)
CROSS JOIN generate_series(1,18) AS s(i)
ON CONFLICT (id) DO NOTHING;
COMMIT;
