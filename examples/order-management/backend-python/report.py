"""Export synthetic aggregates to stdout without customer records."""
import csv
import os
import sys

import psycopg

if os.getenv("PGDATABASE") != "orders_lab":
    raise SystemExit("Set PGDATABASE=orders_lab")
with psycopg.connect() as conn:
    out = csv.writer(sys.stdout)
    out.writerow(["actor", "status", "count", "sum_cents"])
    out.writerows(conn.execute("""
        SELECT owner,status,count(*),sum(cents) FROM demo_orders
        GROUP BY owner,status ORDER BY owner,status
    """))
