SELECT id,item,cents,status,to_char(placed,'YYYY-MM-DD') AS placed
FROM demo_orders WHERE id=$1 AND owner=$2;
