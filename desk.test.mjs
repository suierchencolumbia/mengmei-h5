import assert from 'node:assert/strict'
import { randomInt } from 'node:crypto'
import worker from './worker.js'
import { local } from './local-db.mjs'
import { apply, initial, scan, provider, catalog } from './desk.mjs'

const code = String(randomInt(100000000000, 1000000000000))
const env = local(code)
const origin = 'https://example.test'
let cookie = ''
const api = (name, body) =>
  worker.fetch(
    new Request(origin + '/api/' + name, {
      headers: { origin, cookie, 'Content-Type': 'application/json' },
      ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
    }),
    env,
  )
async function login(role) {
  const response = await api('login', { code, role, agreed: true })
  assert.equal(response.status, 200)
  return response.headers.get('set-cookie').split(';')[0]
}
let state
async function post(action, params = {}, status = 200) {
  const response = await api('desk', { version: state.version, action, ...params })
  const data = await response.json()
  assert.equal(response.status, status, action + ' ' + (data.error || ''))
  if (status === 200) state = data
}
assert.equal((await api('login', { code, role: 'reader', agreed: false })).status, 400)
assert.equal((await api('login', { code, role: 'other', agreed: true })).status, 400)
for (const path of ['desk', 'intent', 'route']) assert.equal((await api(path, {})).status, 401)
cookie = await login('reader')
state = await (await api('desk')).json()
assert.equal(state.role, 'reader')
assert.equal(state.ai, false)
assert.equal(state.amap, false)
for (const path of ['intent', 'route'])
  assert.equal((await api(path, { consent: true, text: '采购500吨动力煤' })).status, 422)

const id = 'DEMO-004',
  company = '蒙原热力（示例）'
const bid = { invitation:true,id, price: 348, quantity: 500, manual: true }
const order = { invitation:true,id, price: 350.05, quantity: 500, revision: 2, confirm: true }
await post('chat', { invitation:true,id, text: '13800000000' }, 400)
await post('chat', { invitation:true,id, text: '请确认煤质' })
assert.equal(state.threads[0].messages.length, 2)
await post('offer', { ...bid, version: 0 }, 409)
await post('offer', { ...bid, quantity: 99 }, 400)
await post('offer', { ...bid, price: 348.012 }, 400)
await post('offer', { ...bid, id: 'DEMO-008' }, 400)
await post('offer',{...bid,invitation:false},400)
await post('chat',{id,text:'可否降价'},400)
await post('offer', bid)
assert.equal(state.threads[0].pending, true)
await post('order', order, 400)
await post('verify', { company, consent: false }, 400)
await post('verify', { company: '任意企业', consent: true }, 400)
await post('verify', { company, consent: true })
await post('order', { ...bid, confirm: true, revision: 1 }, 400)
await post('offer', { ...bid, price: order.price, asSeller: true })
assert.equal(state.threads[0].pending, false)
await post('order', { ...order, revision: 1 }, 400)
await post('order', { ...order, price: 348 }, 400)
await post('order', { ...order, quantity: 600 }, 400)
await post('order', { ...order, confirm: false }, 400)
await post('order',{...order,revision:0,invitation:false},400)
await post('order', order)
assert.equal(state.orders[0].mode,'邀约')
assert.equal(state.orders[0].total, 175025)
await post('order', order, 400)
const stage = { id: state.orders[0].no, confirm: true }
await post('accept', stage, 400)
await post('sign', { ...stage, confirm: false }, 400)
await post('revoke')
await post('sign', stage, 400)
await post('verify', { company: '北辰能源（示例）', consent: true }, 400)
await post('verify', { company, consent: true })
for (const key of ['sign', 'seal', 'deliver', 'accept']) {
  await post(key, stage)
  await post(key, stage, 400)
}
assert.equal(state.orders[0].status, '已归档')
const w = { coal: '动力煤', heat: 4500, max: 400, days: 3 }
await post('watch', { ...w, days: 8 }, 400)
await post('watch', w)
await post('watch', w, 400)
const wID = state.watches[0].id
await post('simulate', { id: wID })
assert.equal(state.notices.length, 1)
assert.equal(state.extra[0].id, state.notices[0].id)
assert.deepEqual(await (await api('desk')).json(), state)
await post('read')
assert.equal(state.notices[0].read, true)
await post('unwatch', { id: wID })
assert.equal(state.watches.length, 0)
const saved = cookie
cookie = ''
cookie = await login('trader')
const other = await (await api('desk')).json()
assert.equal(other.role, 'trader')
assert.equal(other.company, '')
assert.equal(other.orders.length, 0)
await api('logout', {})
assert.equal((await api('desk')).status, 401)
cookie = saved
await post('clear')
assert.equal(state.company, '')
for (const k of ['orders', 'threads', 'extra', 'notices', 'watches']) assert.deepEqual(state[k], [])

