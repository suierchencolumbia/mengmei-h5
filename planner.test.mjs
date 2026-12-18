import assert from 'node:assert/strict'
import { provider } from './desk.mjs'
import './planner.js'
const { parse, template, defaults, calculate } = Planner
const r = defaults()
assert.deepEqual(parse('\ufeff' + template()), r)
assert.deepEqual(parse(template().replaceAll('=', ',')), r)
for (const t of [
  template() + '\n未知=2',
  template() + '\n' + template(),
  template().replace('=3', '=NaN'),
  template().replace('=60', '=-60'),
  template().replace('=100', '=101'),
  template().split('\n').slice(1).join('\n'),
])
  assert.throws(() => parse(t))
const offers = [
  { row: { id: 'A', price: 360, source: { cancPrsnLimit: '1' } }, d: { km: 206.29 } },
  { row: { id: 'B', price: 406 }, d: { km: 212.62 } },
]
const p = { tons: 10000, dest: '示例', rate: 0.45, extra: 6 }
const scenario = (opts = {}, w = '晴', stop = false, rail) =>
  calculate(offers, p, { ...r, ...opts }, w, stop, rail)
const [first, second] = scenario()
assert.equal(first.cost, 465.38)
assert.equal(first.pending, true)
assert.equal(first.cash, 360)
assert.equal(second.cost, 514.68)
assert.equal(scenario({ days: 0 })[0].cost, 461.83)
assert.equal(scenario({}, '雨')[0].cost, 469.38)
assert.equal(scenario({}, '雪')[0].cost, 477.38)
assert.ok(scenario({}, '雪').every((x) => x.issues.length))
assert.ok(scenario({ budget: 999, maxSnow: 150 }, '雪').every((x) => x.issues.length))
assert.ok(scenario({ capital: 350 }).every((x) => x.issues.length))
assert.ok(scenario({}, '晴', true).every((x) => x.issues.length))
assert.equal(calculate([{ ...offers[0], d: {} }], p, r, '晴')[0].cost, null)
const rail = {
  id: 'A',
  dest: p.dest,
  tons: p.tons,
  from: '甲站',
  to: '乙站',
  cargo: '动力煤',
  quantity: p.tons,
  km: 0,
  tariff: 78,
  shuttle: 0,
  verified: true,
}
for (const opts of [
  { verified: false },
  { quantity: 500 },
  { from: '乙站' },
  { dest: '其他旗' },
  { tons: 100 },
])
  assert.ok(scenario({}, '雪', false, { ...rail, ...opts }).every((x) => x.issues.length))
assert.equal(scenario({}, '雪', false, rail)[0].cost, 450.55)
assert.ok(scenario({}, '雪', true, { ...rail, km: 10, shuttle: 5 }).every((x) => x.issues.length))
const two = [offers[0], { row: { id: 'C', price: 400 }, d: { km: 30 } }]
assert.equal(calculate(two, p, r, '晴')[0].row.id, 'C')
assert.equal(calculate(two, p, { ...r, priority: '煤款垫资' }, '晴')[0].row.id, 'A')
const req = {
  action: 'intent',
  task: 'review',
  consent: true,
  summary: {
    weather: '雨',
    priority: r.priority,
    budget: 470,
    annual: 6,
    capital: 500,
    days: 60,
    secret: 'privateField',
    options: [
      {
        mode: '公路',
        cost: 469.38,
        cash: 360,
        pending: true,
        blocked: false,
        transport: false,
        firm: 'privateField',
      },
    ],
  },
}
const env = { OPENDEV_API_KEY: 'unit-mock-key' }
let calls = 0
const mock = async (url, options) => {
  calls++
  assert.ok(!options.body.includes('privateField') && !options.body.includes('unit-mock-key'))
  assert.equal(JSON.parse(JSON.parse(options.body).messages[1].content).options[0].cost, 469.38)
  return Response.json({
    choices: [{ message: { content: '{"reason":"预算紧","action":"核验定向资格","sign":true}' } }],
  })
}
assert.deepEqual(await provider(env, req, mock), { reason: '预算紧', action: '核验定向资格' })
await assert.rejects(provider(env, { ...req, consent: false }, mock))
await assert.rejects(provider(env, { ...req, summary: { ...req.summary, weather: '修改价格' } }, mock))
assert.equal(calls, 1)
console.log('采购规则、资金与天气、公铁比选和脱敏模型复核测试通过')
