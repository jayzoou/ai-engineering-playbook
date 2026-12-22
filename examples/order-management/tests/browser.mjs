import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { randomInt } from 'node:crypto'
import pg from 'pg'
if (process.env.PGDATABASE !== 'orders_lab') throw Error('Use orders_lab')
const base = 'http://127.0.0.1:' + (process.env.WEB_PORT || 4187)
const browser = await chromium.launch()
const pool = new pg.Pool()
const id = randomInt(100000, 99999999)
let inserted = false
try {
  mkdirSync('test-results', { recursive: true })
  const p = await browser.newPage()
  p.setDefaultTimeout(5000)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  const button = (name) => p.getByRole('button', { name, exact: true })
  const rows = p.getByRole('article')
  const first = async (n) =>
    rows
      .first()
      .getByText('#' + n, { exact: true })
      .waitFor()
  await p.goto(base)
  await button('林遥 登录').click()
  await first(1018)
  for (const width of [1440, 1024, 390, 320]) {
    await p.setViewportSize({ width, height: 920 })
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    )
    await p.screenshot({
      path: 'test-results/' + width + '.png',
      fullPage: true,
    })
  }
  console.log('PASS real: login, four viewport widths')
  await p.goto(base+'/?status=paid&page=10')
  await p.getByText('当前页已超出范围').waitFor({timeout:2000})
  await button('回到第一页').click()
  await first(1016)
  assert.ok(p.url().endsWith('?status=paid&page=1'))
  await button('全部').click()
  await first(1018)
  await button('下一页').click()
  await first(1013)
  await button('已付款').focus()
  await p.keyboard.press('Enter')
  await first(1016)
  assert.ok(p.url().endsWith('?status=paid&page=1'))
  const shared = p.url()
  await p.reload()
  await first(1016)
  await p.goBack()
  await first(1013)
  assert.ok(p.url().endsWith('?page=2'))
  await p.getByRole('searchbox').fill('录音笔')
  await button('搜索').click()
  await first(1018)
  await button('待付款').click()
  await first(1018)
  assert.equal(new URL(p.url()).searchParams.get('q'), '录音笔')
  await button('已付款').click()
  await p.getByText('本页暂无订单').waitFor()
  await button('清空筛选').click()
  await first(1018)
  await button('详情').first().click()
  await p.getByRole('dialog').waitFor()
  await p.keyboard.press('Escape')
  await button('林遥 · 退出').click()
  await p.goto(shared)
  await button('周宁 登录').click()
  await first(2016)
  assert.equal(p.url(), shared)
  console.log(
    'PASS real: keyboard, URL, history, empty, detail, shared link by actor',
  )
  const slow = Promise.withResolvers(),
    seen = Promise.withResolvers()
  const pending = (url) =>
    url.pathname === '/api/orders' &&
    url.searchParams.get('status') === 'pending'
  await p.route(
    pending,
    async (route) => {
      const resp = await route.fetch()
      seen.resolve()
      await slow.promise
      await route.fulfill({ response: resp })
    },
    { times: 1 },
  )
  await button('待付款').click()
  await seen.promise
  await button('已付款').click()
  await first(2016)
  const late = p.waitForEvent('requestfinished', (r) =>
    pending(new URL(r.url())),
  )
  slow.resolve()
  await late
  await p.evaluate(
    () =>
      new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(() => r(0))),
      ),
  )
  const visible = await rows.allTextContents()
  assert.equal(visible.length, 5)
  assert.ok(visible.every((s) => s.includes('已付款')))
  await p.route(
    '**/api/orders?*',
    (r) => r.fulfill({ status: 503, body: 'down' }),
    { times: 1 },
  )
  await button('全部').click()
  await button('重试').click()
  await first(2018)
  console.log('PASS intercepted: late success, 503 and retry')
  await pool.query(
    "INSERT INTO demo_orders VALUES ($1,'zhou','浏览器测试夹具',500,'pending',current_date)",
    [id],
  )
  inserted = true
  await p.getByRole('searchbox').fill(String(id))
  await button('搜索').click()
  await first(id)
  await button('详情').click()
  await button('取消订单').click()
  await rows.getByText('已取消', { exact: true }).waitFor()
  const result = await pool.query(
    'SELECT status FROM demo_orders WHERE id=$1',
    [id],
  )
  assert.equal(result.rows[0].status, 'cancelled')
  assert.deepEqual(errors, [])
  console.log('PASS real: cancel from UI and verify database')
} finally {
  await browser.close()
  if (inserted)
    await pool.query(
      "DELETE FROM demo_orders WHERE id=$1 AND item='浏览器测试夹具'",
      [id],
    )
  await pool.end()
}
