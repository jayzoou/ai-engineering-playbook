<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import type { components } from './api'
type Schema = components['schemas']
type Order = Schema['Order']
type Status = Schema['Status']
type Actor = Schema['Actor']['actor']
const people = { lin: '林遥', zhou: '周宁' }
const labels = {
  pending: '待付款',
  paid: '已付款',
  cancelled: '已取消',
} as const
const filters = ['', 'pending', 'paid', 'cancelled'] as const
const actor = ref<Actor>(),
  current = ref<Status | ''>(''),
  page = ref(1),
  q = ref(''),
  input = ref('')
const loading = ref(false),
  message = ref(''),
  data = ref<Schema['Page']>(),
  order = ref<Order>()
const modal = ref<HTMLDialogElement>(),
  busy = ref(false),
  sessionError = ref(''),
  detailError = ref('')
const pages = computed(() =>
  Math.max(Math.ceil((data.value?.total || 0) / 5), 1),
)
const price = (c: number) => '¥' + (c / 100).toFixed(2)
let last = 0

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const r = await fetch('/api/' + path, options)
  if (!r.ok) throw Error(String(r.status))
  return r.status === 204 ? (undefined as T) : r.json()
}
async function sign(name?: Actor) {
  sessionError.value = ''
  busy.value = true
  try {
    actor.value = (
      await request<Schema['Actor']>(
        'session',
        name
          ? {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ actor: name }),
            }
          : {},
      )
    ).actor
    await restore()
  } catch (e) {
    if (String(e) !== 'Error: 401')
      sessionError.value = '服务暂不可用，请检查连接后重试。'
  } finally {
    busy.value = false
  }
}
async function logout() {
  try {
    await request('session', { method: 'DELETE' })
    last++
    actor.value = undefined
    data.value = undefined
    loading.value = false
  } catch {
    sessionError.value = '退出失败，请重试'
  }
}
function query(status: Status | '', search: string, p: number) {
  const params = new URLSearchParams()
  if (status) params.set('status', status)
  if (search) params.set('q', search)
  params.set('page', String(p))
  return '?' + params.toString()
}
function change(status: Status | '', p = 1, search = q.value) {
  const url = query(status, search, p)
  if (url !== location.search) history.pushState(null, '', url)
  void restore()
}
async function restore() {
  if (!actor.value) return
  modal.value?.close()
  const id = ++last
  const params = new URLSearchParams(location.search)
  current.value = filters.find((x) => x === params.get('status')) || ''
  page.value = /^[1-9][0-9]{0,3}$/.test(params.get('page') || '')
    ? Number(params.get('page'))
    : 1
  input.value = q.value = (params.get('q') || '').trim().slice(0, 60)
  const url = query(current.value, q.value, page.value)
  history.replaceState(null, '', url)
  loading.value = true
  message.value = ''
  data.value = undefined
  try {
    const result = await request<Schema['Page']>('orders' + url)
    if (id === last) data.value = result
  } catch (e) {
    if (id === last) {
      if (String(e) === 'Error: 401') actor.value = undefined
      else message.value = '订单加载失败'
    }
  } finally {
    if (id === last) loading.value = false
  }
}
async function detail(o: Order) {
  const before = last
  busy.value = true
  detailError.value = ''
  try {
    const result = await request<Order>('orders/' + o.id)
    if (before !== last) return
    order.value = result
    modal.value?.showModal()
  } catch {
    if (before === last) message.value = '读取详情失败'
  } finally {
    busy.value = false
  }
}
async function cancel() {
  if (!order.value || busy.value) return
  busy.value = true
  try {
    await request('orders/' + order.value.id + '/cancel', { method: 'POST' })
    await restore()
  } catch (e) {
    detailError.value =
      String(e) === 'Error: 409'
        ? '订单状态已变化，请刷新。'
        : '取消结果待确认，请刷新。'
  } finally {
    busy.value = false
  }
}
onMounted(() => {
  void sign()
  window.addEventListener('popstate', restore)
})
onUnmounted(() => {
  last++
  window.removeEventListener('popstate', restore)
})
</script>
<template>
  <header>
    <span class="brand"><b>松</b> 松墨商店</span><small>订单工作台</small>
    <button v-if="actor" :disabled="busy" @click="logout">
      {{ people[actor] }} · 退出
    </button>
  </header>
  <main>
    <p v-if="sessionError" role="alert">{{ sessionError }}</p>
    <section v-if="!actor" class="welcome">
      <div class="eyebrow">SONGMO &nbsp; / &nbsp; 订单实验室</div>
      <h1>选择演示账号</h1>
      <p>试试让两个人打开同一条筛选链接，比较他们看到的订单。</p>
      <button
        v-for="(title, key) in people"
        :key="key"
        class="solid"
        :disabled="busy"
        @click="sign(key)"
      >
        {{ title }} 登录
      </button>
      <p class="muted">仅使用虚构数据 · 本地模拟登录</p>
    </section>
    <template v-else>
      <div class="bar">
        <h1>我的订单</h1>
        <form @submit.prevent="change(current, 1, input.trim())">
          <input
            aria-label="搜索订单"
            type="search"
            maxlength="60"
            v-model="input"
            placeholder="商品名称或订单号"
          />
          <button class="solid">搜索</button>
        </form>
      </div>
      <section>
        <nav aria-label="按状态筛选">
          <button
            v-for="v in filters"
            :key="v"
            :aria-pressed="v === current"
            @click="change(v)"
          >
            {{ v ? labels[v] : '全部' }}
          </button>
        </nav>
        <div v-if="message" role="alert" class="state">
          {{ message }} <button @click="restore">重试</button>
        </div>
        <div v-else-if="loading" class="state" role="status">正在读取订单…</div>
        <template v-else-if="data">
          <div v-if="!data.items.length && data.total > 0" class="state">
            当前页已超出范围 <button @click="change(current)">回到第一页</button>
          </div>
          <div v-else-if="!data.items.length" class="state">
            本页暂无订单 <button @click="change('', 1, '')">清空筛选</button>
          </div>
          <div class="list" v-else>
            <div class="row headings">
              <span>商品 / 订单号</span><span>下单日期</span
              ><span>订单金额</span><span>状态</span><span>操作</span>
            </div>
            <article class="row" v-for="o in data.items" :key="o.id">
              <div>
                <strong>{{ o.item }}</strong
                ><small class="number">#{{ o.id }}</small>
              </div>
              <time>{{ o.placed }}</time
              ><span class="price">{{ price(o.cents) }}</span>
              <span :class="['tag', o.status]">{{ labels[o.status] }}</span>
              <button :disabled="busy" @click="detail(o)">详情</button>
            </article>
          </div>
          <footer v-if="data.items.length">
            <span>共 {{ data.total }} 笔</span
            ><button
              aria-label="上一页"
              :disabled="page <= 1"
              @click="change(current, page - 1)"
            >
              ‹
            </button>
            {{ page }} / {{ pages }}
            <button
              aria-label="下一页"
              :disabled="page >= pages"
              @click="change(current, page + 1)"
            >
              ›
            </button>
          </footer>
        </template>
      </section>
      <p class="muted">
        分享地址栏链接只会保留查询条件，每个账号只显示自己的订单。
      </p>
    </template>
    <dialog ref="modal" aria-label="订单详情">
      <template v-if="order">
        <div class="eyebrow">订单 #{{ order.id }}</div>
        <h2>{{ order.item }}</h2>
        <p>
          {{ order.placed }} · {{ price(order.cents) }} ·
          {{ labels[order.status] }}
        </p>
        <p v-if="detailError" role="alert">
          {{ detailError }} <button @click="restore">刷新</button>
        </p>
        <button
          v-else-if="order.status === 'pending'"
          class="danger"
          :disabled="busy"
          @click="cancel"
        >
          取消订单
        </button>
        <button @click="modal?.close()">关闭</button>
      </template>
    </dialog>
  </main>
</template>