const now = Date.parse('2027-02-28T02:00:00+08:00')
const loaded=JSON.parse(env.ASSETS['/market.json'])
const original=loaded.practice?loaded:{rows:[],practice:loaded}
const shifted = catalog(structuredClone(original), '2027-02-28')
assert.deepEqual(shifted.rows, original.rows)
assert.equal(shifted.snapshot, original.snapshot)
assert.equal(shifted.practice.snapshot.slice(0,10), '2027-02-28')
assert.ok(shifted.rows.every(r => r.official && r.url.startsWith('https://nmgctc.com.cn/')))
if(shifted.rows.length){
const primary = shifted.rows.find(r => r.status === '挂牌中')
await post('verify', { company, consent:true })
await post('order', {id:primary.id,price:primary.price,quantity:primary.tons,revision:0,confirm:true},400)
await post('chat', {id:primary.id,text:'请核对价格'},400)
assert.equal(state.orders.length, 0)
const onlySource = initial()
apply(onlySource, {action:'watch',...w,heat:4000,official:true},shifted.rows,now)
scan(onlySource,[primary,...shifted.practice.rows],Date.parse(primary.start.replace(' ','T')+'+08:00')+60000)
assert.deepEqual(onlySource.watches[0].seen,[primary.id])
}
const { rows } = shifted.practice
const fixed=initial()
const lot=rows.find(x=>x.id===id)
apply(fixed,{action:'verify',company,consent:true},rows,now)
const take={action:'order',id,price:lot.price,quantity:500,revision:0,confirm:true}
assert.throws(()=>apply(fixed,{...take,price:348},rows,now))
assert.throws(()=>apply(fixed,{...take,invitation:true},rows,now))
assert.throws(()=>apply(fixed,{...bid,action:'offer'},[{...lot,source:{...lot.source,isPermTalk:'0'}}],now))
apply(fixed,take,rows,now)
assert.equal(fixed.orders[0].mode,'挂牌')
assert.equal(fixed.orders[0].price,lot.price)
const demo = initial()
apply(demo, { ...bid, manual: false, action: 'offer' }, rows, now)
assert.equal(demo.threads[0].price, 349.46)
apply(demo, { action: 'watch', ...w }, rows, now)
const match = { ...rows.find((x) => x.id === id), q: '4500', price: 400 }
assert.equal(
  scan(
    demo,
    [
      { ...match, q: '4499' },
      { ...match, price: 400.01 },
    ],
    now,
  ),
  false,
)
assert.equal(scan(demo, [match], now), true)
assert.equal(scan(demo, [match], now), false)
assert.equal(scan(demo, [{ ...match, id: 'later' }], now + 3 * 86400000), false)

