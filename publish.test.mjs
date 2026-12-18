import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { initial, apply, scan } from './desk.mjs'

const market = JSON.parse(readFileSync(new URL('./market.json', import.meta.url)))
const rows = (market.practice || market).rows
const mid = rows.find(r => r.id.startsWith('DEMO-') && r.mid).mid
const verify = { company: '蒙原热力（示例）', consent: true }
for (const mode of ['挂牌', '竞价']) for (const dir of ['销售', '采购']) {
  let now = Date.now()
  const state = initial()
  const act = (action, body = {}) => apply(state, { action, ...body }, [...state.extra, ...rows], now)
  const data = { mode, dir, mid, brand: '动力煤现货', coal: '动力煤', kind: '原煤',
    address: '乌审旗示例点', heat: 4200, tons: 500, price: 392, sulfur: 0.8, hours: 24 }
  assert.throws(() => act('publishSubmit', data))
  act('verify', verify)
  act('watch', { coal: '动力煤', heat: 4200, max: 392, days: 2, official: false })
  act('watch', { coal: '动力煤', heat: 4200, max: 392, days: 2, official: true })
  for (const bad of [{mode:'询价'}, {mode:'邀约'}, {tons:0}, {sulfur:11}, {price:-1}, {address:'<script>'}])
    assert.throws(() => act('publishSubmit', {...data, ...bad}))
  act('publishSubmit', data)
  const p = state.publications[0]
  const { id } = p
  const approve = {id, pass:true, checked:true}
  assert.equal(p.status, '待审核')
  assert.deepEqual(state.extra, [])
  assert.throws(() => act('publishList', {id}))
  assert.throws(() => act('publishReview', {id, pass:true}))
  act('publishReview', {id, pass:false, reason:'请核对单价和数量'})
  assert.equal(p.status, '已退回')
  assert.throws(() => act('publishList', {id}))
  act('publishSubmit', {...data, id, address:'乌审旗模拟煤场'})
  assert.equal(state.publications.length, 1)
  assert.equal(p.address, '乌审旗模拟煤场')
  act('publishReview', approve)
  assert.equal(p.status, '待上架')
  assert.equal(scan(state, state.extra, now), false)
  assert.deepEqual(state.extra, [])
  assert.throws(() => act('publishReview', approve))
  act('revoke')
  assert.throws(() => act('publishList', {id}))
  assert.throws(() => act('verify', {company:'北辰能源（示例）', consent:true}))
  act('verify', verify)
  now += 600000
  act('publishList', {id})
  assert.equal(p.listed, now)
  assert.equal(state.extra.length, 1)
  assert.equal(p.status, '已上架')
  assert.throws(() => act('publishList', {id}))
  assert.equal(state.extra[0].official, false)
  scan(state, state.extra, now)
  scan(state, state.extra, now)
  assert.equal(state.notices.length, dir === '销售' && mode === '挂牌' ? 1 : 0)
  const response = { id, tons:500, price:392, confirm:true }
  assert.throws(() => act('order', {...response, quantity:500}))
  assert.throws(() => act('publishRespond', {...response, confirm:false}))
  assert.throws(() => act('publishRespond', {...response, tons:10}))
  if (mode === '挂牌') {
    assert.throws(() => act('publishRespond', {...response, price:390}))
    act('publishRespond', response)
    assert.throws(() => act('publishRespond', response))
    const o = state.orders[0]
    assert.equal(o.total, 196000)
    assert.equal(o[dir === '销售' ? 'seller' : 'buyer'], verify.company)
    assert.notEqual(o.seller, o.buyer)
    for (const a of ['sign', 'seal', 'deliver', 'accept']) act(a, {id:o.no, confirm:true})
    assert.equal(o.status, '已归档')
    assert.equal(p.status, '已摘牌')
  } else {
    const step = dir === '销售' ? 1 : -1
    assert.throws(() => act('publishRespond', {...response, price:392-step}))
    act('publishRespond', response)
    assert.throws(() => act('publishRespond', response))
    act('publishRespond', {...response, price:392+step})
    assert.equal(p.bids, 2)
    assert.equal(state.orders.length, 0)
    now += 86400001
    assert.throws(() => act('publishRespond', {...response, price:392+2*step}))
  }
  act('clear')
  assert.equal(state.extra.length + state.publications.length, 0)
}
console.log('供需发布、退回重提、认证与上架隔离、订阅、挂牌签约和双向竞价验证通过')
