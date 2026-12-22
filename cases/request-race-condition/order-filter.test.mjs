// 订单列表筛选的最小实验。Node.js 20+，无第三方依赖。
// node order-filter.test.mjs --naive    查看旧实现怎样失败
// node order-filter.test.mjs            用同一批测试验证修复
// 只模拟一个列表的请求与状态，不含 DOM、真实网络、路由或缓存。
import test from 'node:test'
import assert from 'node:assert/strict'

const naive = process.argv.includes('--naive')

function createList(fetchOrders) {
  let latest = 0
  const state = { status: 'all', rows: [], loading: false, error: null }

  async function select(status) {
    const id = ++latest
    const canWrite = () => naive || id === latest
    Object.assign(state, { status, rows: [], loading: true, error: null })
    try {
      const rows = await fetchOrders(status)
      if (canWrite()) state.rows = rows
    } catch (error) {
      if (canWrite()) state.error = error.message
    } finally {
      if (canWrite()) state.loading = false
    }
  }
  return { select, state }
}

// 测试主动安排每个请求完成的顺序，不依赖定时器或网速。
function setup() {
  const requests = []
  const list = createList(status => new Promise((resolve, reject) => {
    requests.push({ status, resolve, reject })
  }))
  return { ...list, requests }
}

test('正常选择已付款，显示对应的订单', async () => {
  const { select, requests, state } = setup()
  const b = select('paid')
  requests[0].resolve(['B-已付款'])
  await b
  assert.deepEqual(state, { status: 'paid', rows: ['B-已付款'], loading: false, error: null })
})

test('A 晚于 B 成功，不能覆盖 B 的列表', async () => {
  const { select, requests, state } = setup()
  const a = select('pending')
  const b = select('paid')
  requests[1].resolve(['B-已付款'])
  await b
  requests[0].resolve(['A-待付款'])
  await a
  assert.equal(state.status, 'paid')
  assert.deepEqual(state.rows, ['B-已付款'])
})

test('A 晚于 B 失败，不能给 B 显示错误提示', async () => {
  const { select, requests, state } = setup()
  const a = select('pending')
  const b = select('paid')
  requests[1].resolve(['B-已付款'])
  await b
  requests[0].reject(new Error('待付款接口超时'))
  await a
  assert.equal(state.error, null)
})

test('A 先结束时，B 的加载指示仍然可见', async () => {
  const { select, requests, state } = setup()
  const a = select('pending')
  const b = select('paid')
  requests[0].resolve(['A-待付款'])
  await a
  const duringB = state.loading
  requests[1].resolve(['B-已付款'])
  await b
  assert.equal(duringB, true)
  assert.equal(state.loading, false)
})

test('从待付款切到已付款再切回待付款，第一次的结果不能覆盖第三次', async () => {
  const { select, requests, state } = setup()
  const a1 = select('pending')
  const b = select('paid')
  const a2 = select('pending')
  requests[1].resolve(['B-已付款'])
  await b
  requests[2].resolve(['A2-最新待付款'])
  await a2
  requests[0].resolve(['A1-过期待付款'])
  await a1
  assert.deepEqual(state.rows, ['A2-最新待付款'])
})

test('当前请求失败仍要显示错误，重试成功后清除错误', async () => {
  const { select, requests, state } = setup()
  const b = select('paid')
  requests[0].reject(new Error('已付款接口超时'))
  await b
  assert.equal(state.error, '已付款接口超时')
  assert.equal(state.loading, false)
  const retry = select('paid')
  assert.equal(requests[1].status, 'paid')
  requests[1].resolve(['B-已付款'])
  await retry
  assert.deepEqual(state, { status: 'paid', rows: ['B-已付款'], loading: false, error: null })
})