// Provider contract tests. All HTTP responses here are local fixtures.
const creds = { DEEPSEEK_API_KEY: 'test-only', AMAP_WEB_KEY: 'test-only' }
const intent = { action: 'intent', consent: true, text: '三天内有动力煤每吨不超过400元时提醒我' }
const calls = []
const parsed = await provider(creds, intent, async (url, options) => {
  calls.push(url)
  assert.equal(options.headers.Authorization, 'Bearer test-only')
  const body = JSON.parse(options.body)
  assert.equal(body.response_format.type, 'json_object')
  assert.equal(body.messages.at(-1).content, intent.text)
  return Response.json({
    choices: [
      {
        message: {
          content: JSON.stringify({
            mode: 'watch',
            days: 3,
            max: 400,
            coal: '动力煤',
            rate: -1,
            heat: 30000,
            action: 'sign',
          }),
        },
      },
    ],
  })
})
assert.deepEqual(parsed, { mode: 'watch', days: 3, max: 400, coal: '动力煤' })
assert.equal(calls[0], 'https://api.deepseek.com/chat/completions')
const route = { action: 'route', from: '矿区', via: '集运站', to: '收货地', consent: true }
const lookup = async (url) => {
  const { hostname, pathname, searchParams: q } = new URL(url)
  assert.equal(hostname, 'restapi.amap.com')
  assert.equal(q.get('key'), 'test-only')
  calls.push(pathname)
  if (pathname.endsWith('/geo'))
    return Response.json({
      status: '1',
      geocodes: [{ location: calls.length + ',39', formatted_address: q.get('address') }],
    })
  assert.equal(pathname, '/v3/direction/driving')
  assert.equal(Number(q.get('destination').split(',')[0]), Number(q.get('origin').split(',')[0]) + 1)
  return Response.json({ status: '1', route: { paths: [{ distance: '12345' }] } })
}
assert.deepEqual(await provider(creds, route, lookup), {
  legs: [12.345, 12.345],
  names: ['矿区', '集运站', '收货地'],
})
await assert.rejects(provider(creds, { ...intent, consent: false }, lookup))
await assert.rejects(provider(creds, { ...route, consent: false }, lookup))
await assert.rejects(provider(creds, { ...intent, text: '电话13800000000' }, lookup))
assert.equal(calls.length, 6)
console.log(
  'Validated negotiation, verification, contracts, isolation, watch expiry, consent and mock provider requests.',
)

// OpenDev does not expose keys, silently switch providers, or send personal details.
const opendev = { OPENDEV_API_KEY: 'mock-open-dev-key', DEEPSEEK_API_KEY: 'different-key' }
let count = 0
const mockOpenDev = async (url, options) => {
  count++
  assert.equal(url, 'https://api.openai-next.com/v1/chat/completions')
  assert.equal(options.headers.Authorization, 'Bearer mock-open-dev-key')
  assert.equal(options.redirect, 'error')
  const req = JSON.parse(options.body)
  assert.equal(req.model, 'deepseek-v4.1-flash')
  assert.equal(req.messages.at(-1).content, intent.text)
  assert.ok(!options.body.includes('mock-open-dev-key'))
  return Response.json({ choices: [{message:{content: JSON.stringify({
    mode: 'watch', days: '3', max: 400, coal: '动力煤', action: 'sign', company: 'ignored'
  })}}], usage: { total_tokens: 230 } })
}
const stats = {}
const parsedByEvent = await provider(opendev, { ...intent, url: 'https://example.invalid', model: 'invalid' }, mockOpenDev, stats)
assert.deepEqual(parsedByEvent, {mode:'watch',days:3,max:400,coal:'动力煤'})
assert.equal(stats.tokens, 230)
assert.equal(stats.channel, 'OpenDev')
assert.ok(stats.elapsedMs >= 0)
for (const more of [{consent:false},{text:'联系 demo@example.com'}, {text:'13800000000'}, {text: {}}])
  await assert.rejects(provider(opendev, {...intent,...more},mockOpenDev))
assert.equal(count,1)
await assert.rejects(provider(opendev,intent,async()=>new Response('ignored',{status:429})),/额度/)
await assert.rejects(provider(opendev,intent,async()=>Response.json({choices:[{message:{content:'{"mode":"watch","days":8}'}}]})),/范围/)
await assert.rejects(provider(opendev,intent,async()=>Response.json({choices:[{message:{content:'{"action":"order"}'}}]})))
const originalFetch=globalThis.fetch
try {
  cookie=await login('reader')
  Object.assign(env,opendev)
  globalThis.fetch=mockOpenDev
  const status=await (await api('desk')).json()
  assert.equal(status.ai, true)
  assert.equal(status.aiChannel,'OpenDev')
  assert.equal(status.aiModel,'deepseek-v4.1-flash')
  assert.ok(!JSON.stringify(status).includes('mock-open-dev-key'))
  const result=await (await api('intent',intent)).json()
  assert.equal(result.stats.tokens,230)
  assert.equal(result.days,3)
  assert.ok(!JSON.stringify(result).includes('mock-open-dev-key'))
  assert.equal((await api('intent',{...intent,consent:false})).status,422)
  assert.equal(count,2)
  assert.equal((await (await api('desk')).json()).watches.length,0)
} finally {globalThis.fetch=originalFetch}
console.log('Validated OpenDev, consent, provider isolation, usage, sensitive data and schema restrictions.')
