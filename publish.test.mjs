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
  for (const bad of [{mode:'其他'}, {mode:'邀约'}, {tons:0}, {sulfur:11}, {price:-1}, {address:'<script>'}])
    assert.throws(() => act('publishSubmit', {...data, ...bad}))
  act('publishSubmit', data)
  let p = state.publications[0]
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
  p = state.publications[0]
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

for (const mode of ['竞价','询价','中长期']) for (const dir of ['采购','销售']) {
  const now=Date.now(),state=initial()
  const act=(action,data={})=>apply(state,{action,...data},[...state.extra,...rows],now)
  const year=Number(new Date(now+28800000).toISOString().slice(0,4))
  const term={parties:'三方合同',year,quota:800,counterparty:dir==='销售'?'示例电力公司':'示例供煤方',
    transport:'铁路',onList:true,authorized:true,railOK:true}
  const data={dir,mode,mid,brand:'年度动力煤',coal:'动力煤',kind:'原煤',address:'示例交付点',tons:500,
    price:392,heat:4200,sulfur:0.8,hours:24,...(mode==='中长期'?term:mode==='竞价'?{whole:'非整体',minimum:100}:{})}
  assert.throws(()=>act('publishSubmit',data))
  act('verify',verify)
  if(mode==='中长期')for(const bad of [{quota:499},{onList:false},{authorized:false},{railOK:false},{counterparty:'错误企业'}])
    assert.throws(()=>act('publishSubmit',{...data,...bad}))
  if(mode==='竞价')assert.throws(()=>act('publishSubmit',{...data,minimum:500}))
  act('publishSubmit',data)
  const {id}=state.publications[0]
  const bid={id,tons:500,price:392,confirm:true}
  const approval={id,pass:true,checked:true}
  assert.equal(state.extra.length,0)
  assert.throws(()=>act('publishList',{id}))
  assert.throws(()=>act('publishRespond',bid))
  act('publishReview',{id,pass:false,reason:'请核对煤质指标'})
  assert.throws(()=>act('publishList',{id}))
  act('publishSubmit',{...data,id})
  if(mode==='中长期')assert.throws(()=>act('publishReview',approval))
  act('publishReview',{...approval,termsChecked:true})
  assert.equal(state.extra.length,0)
  act('publishList',{id})
  const r=state.extra[0]
  assert.equal(r.mode,mode)
  assert.equal(r.dir,dir)
  assert.throws(()=>act('publishList',{id}))
  if(mode==='询价'){
    assert.equal(r.detail.quoteTims,'1')
    act('publishRespond',bid)
    assert.throws(()=>act('publishRespond',{...bid,price:420}))
    assert.equal(r.lastBid,392)
    assert.equal(state.orders.length,0)
  }else if(mode==='竞价'){
    assert.equal(r.detail.isWholeBar,'0')
    for(const tons of [99,501,101.5])assert.throws(()=>act('publishRespond',{...bid,tons}))
    act('publishRespond',{...bid,tons:200})
    assert.equal(r.lastTons,200)
  }else{
    assert.throws(()=>act('publishRespond',bid))
    assert.throws(()=>act('publishRespond',{...bid,price:389,counterparty:term.counterparty}))
    act('publishRespond',{...bid,counterparty:term.counterparty})
    assert.throws(()=>act('publishRespond',{...bid,counterparty:term.counterparty}))
    const o=state.orders[0]
    assert.equal(o.year,year)
    assert.equal(o[dir==='销售'?'buyer':'seller'],term.counterparty)
    const stage={id:o.no,confirm:true}
    for(const a of ['sign','seal'])act(a,stage)
    assert.throws(()=>act('deliver',stage))
    for(const a of ['agentSeal','deliver','accept'])act(a,stage)
    assert.equal(o.status,'已归档')
  }
}
console.log('非整体回应量、询价次数、中长期公示量、铁路登记、授权和三方会签验证通过')
