-- 参数 owner、status、关键词、偏移量。单条语句使条数与列表共享快照。
WITH matched AS (
  SELECT id, item, cents, status, to_char(placed,'YYYY-MM-DD') AS placed FROM demo_orders
  WHERE owner = $1 AND ($2::text IS NULL OR status = $2)
    AND (strpos(lower(item), lower($3)) > 0 OR strpos(id::text, $3) > 0)
), page AS (SELECT * FROM matched ORDER BY id DESC LIMIT 5 OFFSET $4)
SELECT count(*)::int AS total,
       coalesce((SELECT json_agg(page ORDER BY id DESC) FROM page), '[]'::json) AS items
FROM matched;
