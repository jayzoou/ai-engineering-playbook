UPDATE demo_orders SET status='cancelled'
WHERE id=$1 AND owner=$2 AND status='pending'
RETURNING id,item,cents,status,to_char(placed,'YYYY-MM-DD') AS placed;
