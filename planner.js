'use strict'
globalThis.Planner = (() => {
  const spec = {
    labor: ['人工费（元/吨）', 3, 0, 1000],
    up: ['煤款预付（%）', 100, 0, 100],
    days: ['垫资（天）', 60, 0, 730, 1],
    annual: ['资金年利率（%）', 6, 0, 100],
    budget: ['成本上限（元/吨）', 470, 1, 10000],
    capital: ['垫资上限（万元）', 500, 1, 1000000],
    rain: ['雨天加价（元/吨）', 4, 0, 1000],
    snow: ['雪天加价（元/吨）', 12, 0, 1000],
    maxSnow: ['雪天公路上限（公里）', 250, 0, 10000],
    priority: ['优先条件', '综合成本', ['综合成本', '煤款垫资', '公路里程']],
  }
  const entries = Object.entries(spec)
  const defaults = () => Object.fromEntries(entries.map(([k, v]) => [k, v[1]]))
  function validate(o) {
    const out = {}
    for (const [k, [label, , min, max, step = 0.01]] of entries) {
      const v = o[k]
      if (Array.isArray(min)) {
        if (!min.includes(v)) throw Error(label + '请选 ' + min.join('、'))
        out[k] = v
        continue
      }
      if (
        !/^\d+(?:\.\d{1,2})?$/.test(String(v)) ||
        +v < min ||
        +v > max ||
        (step === 1 && !Number.isInteger(+v))
      )
        throw Error(label + '应为 ' + min + ' 至 ' + max + (step === 1 ? ' 的整数' : '，最多两位小数'))
      out[k] = Number(v)
    }
    return out
  }
  function parse(text) {
    const obj = Object.create(null)
    const lines = text
      .replace(/^\uFEFF/, '')
      .trim()
      .split(/\r?\n/)
    for (let line of lines) {
      if (!line.trim()) continue
      const vals = line.split(/[=,，：:]/).map((x) => x.trim())
      const k = entries.find(([, s]) => s[0] === vals[0])?.[0]
      if (!k || vals.length !== 2 || k in obj) throw Error('有未知、重复或格式错误的字段，请对照模板')
      obj[k] = vals[1]
    }
    return validate(obj)
  }
  const template = (o = defaults()) => entries.map(([k, v]) => v[0] + '=' + o[k]).join('\n')
  const round = (n) => Math.round((n + 1e-9) * 100) / 100
  const freight = (rate, km) => rate * km
  function calculate(offers, p, r, w, closed, rail) {
    const results = []
    for (const { row, d } of offers) {
      const principal = (row.price * r.up) / 100
      const cash = (principal * p.tons) / 10000
      const interest = (((principal * r.annual) / 100) * r.days) / 365
      const base = row.price + p.extra + r.labor + interest
      const add = (mode, freight, fee, weather, issues, km) => {
        const cost = freight == null ? null : round(base + freight + fee + weather)
        if (cost != null && cost > r.budget) issues.push('超预算 ' + numLocal(cost - r.budget) + ' 元/吨')
        if (cash > r.capital) issues.push('超垫资上限 ' + numLocal(cash - r.capital) + ' 万元')
        const pending = row.source?.cancPrsnLimit === '1'
        results.push({ row, d, mode, freight, weather, fee, km, interest, cash, cost, issues, pending })
      }
      const road = [],
        km = d.km
      if (!Number.isFinite(km)) road.push('缺公路里程')
      if (closed) road.push('公路暂停')
      if (w === '雪' && km > r.maxSnow) road.push('超过雪天限距')
      add(
        '公路',
        Number.isFinite(km) ? freight(p.rate, km) : null,
        d.fee || 0,
        w === '雨' ? r.rain : w === '雪' ? r.snow : 0,
        road,
        km,
      )
      if (rail && rail.id === row.id && rail.dest === p.dest && rail.tons === p.tons) {
        const issues = []
        if (!rail.verified || !rail.from || !rail.to || rail.from === rail.to || !rail.cargo)
          issues.push('待核站点、品名及当期报价')
        if (rail.quantity < p.tons) issues.push('车皮运量不足')
        if (closed && rail.km > 0) issues.push('公路短驳暂停')
        if (w === '雪' && rail.km > r.maxSnow) issues.push('短驳超过雪天限距')
        add(
          '铁路',
          rail.tariff,
          rail.shuttle,
          rail.km > 0 ? (w === '雨' ? r.rain : w === '雪' ? r.snow : 0) : 0,
          issues,
          rail.km,
        )
      }
    }
    const key = r.priority === '煤款垫资' ? 'cash' : r.priority === '公路里程' ? 'km' : 'cost'
    return results.sort(
      (a, b) =>
        Number(!!a.issues.length) - Number(!!b.issues.length) ||
        (a[key] ?? Infinity) - (b[key] ?? Infinity) ||
        (a.cost ?? Infinity) - (b.cost ?? Infinity),
    )
  }
  const numLocal = (v) => round(v).toFixed(2)
  let rules = defaults(),
    weather = '晴',
    halt = false,
    rail = null,
    imported,
    source = '示例规则',
    review = '',
    report,
    ctx,
    rev = 0
  function reset() {
    rules = defaults()
    weather = '晴'
    halt = false
    rail = null
    source = '示例规则'
    review = ''
    imported = null
    rev++
  }
  const option = (a, v) => a.map((n) => `<option ${n === v ? 'selected' : ''}>${esc(n)}</option>`).join('')
  function draw(c) {
    if (page !== 'plan') return false
    ctx = Assistant.context()
    if (
      rail &&
      (!ctx.offers.some((x) => x.row.id === rail.id) || rail.dest !== ctx.dest || rail.tons !== ctx.tons)
    )
      rail = null
    const p = ctx
    c.innerHTML = `<div class="narrow desk plan">
   <div class="switchline switchpages">${goBtn('到厂比价', 'assistant')}${goBtn('企业方案', 'plan', 'sel')}${goBtn('盯价提醒', 'watch')}</div>
   <section class="planCard"><div class="planLine"><h3>${esc(p.dest)} · ${num(p.tons)} 吨${esc(p.coal)}</h3>${goBtn('改需求', 'assistant', 'linkbtn')}</div>
   <p>Q ≥ ${p.heat}　公路 ${p.rate} 元/吨公里　装卸 ${p.extra} 元/吨</p>
   <div class="planLine">${['晴', '雨', '雪'].map((x) => button(x + '天', 'plWeather', x, x === weather ? 'active' : '')).join('')}<label><input type="checkbox" id="closed" ${halt ? 'checked' : ''}>暂停公路</label></div>
   <p>${practicing ? '模拟货源' : '官网快照'} · ${source} · ${rules.priority}优先<br>预付 ${rules.up}%　垫资 ${rules.days} 天　年利率 ${rules.annual}%　人工 ${rules.labor} 元/吨</p>
   <div class="planLine">${button('导入 / 改规则', 'plEdit')}${button('运力测算', 'plRate')}${button(rail ? '改铁路报价' : '加铁路报价', 'plRail')}</div></section>
   <div id="plResult" aria-live="polite"></div></div>`
    by('closed').onchange = (e) => {
      halt = e.target.checked
      compute()
    }
    compute()
    return true
  }
  function compute() {
    rev++
    review = ''
    report = calculate(ctx.offers, ctx, rules, weather, halt, rail)
    const best = report.find((x) => !x.issues.length)
    const current = best || report[0]
    const txt =
      report.length === 0
        ? '未匹配到货源'
        : best
          ? '优先核验 · ' + esc(best.row.mine) + ' / ' + best.mode
          : '建议暂缓采购'
    const msg = best
      ? (best.pending ? '定向挂牌，先确认受邀资格。' : '先核实货源有效期与挂牌资格。') +
        (best.mode === '铁路' ? '复核站到站报价和装卸安排。' : '复核实际货车里程、路况和承运价。')
      : ''
    const second = report.filter((x) => !x.issues.length)[1]
    let why = second
      ? `按${rules.priority}排序，与下一方案每吨相差 ${num(Math.abs(best.cost - second.cost), 2)} 元。`
      : best
        ? '仅一项通过成本、垫资和运输条件。'
        : ''
    by('plResult').innerHTML =
      `<section class="planCard decision"><small>本地测算　成本上限 ${num(rules.budget)} 元/吨 · 垫资上限 ${num(rules.capital)} 万元</small><h3>${txt}</h3>
  <p>${current ? (best ? why + msg : '没有可跟进的组合。请先处理下列限制，再重算。') : '请调整吨数、热值或煤种，整单挂牌不能拆买。'}</p>
  ${current ? button(Desk.state.ai ? 'AI 复核方案' : '查看复核清单', 'plReview', '', 'linkbtn') : ''}</section>
  ${report
    .map(
      (
        x,
      ) => `<section class="planCard"><div class="planLine"><h3>${esc(x.row.mine)} · ${x.mode}</h3><strong>${x.cost == null ? '待补价' : num(x.cost, 2) + ' 元/吨'}</strong></div>
  <p>${x.mode === '公路' ? (x.km != null ? esc(x.d.source) + ' ' + num(x.km, 2) + ' km × ' + ctx.rate : '里程未提供') : esc(rail.from) + ' → ' + esc(rail.to) + ' · ' + esc(rail.cargo) + ' · 短驳 ' + x.km + ' km'}${x.pending ? ' · 定向待核' : ''}</p>
  <div class="plNumbers">${[
    ['煤价', x.row.price],
    [x.mode === '公路' ? '运费' : '铁路费', x.freight],
    ['装卸等', ctx.extra + x.fee],
    ['人工', rules.labor],
    ['资金', x.interest],
    ['天气', x.weather],
  ]
    .map(([a, v]) => `<span>${a}<b>${v == null ? '—' : num(v, 2)}</b></span>`)
    .join('')}</div>
  <p>预付 ${num(x.cash, 2)} 万元　${x.cost == null ? '' : '预计总成本 ' + num((x.cost * ctx.tons) / 10000, 2) + ' 万元'}</p>
  <div class="planLine"><b>${x.issues.join(' · ') || '符合企业测算条件'}</b>${goBtn('看挂牌', 'detail/' + x.row.id, 'linkbtn')}</div></section>`,
    )
    .join('')}
  <section class="planCard"><h3>测算口径</h3><p>煤款预付额 × 年利率 × 垫资天数 ÷ 365 计入资金成本。综合单价按未舍入分项合计后取分，总成本按综合单价乘吨数。装卸等含中转或铁路短驳。未单列税差、损耗与平台费用。</p><p>天气由经办人选择，雨雪加价为每吨一次的公路假设，含铁路短驳。铁路仅纳入手填报价。方案仅供核验，不能下单。</p>${button('恢复示例规则并清空铁路报价', 'plReset', '', 'linkbtn')}</section>`
  }

  function refresh() {
    closeModal()
    draw(by('content'))
    window.scrollTo(0, 0)
  }
  function dialog(title, html, submit, fn) {
    modal(
      title,
      `<form class="plForm" id="plForm">${html}<button type="submit" class="redbtn block">${submit}</button></form>`,
    )
    by('plForm').onsubmit = (e) => {
      e.preventDefault()
      try {
        fn(Object.fromEntries(new FormData(e.target)))
      } catch (e) {
        pop(e.message)
      }
    }
  }
  function edit(o = rules, preview = false) {
    dialog(
      preview ? '确认导入的企业规则' : '企业规则 · 本次会话',
      `<p>按模板填写完整规则。文件只在本页读取，刷新后清除。请勿填写企业机密。</p>
  <div class="planLine">${button('下载示例模板', 'plDownload', '', 'linkbtn')}<label class="filelink">导入 TXT / CSV<input type="file" id="plFile" accept=".txt,.csv"></label></div>
  <div class="plFields">${entries.map(([k, [name, , min, max, step = 0.01]]) => `<label>${name}${Array.isArray(min) ? `<select name="${k}">${option(min, o[k])}</select>` : `<input type="number" name="${k}" min="${min}" max="${max}" step="${step}" value="${o[k]}" required>`}</label>`).join('')}</div>`,
      preview ? '确认导入并重算' : '应用规则并重算',
      (data) => {
        rules = validate(data)
        source = preview ? '导入规则' : '自定规则'
        refresh()
      },
    )
    const file = by('plFile')
    file.onchange = async () => {
      const f = file.files[0]
      if (!f) return
      try {
        if (f.size > 32768) throw Error('仅支持 32 KB 内的规则文件')
        const data = parse(await f.text())
        if (file.isConnected) edit(data, true)
      } catch (e) {
        file.value = ''
        if (file.isConnected) pop(e.message)
      }
    }
  }
  function localReview() {
    const x = report[0]
    if (!x) return ''
    const reasons = x.issues.length
      ? '先排除「' + x.issues.join('、') + '」等限制，不符合时请重新询运价或调整采购计划。'
      : '按' + rules.priority + '优先，先向挂牌方核验' + esc(x.row.mine) + '的可购资格与付款条款。'
    return `<p>${reasons}</p><p>${x.cost == null ? '里程缺失，请在比价页补充。' : '预算余量 ' + num(rules.budget - x.cost, 2) + ' 元/吨。'}若回款再晚 30 天，按当前预付额追加资金成本约 ${num((((x.cash * rules.annual) / 100) * 30) / 365, 2)} 万元。</p><p>${weather === '晴' ? '确认发运日路况。' : '核对交通管制及短驳可用性。'}${rail ? '请向承运人确认车皮和报价有效期。' : '铁路暂未参与比选，请补录本批次报价。'}</p>`
  }
  function reviewData() {
    return {
      weather,
      priority: rules.priority,
      days: rules.days,
      budget: rules.budget,
      capital: rules.capital,
      annual: rules.annual,
      options: report
        .slice(0, 3)
        .map((x) => ({
          mode: x.mode,
          cost: x.cost,
          cash: round(x.cash),
          pending: x.pending,
          blocked: !!x.issues.length,
          transport: x.issues.some((y) => !y.startsWith('超预算') && !y.startsWith('超垫资')),
        })),
    }
  }
  const actions = {
    plEdit: () => edit(),
    plReset: () => {
      reset()
      refresh()
    },
    plWeather: (x) => {
      weather = x
      refresh()
    },
    plDownload: () => {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob(['\uFEFF' + template()], { type: 'text/plain;charset=utf-8' }))
      a.download = '企业采购规则.txt'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 3000)
    },
    plRate: () => {
      dialog(
        '运力测算 · 本次公路运价',
        `<p>引用运力指数（元/吨公里），仅作参考。改价将同步到到厂比价。</p>
   <div class="planLine">${[5, 6, 7].map((i) => button(indexTabs[i] + ' ' + feed.indices[i].points.at(-1).value, 'plRef', i)).join('')}</div>
   <p>指数日期 ${esc(feed.indices[5].points.at(-1).date)}</p>
   <div class="plFields"><label>运价（元/吨公里）<input id="plRate" name="rate" value="${ctx.rate}" min="0.001" max="20" step=".001" type="number" required></label><label>装卸杂费（元/吨）<input name="extra" value="${ctx.extra}" min="0" max="10000" step=".01" type="number" required></label></div>
   ${goBtn('打开单笔运费测算', 'cost', 'linkbtn')}`,
        '更新并比选',
        (v) => {
          Assistant.applyRate(+v.rate, +v.extra)
          refresh()
        },
      )
    },
    plRef: (i) => {
      by('plRate').value = feed.indices[+i].points.at(-1).value
    },
    plFromCost: () => {
      const rate = by('costRate').value
      if (!(+rate >= 0.001 && +rate <= 20 && /^\d+(\.\d{1,3})?$/.test(rate)))
        return pop('运价须在 0.001–20 之间，最多三位小数')
      Assistant.applyRate(+rate)
      go('plan')
    },
    plRail: () => {
      if (!ctx.offers.length) return pop('请先调整采购条件，匹配货源')
      const fields = [
        ['from', '发站'],
        ['to', '到站'],
        ['cargo', '货物品名'],
        ['quantity', '可用运量（吨）', 1],
        ['tariff', '铁路费（元/吨）', 0.01],
        ['shuttle', '短驳合计（元/吨）', 0],
        ['km', '短驳合计（公里）', 0],
      ]
      dialog(
        '铁路报价 · ' + ctx.dest + ' ' + num(ctx.tons) + ' 吨',
        `<p>向承运方或 95306 核对站点、品名和当期运价。含短驳的线路需补全公里数。非实时铁路订舱。</p>
   <label>本次挂牌<select name="id">${ctx.offers.map(({ row }) => `<option value="${esc(row.id)}" ${rail?.id === row.id ? 'selected' : ''}>${esc(row.mine)} / ${row.price} 元 / ${esc(row.id)}</option>`).join('')}</select></label>
   <div class="plFields">${fields.map(([k, l, min]) => `<label>${l}<input name="${k}" ${min == null ? 'maxlength="30"' : `type="number" min="${min}" max="${k === 'quantity' ? 10000000 : 10000}" step="${k === 'quantity' ? 1 : '.01'}"`} required value="${esc(rail?.[k] ?? (k === 'cargo' ? ctx.coal : ''))}"></label>`).join('')}</div>
   <label><input type="checkbox" name="verified"> 模拟核实站点、品名、运力及报价有效期</label><p>未勾选时只展示待核费用，不作推荐。${rail ? button('移除铁路报价', 'plClear', '', 'linkbtn') : ''}</p>`,
        '加入本批比选',
        (v) => {
          for (const [k, , min] of fields) v[k] = min == null ? v[k].trim() : Number(v[k])
          if (!!v.km !== !!v.shuttle) throw Error('短驳费用和公里数需同时填写，直达均填 0')
          rail = { ...v, dest: ctx.dest, tons: ctx.tons }
          refresh()
        },
      )
    },
    plClear: () => {
      rail = null
      refresh()
    },
    plReview: () => {
      const o = reviewData()
      const summary =
        `<p>仅发送以下摘要给 ${esc(Desk.state.aiChannel)} / DeepSeek，最多三项。未附规则原文、矿名与地址。演示站为 HTTP，仅使用示例数据。</p><p>${o.weather}天，${o.priority}优先，垫资 ${o.days} 天，年息 ${o.annual}%，限 ${o.capital} 万元，预算 ${o.budget} 元/吨。</p>` +
        o.options
          .map(
            (v, i) =>
              `<p>${i + 1} · ${v.mode}　${v.cost ?? '—'} 元/吨，预付 ${v.cash} 万元。${v.pending ? '定向待核。' : ''}${v.blocked ? '已拦截。' : '可核查。'}${v.transport ? '运输条件不符。' : ''}</p>`,
          )
          .join('')
      modal(
        '采购复核清单',
        `<div class="plForm">${localReview()}${!Desk.state.ai ? '<p>当前仅使用本地计算。</p>' : review || summary + Desk.cta('同意发送摘要，生成复核建议', 'plAsk')}</div>`,
      )
    },
    plAsk: async (_, el) => {
      el.disabled = true
      el.textContent = '正在复核…'
      const version = rev
      try {
        const data = await Desk.api('intent', { task: 'review', summary: reviewData(), consent: true })
        if (version !== rev || !el.isConnected) return
        review = `<h3>DeepSeek · 复核建议</h3><p>${esc(data.reason)}</p><p>${esc(data.action)}</p><small>以本地校验与人工核实为准。建议不影响排序或交易。</small>`
        actions.plReview()
      } catch {
        if (el.isConnected) el.textContent = '在线复核未完成，已保留本地清单'
      }
    },
  }
  return { actions, draw, reset, parse, defaults, template, calculate, freight }
})()
