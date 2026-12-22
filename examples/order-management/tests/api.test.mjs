import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { randomInt } from 'node:crypto'
import { readFileSync } from 'node:fs'
import pg from 'pg'
if (process.env.PGDATABASE !== 'orders_lab') throw Error('Use orders_lab')
const api = 'http://127.0.0.1:' + (process.env.API_PORT || 4811) + '/api'
const pool = new pg.Pool()
after(() => pool.end())
function client() {
  let cookie = ''
  return async (path, code = 200, method = 'GET', body) => {
    const r = await fetch(api + path, {
      method,
      headers: {
        cookie,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body && JSON.stringify(body),
    })
    if (r.headers.has('set-cookie'))
      cookie = r.headers.get('set-cookie').split(';')[0]
    const text = await r.text()
    assert.equal(r.status, code, path + ' ' + text.slice(0, 120))
    return text ? JSON.parse(text) : undefined
  }
}
const login = (actor = 'lin') => {
  const c = client()
  return c('/session', 200, 'POST', { actor }).then(() => c)
}
async function fixture(fn) {
  const id = randomInt(100000, 99999999)
  await pool.query(
    "INSERT INTO demo_orders VALUES ($1,'lin','测试夹具',500,'pending',current_date)",
    [id],
  )
  try {
    await fn(id)
  } finally {
    await pool.query(
      "DELETE FROM demo_orders WHERE id=$1 AND item='测试夹具'",
      [id],
    )
  }
}
test('会话、身份切换与退出', async () => {
  const c = client()
  await c('/orders', 401)
  await c('/session', 400, 'POST', { actor: 'other' })
  await c('/session', 200, 'POST', { actor: 'lin' })
  assert.equal((await c('/session')).actor, 'lin')
  await c('/session', 204, 'DELETE')
  await c('/orders', 401)
})
test('同一查询按身份隔离，详情和取消同样受限', async () => {
  const a = await login(),
    b = await login('zhou')
  for (const [c, base] of [
    [a, 1000],
    [b, 2000],
  ]) {
    const result = await c('/orders?status=paid&owner=lin')
    assert.equal(result.total, 6)
    assert.equal(result.items.length, 5)
    assert.ok(
      result.items.every(
        (x) => x.status === 'paid' && x.id > base && x.id < base + 100,
      ),
    )
    assert.deepEqual(await c('/orders/' + result.items[0].id), result.items[0])
  }
  await b('/orders/1018', 404)
  await b('/orders/1018/cancel', 404, 'POST')
  await a('/orders/1016/cancel', 409, 'POST')
})
test('分页、中文查询、空页和字面量匹配', async () => {
  const c = await login()
  const p = await c('/orders?page=2&status=paid')
  assert.deepEqual(
    p.items.map((x) => x.id),
    [1001],
  )
  assert.equal((await c('/orders?q=' + encodeURIComponent('录音笔'))).total, 3)
  assert.equal((await c('/orders?q=%25')).total, 0)
  assert.deepEqual(await c('/orders?page=10'), { total: 18, items: [] })
})
test('不合法参数不能悄悄扩大查询范围', async () => {
  const c = await login()
  for (const s of [
    'page=0',
    'page=01',
    'status=all',
    'status=paid&status=pending',
    'q=' + 'a'.repeat(61),
  ])
    await c('/orders?' + s, 400)
})
test('两个取消同时到达，只有一次成功', () =>
  fixture(async (id) => {
    const c = await login()
    const responses = await Promise.all(
      [1, 2].map(() =>
        fetch(api + '/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: '{"actor":"lin"}',
        }),
      ),
    )
    const orders = await Promise.all(
      responses.map((r) =>
        fetch(api + '/orders/' + id + '/cancel', {
          method: 'POST',
          headers: { cookie: r.headers.get('set-cookie').split(';')[0] },
        }),
      ),
    )
    assert.deepEqual(orders.map((r) => r.status).sort(), [200, 409])
    assert.equal((await c('/orders/' + id)).status, 'cancelled')
  }))
test('可控交错，先读后写会覆盖已付款，条件更新保留已付款', async () => {
  const guarded = readFileSync(
    new URL('../database/cancel.sql', import.meta.url),
    'utf8',
  )
  for (const safe of [false, true])
    await fixture(async (id) => {
      const c = await pool.connect(),
        pay = await pool.connect()
      try {
        await c.query('BEGIN ISOLATION LEVEL READ COMMITTED')
        const read = async () =>
          (await c.query('SELECT status FROM demo_orders WHERE id=$1', [id]))
            .rows[0].status
        assert.equal(await read(), 'pending')
        await pay.query(
          "UPDATE demo_orders SET status='paid' WHERE id=$1 AND status='pending'",
          [id],
        )
        const result = await c.query(
          safe
            ? guarded
            : "UPDATE demo_orders SET status='cancelled' WHERE id=$1 AND owner=$2",
          [id, 'lin'],
        )
        assert.equal(result.rowCount, safe ? 0 : 1)
        assert.equal(await read(), safe ? 'paid' : 'cancelled')
      } finally {
        await c.query('ROLLBACK')
        c.release()
        pay.release()
      }
    })
})
