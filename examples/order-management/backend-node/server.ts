import Fastify, { type FastifyRequest } from 'fastify'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import pg from 'pg'

if (process.env.PGDATABASE !== 'orders_lab')
  throw Error('Set PGDATABASE=orders_lab')
const db = new pg.Pool({ max: 6 })
const sql = (op: string) =>
  readFileSync(new URL('../database/' + op + '.sql', import.meta.url), 'utf8')
const list = sql('list'),
  detail = sql('detail'),
  cancel = sql('cancel')
const app = Fastify()
const sessions = new Map<string, string>()
const sid = (r: FastifyRequest) =>
  /(?:^|; *)lab=([a-f0-9-]+)/.exec(r.headers.cookie ?? '')?.[1] ?? ''
const actor = (r: FastifyRequest) => sessions.get(sid(r))
const cookie = (value: string) =>
  'lab=' +
  value +
  '; HttpOnly; SameSite=Strict; Path=/' +
  (value ? '' : '; Max-Age=0')
app.addHook('onRequest', async (_, reply) => {
  reply.header('Cache-Control', 'no-store')
})
app.setErrorHandler((err, _, reply) => {
  if (
    err instanceof Error &&
    'statusCode' in err &&
    Number(err.statusCode) < 500
  )
    return reply.code(400).send({ error: 'invalid' })
  app.log.error(err)
  return reply.code(500).send({ error: 'server' })
})
// Only synthetic identities. Never mount this role switcher in a deployed application.
app.post('/api/session', async (req, reply) => {
  const name = (req.body as { actor?: unknown })?.actor
  if (name !== 'lin' && name !== 'zhou')
    return reply.code(400).send({ error: 'invalid' })
  sessions.delete(sid(req))
  const key = randomUUID()
  sessions.set(key, name)
  reply.header('Set-Cookie', cookie(key))
  return { actor: name }
})
app.get('/api/session', async (req, reply) => {
  const name = actor(req)
  return name ? { actor: name } : reply.code(401).send({ error: 'login' })
})
app.delete('/api/session', async (req, reply) => {
  sessions.delete(sid(req))
  return reply.header('Set-Cookie', cookie('')).code(204).send()
})
app.get('/api/orders', async (req, reply) => {
  const name = actor(req)
  if (!name) return reply.code(401).send({ error: 'login' })
  const {
    status = null,
    page = '1',
    q = '',
  } = req.query as Record<string, unknown>
  if (
    (status !== null &&
      !['pending', 'paid', 'cancelled'].includes(String(status))) ||
    Array.isArray(status) ||
    typeof page !== 'string' ||
    !/^[1-9][0-9]{0,3}$/.test(page) ||
    typeof q !== 'string' ||
    [...q].length > 60
  )
    return reply.code(400).send({ error: 'invalid' })
  return (
    await db.query(list, [name, status, q.trim(), (Number(page) - 1) * 5])
  ).rows[0]
})
app.route({
  method: 'GET',
  url: '/api/orders/:id',
  handler: one,
})
app.route({
  method: 'POST',
  url: '/api/orders/:id/cancel',
  handler: one,
})
async function one(req: FastifyRequest, reply: import('fastify').FastifyReply) {
  const name = actor(req)
  if (!name) return reply.code(401).send({ error: 'login' })
  const { id } = req.params as { id: string }
  if (!/^[1-9][0-9]{0,9}$/.test(id) || Number(id) > 2147483647)
    return reply.code(404).send({ error: 'missing' })
  const args = [Number(id), name]
  if (req.method === 'POST') {
    const changed = await db.query(cancel, args)
    if (changed.rowCount) return changed.rows[0]
  }
  const result = await db.query(detail, args)
  if (!result.rowCount) return reply.code(404).send({ error: 'missing' })
  if (req.method === 'POST') return reply.code(409).send({ error: 'conflict' })
  return result.rows[0]
}
await app.listen({
  host: '127.0.0.1',
  port: Number(process.env.API_PORT ?? 4811),
})
