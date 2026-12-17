import assert from 'node:assert/strict'
import worker from './worker.js'
import { local } from './local-db.mjs'
import { randomInt } from 'node:crypto'
const code = String(randomInt(100000000000, 1000000000000)),
  env = local(code)
let cookie = '',
  site = 'https://local.test'
const query = (path, body, origin = site) =>
  worker.fetch(
    new Request(site + path, {
      headers: { cookie, origin, 'Content-Type': 'application/json' },
      ...(body
        ? {
            method: 'POST',
            body: JSON.stringify(
              path === '/api/login' ? { role: 'reader', agreed: true, ...body } : body,
            ),
          }
        : {}),
    }),
    env,
  )
const root = await query('/')
assert.match(await root.text(), /本地体验码/)
for (const path of [
  '/market.json',
  '/portal.json','/portal.js','/portal.css',
  '/geo.json',
  '/feed.json',
  '/routes.json',
  '/main.js',
  '/api/session',
  '/map.js',
  '/service.js',
])
  assert.equal((await query(path)).status, 401)
assert.equal((await query('/api/login', { code }, 'https://different.test')).status, 403)
assert.equal((await query('/api/login', { code: 'x' })).status, 400)
assert.equal((await query('/api/login', { code: '000000000000' })).status, 401)
const auth = await query('/api/login', { code })
assert.equal(auth.status, 200)
const set = auth.headers.get('set-cookie')
for (const attr of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Max-Age=604800'])
  assert.ok(set.includes(attr))
cookie = set.split(';')[0]
assert.equal((await query('/api/session')).status, 200)
const data = await (await query('/market.json')).json()
const rows=data.rows.length?data.rows:data.practice.rows
const portal=await (await query('/portal.json')).json()
const ids=[...portal.docs.map(d=>d.id),...portal.long.flows]
assert.equal(new Set(ids).size,ids.length)
for(const id of ids){
  assert.match(id,/^\d{1,21}$/)
  const a=await query('/article-'+id+'.json')
  assert.equal(a.status,200)
  assert.ok((await a.json()).length)
}
assert.ok(portal.lots.every(x=>x.price>=0&&x.tons>0))
assert.equal(new Set(portal.lots.map(d=>d.id)).size,portal.lots.length)
assert.ok(portal.docs.some(d=>d.group==='notice'))
assert.equal((await query('/article-999999.json')).status,404)
assert.ok(rows.length >= 8)
const feeds = (await (await query('/feed.json')).json()).indices
assert.equal(feeds.length, 8)
const routes = await (await query('/routes.json')).json()
assert.ok(rows.some((row) => row.mid && routes.points[row.mid]?.m.length === 9))
for (const mode of ['挂牌', '竞价', '询价']) assert.ok(rows.some((x) => x.mode === mode))
for (const resource of ['/worker.js', '/local-db.mjs', '/schema.sql', '/server.mjs'])
  assert.equal((await query(resource)).status, 404)
assert.match(await (await query('/')).text(), /main.js/)
assert.equal((await query('/worker/index.js')).status, 404)
assert.equal((await query('/api/logout', {})).status, 200)
assert.equal((await query('/market.json')).status, 401)
assert.equal((await query('/article-'+ids[0]+'.json')).status,401)
for (let i = 0; i < 10; i++)
  assert.equal((await query('/api/login', { code: '000000000000' })).status, 401)
assert.equal((await query('/api/login', { code: '000000000000' })).status, 429)
console.log('Validated gate, data protection, login, expiry setting, session, logout, and throttling.')
