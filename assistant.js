'use strict'
window.Assistant = (() => {
  const { block, pair, warn, cta } = Desk
  const coals = ['动力煤', '化工煤', '炼焦煤', '褐煤', '无烟煤']
  const comparison = () => '采购' + (practicing ? '500' : '10000') + '吨动力煤，4200大卡以上，送到乌审旗，运价0.45元/吨公里，装卸费6元/吨'
  const watching = '未来三天，动力煤4500大卡以上，挂牌价400元/吨以内提醒我'
  const oralSample = () => page === 'watch'
    ? '帮我盯三天动力煤，四千五百大卡以上，每吨不超过四百块就提醒我。'
    : '给乌审旗买' + (practicing ? '五百吨' : '一万吨') + '动力煤，热值至少四千二百大卡，每吨每公里四毛五，装卸每吨六块，帮我比一下到厂价。'
  const specs = {
    heat: ['最低热值（大卡）', 0, 9000, 1],
    tons: ['采购量（吨）', 1, 1000000, 1],
    rate: ['运价（元/吨公里）', 0, 20, 0.001],
    extra: ['装卸杂费（元/吨）', 0, 10000, 0.01],
    days: ['提醒天数（1–7）', 1, 7, 1],
    max: ['挂牌上限（元/吨）', 1, 9999, 0.01],
  }
  let prefs = { heat: 4200, coal: '动力煤', tons: 10000, rate: 0.45, extra: 6, days: 3, max: 400 }
  let dest = '',
    overrides = {},
    recognizer,
    requested = '',
    message = '',
    applied = '',
    lastSeat = '',
    freight = new Map()
  const field = (k, custom) => {
    const [t, min, max, step] = specs[k]
    return `<label>${t}<input name="${k}" type="number" inputmode="${step === 1 ? 'numeric' : 'decimal'}" min="${min}" max="${max}" step="${step}" value="${esc(custom ?? prefs[k])}" required></label>`
  }
  const option = (n, v) => `<option ${n === v ? 'selected' : ''}>${esc(n)}</option>`
  const seat = () => routes.seats.findIndex((s) => s.n === dest)
  function localIntent(text) {
    const days = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 }
    const x = text.normalize('NFKC').replace(/([一二两三四五六七八九十])天/g, (_, n) => days[n] + '天')
    const r = {}
    const coal = coals.find((c) => x.includes(c))
    if (coal) r.coal = coal
    const place =
      x.match(
        /(?:送到|运至|送往|运到)\s*([^，,。；;\s]{2,60}?)(?=[，,。；;\s]|运价|运费|装卸|$)/,
      )?.[1] || routes.seats.find((p) => x.includes(p.n))?.n
    if (place) r.dest = place
    const regex = {
      heat: /(?:[Qq热值]+\s*|至少\s*)(\d{4})|(\d{4})\s*(?:大卡|卡)/,
      max: /(?:限价|不高于|不超过|低于|最高|上限|挂牌价|价格)\s*(\d+(?:\.\d+)?)|(?:^|[^\d.])(\d{2,4}(?:\.\d+)?)\s*元(?!\/吨公里|每吨公里)/,
      days: /(\d+)\s*天/,
      tons: /(\d+)\s*吨(?!公里)/,
      rate: /(?:运价|每吨公里|运费)\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*元\/吨公里/,
      extra: /(?:装卸费|杂费|其他费用)\s*(\d+(?:\.\d+)?)/,
    }
    for (const [k, re] of Object.entries(regex)) {
      const m = x.match(re)
      if (m) r[k] = Number(m[1] ?? m[2])
    }
    if (/提醒|盯|蹲|订阅|通知/.test(x)) r.mode = 'watch'
    else if (/比价|采购|运到|送到|到厂/.test(x)) r.mode = 'compare'
    return r
  }
  function parse(raw, source) {
    if (!Object.keys(raw).length) {
      pop('未识别条件，请试用示例或填写下方表单')
      return
    }
    collect()
    const changes = []
    for (const k of ['coal', ...Object.keys(specs)]) {
      if (raw[k] != null) {
        prefs[k] = raw[k]
        changes.push(k === 'coal' ? '煤种' : specs[k][0].split('（')[0])
      }
    }
    if (raw.dest) {
      dest = raw.dest
      overrides = {}
      changes.push('目的地')
    }
    const target = raw.mode === 'watch' ? 'watch' : raw.mode === 'compare' ? 'assistant' : page
    message = source + '已识别' + changes.join('、') + '。其余沿用表单，请核对。'
    if (target !== page) {
      applied = target + '/'
      go(target)
    } else render(false)
    if (target === 'assistant') run()
  }
  function setExample(sample) {
    requested = sample
    if (by('need')) by('need').value = sample
    parse(localIntent(sample), '本地')
  }
  function collect() {
    const f = by('criteria')
    if (!f) return
    for (const [k, v] of new FormData(f)) {
      if (k === 'dest') {
        if (dest !== v.trim()) overrides = {}
        dest = v.trim()
      } else prefs[k] = k === 'coal' ? v : v === '' ? '' : Number(v)
    }
    requested = by('need')?.value || ''
  }
  async function resolveOnline() {
    const text = by('need').value.trim()
    if (!text) return pop('请先说出或填写需求')
    modal(
      '允许本次需求解析',
      warn('仅将下列需求文字' + (Desk.state.aiChannel === 'OpenDev' ? '经 OpenDev ' : '') +
        '发送给 DeepSeek。请移除精确住址、联系方式和商业秘密。解析只填写条件，订阅或下单需另行确认。') +
        warn('模型 · ' + esc(Desk.state.aiModel)) +
        `<p class="excerpt" id="intentPreview">${esc(text)}</p>${cta('确认发送并解析', 'askModel')}`,
    )
  }
  async function askModel(_, el) {
    el.disabled = true
    el.textContent = '正在解析…'
    const text = by('intentPreview').textContent
    try {
      const { stats, ...raw } = await Desk.api('intent', { text, consent: true })
      if (!el.isConnected) return
      closeModal()
      const time = stats ? (stats.elapsedMs / 1000).toFixed(2) + ' 秒' : ''
      const tokens = stats?.tokens ? ' · ' + stats.tokens + ' tokens' : ''
      parse(raw, 'DeepSeek · ' + time + tokens + '。')
    } catch (e) {
      if (!el.isConnected) return
      modal('在线解析未完成', warn(esc(e.message)) + warn('可保留原文，在本机识别并核对字段。') +
          cta('改用本地识别', 'retryLocal'))
    }
  }
  function listen() {
    const Engine = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!Engine) return pop('浏览器不支持语音识别，可使用键盘听写')
    if (recognizer) {
      recognizer.stop()
      return
    }
    modal(
      '允许本次语音输入',
      warn(
        '浏览器可能联网处理声音。本应用只把识别文字填入输入框，不保留录音。请避免说出姓名、电话和具体门牌。',
      ) + cta('开始说话', 'startVoice'),
    )
  }
  function startVoice() {
    closeModal()
    try {
      const rec = new (window.SpeechRecognition || window.webkitSpeechRecognition)()
      rec.lang = 'zh-CN'
      rec.interimResults = false
      rec.onresult = (e) => {
        if (by('need')) {
          by('need').value = e.results[0][0].transcript.slice(0, 250)
          requested = by('need').value
        }
      }
      rec.onend = () => {
        recognizer = null
        if (by('voice')) by('voice').classList.remove('listening')
      }
      rec.onerror = (e) => {
        if (e.error !== 'aborted') pop('未能听清，请检查授权或使用键盘听写')
      }
      rec.start()
      recognizer = rec
      by('voice').classList.add('listening')
    } catch {
      pop('当前设备请使用键盘听写')
    }
  }
  function promptBox(watch) {
    const supported = !!(window.SpeechRecognition || window.webkitSpeechRecognition)
    return `<section class="paper module prompt">
   <div class="spread"><h3>${icon('spark', 21)} 用一句话${watch ? '设置提醒' : '找煤'}</h3><small>${Desk.state.ai ? 'DeepSeek' : '本地识别'}</small></div>
   <div class="speech"><textarea id="need" maxlength="250" rows="3" placeholder="${esc(watch ? watching : comparison())}">${esc(requested)}</textarea>${button(icon('mic', 19), 'listen', '', 'mic', `id="voice" aria-label="语音输入" ${supported ? '' : 'disabled'}`)}</div>
   <div class="spread">${button('填入示例', 'example', watch ? 'watch' : 'compare', 'linkbtn')}<div>${button('本地识别', 'parseNeed', '', 'mini')}${Desk.state.ai ? button('AI 解析', 'online', '', 'mini ai') : ''}</div></div>
   ${Desk.state.ai ? `<div class="model-note">${button('试试口语示例', 'oralSample', '', 'linkbtn')}<span>填入后点“AI 解析”</span></div>` : ''}
   ${!supported ? '<small>当前浏览器可使用键盘听写</small>' : ''}
   ${message ? `<p class="hint" id="parseSummary" role="status">${esc(message)}</p>` : ''}</section>`
  }
  function criteria(watch) {
    return `<form id="criteria" class="fields"><div class="dual">
   <label>煤种<select name="coal">${coals.map((c) => option(c, prefs.coal)).join('')}</select></label>${field('heat')}
   ${watch ? field('max') + field('days') : field('tons') + field('rate') + field('extra') + `<label>收货地<input id="destination" name="dest" value="${esc(dest)}" list="seats" placeholder="输入地址或选旗区" maxlength="60" required><datalist id="seats">${routes.seats.map((p) => option(p.n)).join('')}</datalist></label>`}</div>
   ${
     watch
       ? warn(
           '按进行中的销售挂牌价匹配，含当前与新增场次。打开页面后每 30 秒检查，回到页面也会检查。仅站内提醒，最晚随本次登录到期。',
         )
       : `<div class="spread fileline"><label class="filelink">从文本导入地址<input type="file" id="addrFile" accept="text/plain,.txt"></label><small>仅在本机读取首行</small></div><div class="places">${routes.seats.map((p) => button(p.n, 'chooseSeat', p.n, p.n === dest ? 'sel' : '')).join('')}</div>
   <div class="spread">${button(icon('map', 16) + ' 地图选点', 'dest', '', 'linkbtn')}${goBtn('单笔运费测算' + icon('right', 14), 'cost', 'linkbtn')}</div>`
   }
   <button class="redbtn block">${watch ? '订阅盯价提醒' : '比较到厂价'}</button></form>`
  }
  function matches() {
    return rows.filter(
      (r) =>
        Desk.eligible(r) &&
        r.coal === prefs.coal &&
        Number(r.q) >= prefs.heat &&
        prefs.tons <= r.tons &&
        prefs.tons >= (r.source.isWholeOrder === '1' ? r.tons : r.source.minTrdVol),
    )
  }
  function distance(r) {
    if (overrides[r.id]) return overrides[r.id]
    if (CoalMap.dest()?.n === dest && CoalMap.km(r) != null)
      return { km: CoalMap.km(r), source: '地图路线' }
    const km = routes.points[r.mid]?.m[seat()]
    return Number.isFinite(km) ? { km: km / 1000, source: '预置公路' } : {}
  }
  function uniqueMatches(){
    const seen = new Set()
    return matches()
      .sort((a,b)=> +(b.id===arg) - +(a.id===arg))
      .filter(r => {
        if (!r.official) return true
        const key = JSON.stringify([r.mine,r.firm,r.brand,r.q,r.s,r.a,r.w,r.price,r.tons,r.trade,r.ship,r.pay,r.address])
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
  }
  function run() {
    if (!by('criteria')?.reportValidity()) return
    collect()
    if (!dest) {
      pop('请填写收货地')
      return
    }
    const candidates = uniqueMatches()
      .map((r) => {
        const d = distance(r)
        const cost =
          d.km == null
            ? null
            : Math.round((r.price + Planner.freight(prefs.rate,d.km) + prefs.extra + (d.fee || 0)) * 100)
        return { r, d, cost }
      })
      .sort((a, b) => (a.cost ?? Infinity) - (b.cost ?? Infinity))
    const [winner, other] = candidates.filter((x) => x.cost != null)
    const diff = other ? (other.cost - winner.cost) / 100 : 0
    let summary = ''
    if (other) {
      const price = winner.r.price - other.r.price
      const shorter = other.d.km - winner.d.km
      const threshold = (price + (winner.d.fee || 0) - (other.d.fee || 0)) / shorter
      const tip =
        Number.isFinite(threshold) && shorter > 0 && threshold > 0
          ? `<p>两矿到厂价持平时，运价约为 ${threshold.toFixed(3)} 元/吨公里。高于此价，近矿更省。</p>`
          : ''
      summary = `<div class="savings"><b>${diff ? '每吨省 ' + num(diff, 2) + ' 元' : '前两家到厂价相同'}</b><p>${price > 0 ? '首选矿坑口价高 ' + num(price, 2) + ' 元/吨。' : ''}${winner.d.km < other.d.km ? '运距短 ' + num(other.d.km - winner.d.km, 1) + ' 公里。' : ''}按 ${num(prefs.tons)} 吨，与第二名相差 <strong>${num(diff * prefs.tons, 2)}</strong> 元。</p>${tip}</div>`
    }
    by('results').innerHTML =
      `<div class="spread resTitle"><b>运至${esc(dest)}</b><small>可比方案 ${candidates.length} 个</small></div>${summary}${
        candidates
          .map(
            (
              { r, d, cost },
              i,
            ) => `<section class="paper module proposal ${i === 0 && cost ? 'best' : ''}"><div class="spread"><h3>${esc(r.mine)}</h3>${cost && i === 0 ? '<em>最低到厂价</em>' : ''}</div>
   <small>${r.coal} · Q${r.q}${r.s ? ' · 硫 '+esc(r.s)+'%' : ''} · ${r.official ? '挂牌' : '可供'} ${num(r.tons)} 吨${r.official && r.source.cancPrsnLimit === '1' ? ' · 定向整单' : ''}</small>
   ${
     cost
       ? `<div class="landed"><strong>${num(cost / 100, 2)}</strong> 元/吨 <small>到厂合计 ¥${num((cost * prefs.tons) / 100, 2)}</small></div>
   <div class="breakdown">${pair('坑口煤价', num(r.price, 2))}${pair('运费 ' + num(d.km, 2) + ' km × ' + prefs.rate, num(d.km * prefs.rate, 2))}${pair('装卸及中转', num(prefs.extra + (d.fee || 0), 2))}</div>
   <p class="hint">${esc(d.source)}${d.via ? ' · 经 ' + esc(d.via) : ''} · 单位为元/吨</p>`
       : warn('没有该地的预置公路路线，请查路或手填里程。')
   }
   <div class="spread resultlinks">${button(icon('pin', 15) + ' 里程与中转', 'road', r.id, 'linkbtn')}${goBtn('详情', 'detail/' + r.id, 'mini')}${r.official ? out('官网核对',r.url,'mini ai') : r.source?.isPermTalk==='1'?button('另发邀约', 'discuss', r.id, 'mini ai'):''}</div></section>`,
          )
          .join('') ||
        block(
          '暂无匹配挂牌',
          warn('请核对热值和整单数量，或试试「填入示例」。') + goBtn('设置盯价', 'watch', 'softbtn'),
        )
      }
   ${warn('按含运杂费的每吨到厂价排序，未折算热值差异。运距为普通公路参考，需核实装车口及货车限行，未计损耗等其他费用。仅供演示。')}`
  }

  function road(id) {
    const r = rowBy(id),
      d = distance(r)
    modal(
      '运输里程与中转',
      `<form class="fields" id="leg">
    <label>装车地<input name="from" required maxlength="80" value="${esc(d.from || '鄂尔多斯市' + r.mine.replace('（模拟）', ''))}"></label>
    <label>途经集运站（可选）<input name="via" maxlength="80" placeholder="例如，沙沙圪台集装站" value="${esc(d.via || '')}"></label>
    <div class="places">${['沙沙圪台集装站', '巴图塔', '转龙湾'].map((n) => button(n, 'transit', n)).join('')}</div>
    ${pair('收货地', dest)}
    ${Desk.state.amap ? button('用高德查询公路里程', 'lookup', '', 'softbtn block') + warn('点击后需确认向高德发送起点、可选集运站和目的地。') : warn('当前使用预置路线。途经集运站时，请手填两段里程之和。')}
    <p class="hint" id="routeInfo"></p>
    <div class="dual"><label>总里程（公里）<input required name="km" type="number" min="0.001" max="40000" step="any" value="${esc(d.km?.toFixed(3))}"></label><label>中转费（元/吨）<input name="fee" required type="number" min="0" max="10000" step="0.01" value="${d.fee || 0}"></label></div>
    <button class="redbtn block">应用并重新比价</button>${button('恢复默认里程', 'resetRoad', id, 'assistlink')}</form>`,
    )
    const form = by('leg')
    form.dataset.source = d.source || '手填'
    for (const name of ['from', 'via', 'km'])
      form.elements[name].oninput = () => {
        if (name !== 'km') form.elements.km.value = ''
        form.dataset.source = '手填'
        by('routeInfo').textContent = ''
      }
    form.onsubmit = (e) => {
      e.preventDefault()
      const { from, via, km, fee } = Object.fromEntries(new FormData(form))
      overrides[id] = { from, via, km: +km, fee: +fee, source: form.dataset.source }
      closeModal()
      run()
    }
  }
  async function lookup(_, el) {
    const form = by('leg'),
      { from, via } = Object.fromEntries(new FormData(form))
    if (!from.trim()) return pop('请填写装车地')
    if (
      !confirm(
        '同意本次将以下地点发送给高德查询普通驾车路线？\n' +
          [from, via, dest].filter(Boolean).join(' → '),
      )
    )
      return
    el.disabled = true
    el.textContent = '正在查路…'
    try {
      const result = await Desk.api('route', { from, via, to: dest, consent: true })
      if (!el.isConnected || form.elements.from.value !== from || form.elements.via.value !== via) return
      form.elements.km.value = result.legs.reduce((a, b) => a + b, 0).toFixed(3)
      form.dataset.source = '高德普通驾车'
      by('routeInfo').textContent =
        result.names.join(' → ') + ' · ' + result.legs.join(' + ') + ' 公里。请核对定位后应用。'
    } catch (e) {
      pop(e.message)
    } finally {
      el.disabled = false
      el.textContent = '用高德查询公路里程'
    }
  }
  function watches() {
    return block(
      '我的订阅',
      Desk.state.watches
        .map(
          (w) => `<div class="threadcard">
     <div class="spread"><b>${w.coal} · Q≥${w.heat}</b><em>≤ ${num(w.max, 2)} 元/吨</em></div>
     <p>${w.official ? '官网快照' : '交易演练'} · ${bj(w.until)} ${w.until > Date.now() ? '到期' : '已过期'} · 已匹配 ${w.seen.length} 笔</p>
     <div class="spread">${w.until > Date.now() ? button('模拟新挂牌', 'simulate', w.id, 'mini') : ''}${button('取消订阅', 'unwatch', w.id, 'linkbtn')}</div></div>`,
        )
        .join('') || warn('还没有订阅，试试上方的三天盯价示例。'),
      moreLink('查看消息', 'message'),
    )
  }
  function renderView(c) {
    if (!['assistant', 'watch'].includes(page)) return false
    const watch = page === 'watch',
      key = page + '/' + arg
    if (applied !== key) {
      applied = key
      requested = ''
      message = ''
      if (arg && rowBy(arg)) {
        const r = rowBy(arg)
        prefs.coal = r.coal
        prefs.heat = +r.q
        prefs.tons = r.source.isWholeOrder === '1' ? r.tons : Math.min(r.tons, prefs.tons || 500)
      }
    }
    const saved = CoalMap.dest()?.n || ''
    if (!dest || saved !== lastSeat) {
      dest = saved || '乌审旗'
      lastSeat = saved
      overrides = {}
    }
    c.innerHTML = `<div class="narrow desk">
    <div class="switchline switchpages">${goBtn('到厂比价', 'assistant', !watch ? 'sel' : '')}${goBtn('企业方案', 'plan')}${goBtn('盯价提醒', 'watch', watch ? 'sel' : '')}</div>
    ${practicing ? '' : warn(watch ? '仅匹配官网快照。模拟新挂牌可测试提醒，不会实时获取官网更新。' : '官网快照 · 按整单和最低交易量筛选。同一供方同矿、同规格、同价同量的相同方案合并展示。运价与杂费可调整。')}${promptBox(watch)}${block(watch ? '订阅条件' : '采购条件', criteria(watch), watch ? '' : button('重置示例', 'example', 'compare', 'linkbtn'))}
    ${watch ? watches() : '<div id="results" aria-live="polite"></div>'}</div>`
    by('need').oninput = () => {
      message = ''
      by('parseSummary')?.remove()
    }
    by('criteria').oninput = () => {
      if (by('results')) by('results').innerHTML = warn('条件已调整，请重新比价。')
    }
    by('criteria').onsubmit = (e) => {
      e.preventDefault()
      collect()
      if (!watch) {
        run()
        by('results').scrollIntoView({ block: 'start' })
        return
      }
      const { coal, heat, max, days } = prefs
      Desk.change('watch', { coal, heat, max, days, official: !practicing }, () => {
        render(false)
        const w = Desk.state.watches[0]
        modal(
          '盯价提醒已开启',
          warn('已匹配 ' + w.seen.length + ' 笔。可模拟一条新挂牌验证提醒，未接入实时推送。') +
            button('模拟新挂牌', 'simulate', w.id, 'redbtn block') +
            goBtn('查看我的订阅', 'watch', 'softbtn block'),
        )
      })
    }
    if (!watch) {
      by('addrFile').onchange = async (e) => {
        const f = e.target.files[0]
        e.target.value = ''
        if (!f) return
        if (f.size > 8192 || !f.name.toLowerCase().endsWith('.txt'))
          return pop('请选择不超过 8 KB 的 txt 文本')
        try {
          const name = (await f.text()).split(/[\n\r]/)[0].trim()
          if (!name || name.length > 60 || /[\x00-\x1f\ufffd]|1[3-9]\d{9}|\d{17}[\dXx]/.test(name))
            return pop('请在首行填写简短的示例地址，勿含个人信息')
          if (!e.target.isConnected) return
          by('destination').value = name
          run()
        } catch {
          pop('文本读取失败，请手填收货地')
        }
      }
      run()
    }
    return true
  }
  function sync() {
    collect()
    lastSeat = CoalMap.dest()?.n || ''
    dest = lastSeat || '乌审旗'
    overrides = {}
    by('destination').value = dest
    run()
  }
  function leave() {
    if (recognizer) recognizer.abort()
    if(by('criteria')?.isConnected && by('criteria').checkValidity()) collect()
  }
  function delivered(id, price) {
    const saved = freight.get(id)
    if (!saved) return ''
    return `<p class="hint quoteTransport">运至${esc(saved.dest)}，按比价时的运杂费估算，到厂约 <b>${num(Math.round((price + saved.cost) * 100) / 100, 2)} 元/吨</b>。</p>`
  }
  function discuss(id) {
    const n = prefs.tons
    const d = distance(rowBy(id))
    if (d.km != null) freight.set(id, { dest, cost: d.km * prefs.rate + prefs.extra + (d.fee || 0) })
    else freight.delete(id)
    go('chat/' + id)
    if (by('talk'))
      by('talk').elements.text.value = '想采购 ' + n + ' 吨，运到' + dest + '，请确认提货条件。'
  }
  const actions = {
    transit: (n) => {
      const via = by('leg').elements.via
      via.value = n
      via.oninput()
    },
    example: (k) => setExample(k === 'watch' ? watching : comparison()),
    chooseSeat: (n) => {
      by('destination').value = n
      run()
    },
    parseNeed: () => parse(localIntent(by('need').value), '本地'),
    listen,
    startVoice,
    oralSample: () => {
      const box = by('need')
      box.value = oralSample()
      requested = box.value
      message = ''
      by('parseSummary')?.remove()
      if (by('results')) by('results').innerHTML = warn('需求已填入，请先解析并核对条件。')
    },
    online: resolveOnline,
    retryLocal: () => {
      closeModal()
      parse(localIntent(by('need').value), '本地')
    },
    askModel,
    road,
    lookup,
    resetRoad: (id) => {
      delete overrides[id]
      closeModal()
      run()
    },
    discuss,
    simulate: (id) =>
      Desk.change('simulate', { id }, () => {
        render(false)
        modal(
          '已匹配模拟挂牌',
          warn(
            esc(Desk.state.extra[0].mine) +
              ' · ' +
              Desk.state.extra[0].price +
              ' 元/吨。已生成一条站内提醒。',
          ) + goBtn('查看消息', 'message', 'redbtn block'),
        )
      }),
    unwatch: (id) =>
      Desk.change('unwatch', { id }, () => {
        render(false)
        pop('已取消订阅')
      }),
  }
  return {
    applyRate(rate,extra=prefs.extra){prefs.rate=rate;prefs.extra=extra},
    context(){
     const saved=CoalMap.dest()?.n||''
     if(!dest||saved!==lastSeat){dest=saved||'乌审旗';lastSeat=saved;overrides={}}
     return {...prefs,dest,offers:uniqueMatches().map(row=>({row,d:distance(row)}))}
    },
    resetScene() {
      applied = ''
      overrides = {}
      prefs.tons = practicing ? 500 : 10000
      prefs.heat = 4200
      prefs.coal = '动力煤'
    },
    render: renderView,
    leave,
    sync,
    actions,
    localIntent,
    delivered,
    quantity: (r) => (matches().includes(r) ? prefs.tons : r.tons),
  }
})()
