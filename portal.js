'use strict'
// Public snapshots and the demo order book never share trade actions.
const Portal = (() => {
  const rules = {
    挂牌: [
      '按公布条件摘牌',
      '接受挂牌单价和交收条件，按整单或允许的数量摘牌。不能向挂牌方发起询价。',
      '1346802701769519191',
    ],
    竞价: [
      '在场次内竞争报价',
      '按公告报名，在规定时段和限价内竞争。整体竞价按整单出价，非整体按允许的数量出价。可多次出价或出量，提交后不能撤回，具体以场次规则为准。',
      '1346803226489532455',
    ],
    询价: [
      '每场只能报价一次',
      '在指定时间内提交一次报价，提交后不能修改或撤回。未达到底价时，发起方可决定是否接受最优报价。',
      '1346804270099476557',
    ],
    邀约: [
      '双方协商后签约',
      '买卖双方先商定价格、数量和交收条款，再确认合同。适用于中长期合同和日常现货合同。',
      '1346803705927839837',
    ],
  }
  const modeOf = (m) => (m.includes('竞价') ? '竞价' : m)
  const rule = (m, full = false) => {
    const k = m==='中长期'?'邀约':modeOf(m),
      entry = rules[k]
    if (!entry) return ''
    const [title, desc, id] = entry,
      to = portal.docs.some((d) => d.id === id) ? 'article/' + id : 'rules'
    return `<div class="tradeRule">${goBtn(`<strong>${k} · ${title}</strong><span>${portal.sample ? '规则' : '细则'}${icon('right', 14)}</span>`, to)}${full ? `<p>${desc}</p>` : ''}</div>`
  }
  const labels = () => ({
    ...portal.groups,
    all: '全部',
    risk: '风险提示',
    faq: '常见问题',
    joint: '联合交易专区',
  })
  const list = (k) => portal.docs.filter((x) => x.group === k)
  const articles = (k) => list(Object.keys(portal.groups).find((n) => portal.groups[n] === k))
  const headList = (items) =>
    items
      .map((d) =>
        goBtn(
          `<p>${esc(d.title)}</p><div><span>${esc(labels()[d.group])}</span><time>${esc(d.date.slice(0, 16))}</time></div>`,
          'article/' + d.id,
          'headline',
        ),
      )
      .join('')
  const stamp = () => (portal.sample ? '演示样例' : '官网快照 · ' + esc(portal.asOf))
  const section = (title, inner, act = '') =>
    `<section class="paper pSec">${heading(title, act)}${inner}</section>`
  const tabs = (data, sel, handler) =>
    `<div class="pTabs">${data.map(([k, v]) => button(esc(v), handler, k, k === sel ? 'picked' : '', `aria-pressed="${k === sel}"`)).join('')}</div>`
  const search = (value, placeholder) =>
    `<div class="pSearch">${icon('search', 18)}<input type="search" id="pFind" maxlength="80" value="${esc(value)}" aria-label="${placeholder}" placeholder="${placeholder}" autocomplete="off"></div>`
  const bindTabs = () => {
    for (const rail of document.querySelectorAll('.narrow .pTabs')) {
      const cur = rail.querySelector('.picked')
      if (cur) rail.scrollLeft = Math.max(0, cur.offsetLeft - rail.offsetLeft - 32)
    }
  }
  const pic = (base64, label) =>
    `<button type="button" class="pImage" data-act="zoom" aria-label="放大${esc(label)}"><img src="data:image/png;base64,${base64}" alt="${esc(label)}" loading="lazy"></button>`
  const htmlTags = new Set(
    'table tr thead tfoot tbody td th p h1 h2 h3 h4 h5 h6 ol ul li i em b strong div sub sup blockquote u pre'.split(
      ' ',
    ),
  )
  function content(nodes, title) {
    return nodes
      .map((node) => {
        if (typeof node === 'string') return esc(node)
        const [tag, body, meta = {}] = node
        if (tag === 'br') return '<br>'
        if (tag === 'img') return /^[a-zA-Z0-9+/]+={0,2}$/.test(body) ? pic(body, title) : ''
        if (!htmlTags.has(tag)) return ''
        const attrs = ['colspan', 'rowspan', 'start']
          .map((k) => (Number.isInteger(meta[k]) ? ` ${k}="${meta[k]}"` : ''))
          .join('')
        const text = `<${tag}${attrs}${meta.center ? ' class="centered"' : ''}>${content(body, title)}</${tag}>`
        return tag === 'table' ? `<div class="pScrollable" tabindex="0">${text}</div>` : text
      })
      .join('')
  }
  async function readBody(el, id, title) {
    if (!/^\d{1,21}$/.test(id)) return
    try {
      const response = await fetch('article-' + id + '.json')
      if (response.status === 401) {
        location.reload()
        return
      }
      if (!response.ok) throw Error()
      const html = content(await response.json(), title)
      if (el.isConnected) {
        el.innerHTML = html
        if (el.querySelector('.pScrollable'))
          el.insertAdjacentHTML('afterbegin', '<div class="pMeta">可左右滑动表格查看全部字段</div>')
        if (el.querySelector('img'))
          el.insertAdjacentHTML('beforeend', '<div class="pMeta">点击图片可放大查看</div>')
      }
    } catch {
      el.innerHTML = empty('正文暂时无法载入', button('重试', 'reload', '', 'softbtn'))
    }
  }
  function article(c) {
    const d = portal.docs.find((x) => x.id === arg)
    if (!d) {
      c.innerHTML = empty('此文未收录', goBtn('新闻中心', 'news', 'softbtn'))
      return
    }
    const back =
      d.group === 'cap' ? 'capacity' : ['reg', 'study', 'policy'].includes(d.group) ? 'rules' : 'news'
    by('head').querySelector('h1').textContent = labels()[d.group]
    document.title = d.title + ' · ' + pageTitles[back]
    c.innerHTML = `<div class="narrow"><article class="paper pDoc"><h2>${esc(d.title)}</h2><div class="pMeta">${esc(d.src)}<br>${esc(d.date)}</div><div id="pBody">正在载入正文…</div>${d.attachments ? `<p class="soft">原文另附 ${d.attachments} 份文件，本页收录正文。</p>` : ''}<footer>${goBtn('返回' + esc(labels()[d.group]), back + '/' + d.group, 'softbtn')}<small>${stamp()}</small></footer></article></div>`
    readBody(by('pBody'), d.id, d.title)
  }
  const terms = {}
  function library(c) {
    const keys =
      page === 'rules'
        ? ['reg', 'study', 'risk', 'faq', 'policy']
        : page === 'capacity'
          ? ['cap']
          : ['all', 'center', 'news', 'notice', 'new', 'deals', 'zone', 'zdeal', 'joint']
    const k = keys.includes(arg) ? arg : keys[0],
      key = page + '/' + k
    const match = portal.docs
      .filter((d) =>
        k === 'all'
          ? keys.includes(d.group)
          : k === 'joint'
            ? ['zone', 'zdeal', 'new'].includes(d.group)
            : d.group === k,
      )
      .sort((a, b) => b.date.localeCompare(a.date))
    const top =
      k === 'reg'
        ? section(
            '交易方式对照',
            Object.keys(rules)
              .map((n) => rule(n, true))
              .join(''),
            moreLink('中长期交易', 'long'),
          )
        : ''
    c.innerHTML = `<div class="narrow">${
      keys.length > 1
        ? tabs(
            keys.map((x) => [x, labels()[x]]),
            k,
            'library',
          )
        : ''
    }${top}<section class="paper pSec">${heading(labels()[k] === '全部' ? '新闻中心' : labels()[k], '<small>' + stamp() + '</small>')}${match.length ? search(terms[key] || '', '搜索标题或来源') : ''}<div id="pDocs"></div>${['joint', 'zone'].includes(k) && portal.omitted ? `<p class="pMeta">仅展示已取得正文的预告，另有 ${portal.omitted} 篇外站预告未收录。</p>` : ''}</section></div>`
    function query() {
      const f = (terms[key] || '').toLowerCase().trim()
      const found = match.filter((d) => (d.title + d.src).toLowerCase().includes(f))
      by('pDocs').innerHTML =
        headList(found) || empty(match.length ? '未找到匹配内容' : '本次快照暂无' + labels()[k])
    }
    if (by('pFind'))
      by('pFind').oninput = (e) => {
        terms[key] = e.target.value
        query()
      }
    query()
    bindTabs()
  }
  function longTerm(c,embedded=false) {
    const info = portal.long
    const source=portal.sample?'演示说明':('来源 · 内蒙古煤炭交易中心中长期交易专区')
    c.innerHTML = `<div class="narrow longInfo">${embedded?'':Publishing.entry(true,'中长期')}
    ${section('中长期交易', `<p class="pIntro">${esc(info.info)}</p><p class="pMeta">${source}</p>${rule('邀约')}`, moreLink('业务规则', 'rules'))}
    ${section('签订说明', `<ol class="pTips">${info.tips.map((t) => '<li>' + esc(t) + '</li>').join('')}</ol>`)}
    ${info.flows.length ? section('业务流程', info.flows.map((id, i) => `<h3>${i ? '三' : '两'}方合同</h3><div id="flow${i}">正在载入流程图…</div>`).join('')) : ''}
    <section class="paper menulist">${submenu('message', '邀约磋商', 'message', '模拟买卖双方')}${submenu('doc', '平台公告', 'news/notice')}${submenu('history', '订单与合同', 'contracts', '签署与交收')}</section>
    <div class="note-center">${stamp()} · 正式签订请在交易中心办理</div></div>`
    info.flows.forEach((id, i) => readBody(by('flow' + i), id, (i ? '三' : '两') + '方合同流程'))
  }
  const dep = (r) => r.attrs['发货地'] || ''
  const dest = (r) => r.attrs['到货地'] || r.attrs['到货/卸车地'] || ''
  const km = (r) => r.attrs['运输距离(KM)']
  const route = (r) =>
    dep(r) || dest(r) ? [dep(r) || '未披露', dest(r) || '未披露'].join(' → ') : r.subject || r.kind
  const lotLabel = (r) => (r.mode === '挂牌' ? '挂牌价' : '起始价')
  const lotOf = (id) => portal.lots.find((x) => x.id === id)
  const brief = (r) => (r.group === 'transport' ? route(r) : r.subject || r.kind)
  function card(r) {
    return goBtn(
      `<div class="pCap"><b>${esc(r.dir)}${esc(r.mode)}</b>${esc(r.kind)}<span>${esc(r.status)}</span></div><h3>${esc(brief(r))}</h3><p>${esc(r.firm)}</p><div class="pAmounts"><span>${lotLabel(r)} <b>${num(r.price, 2)}</b> 元/${esc(r.unit)}</span><span>${num(r.tons)} ${esc(r.unit)}</span></div><div class="pBottom">${esc(r.start.slice(0, 16))} 开始 ${km(r) ? ' · ' + esc(km(r)) + ' 公里' : ''}<span>详情 ›</span></div>`,
      'lot/' + r.id,
      'paper pLot',
    )
  }
  const filters = {}
  let lotKey
  function board(c) {
    const t = page === 'transport',
      m = ['list', 'bid', 'ask'].includes(arg) ? arg : 'list',
      k = { list: '挂牌', bid: '竞价', ask: '询价' }[m]
    lotKey = page + '/' + m
    const f = (filters[lotKey] ??= { q: '', dir: '', stat: '', sort: '', n: 12 })
    const pool = portal.lots.filter((x) => x.group === page && x.mode === k)
    const select = (key, items) =>
      `<select aria-label="${items[0]}" data-filter="${key}">${items.map((v, i) => `<option value="${i ? esc(v) : ''}" ${v === f[key] ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>`
    c.innerHTML = `<div class="narrow">${tabs([['list', '挂牌信息'], ['bid', '竞价信息'], ['ask', '询价信息'], ...(t ? [['cost', '运费测算']] : [])], m, 'pMode')}
  <section class="paper pSec">${rule(k)}
  ${pool.length ? search(f.q, t ? '发货地、到货地、企业或商品' : '商品、品种、企业或场次') + `<div class="pSelect">${select('dir', ['全部方向', '销售', '采购'])}${select('stat', ['全部状态', ...new Set(pool.map((x) => x.status))])}${select('sort', ['默认排序', '价格从低到高', '价格从高到低', '数量从高到低'])}${button('重置', 'pReset')}</div>` : ''}</section>
  <p id="pCount" class="pCount"></p><div id="pLots"></div>${t ? `<section class="paper menulist">${submenu('truck', '运费测算', 'cost', '矿点至收货地')}${button(icon('chart', 22) + '<b>公路运价指数</b>' + icon('right', 17), 'series', '5', 'subitem')}</section>` : ''}</div>`
    const draw = () => {
      const words = f.q.trim().toLowerCase().split(/\s+/)
      const found = pool.filter(
        (r) =>
          (!f.stat || r.status === f.stat) &&
          (!f.dir || r.dir === f.dir) &&
          words.every((w) =>
            [r.id, r.firm, r.title, r.kind, r.subject, r.place, ...Object.values(r.attrs)]
              .join(' ')
              .toLowerCase()
              .includes(w),
          ),
      )
      if (f.sort)
        found.sort((a, b) =>
          f.sort === '价格从低到高'
            ? a.price - b.price
            : f.sort === '价格从高到低'
              ? b.price - a.price
              : b.tons - a.tons,
        )
      by('pCount').innerHTML = `${stamp()} · ${found.length} 条 · 只读`
      by('pLots').innerHTML = found.length
        ? found.slice(0, f.n).map(card).join('') +
          (found.length > f.n ? button('加载更多', 'moreLots', '', 'more') : '')
        : empty(
            pool.length ? '暂无匹配的场次' : '官网快照暂无' + k + '记录',
            pool.length
              ? button('清空筛选', 'pReset', '', 'softbtn')
              : button('查看竞价', 'pMode', 'bid', 'softbtn'),
          )
    }
    if (by('pFind'))
      by('pFind').oninput = (e) => {
        f.q = e.target.value
        f.n = 12
        draw()
      }
    c.querySelectorAll('[data-filter]').forEach(
      (el) =>
        (el.onchange = () => {
          f[el.dataset.filter] = el.value
          f.n = 12
          draw()
        }),
    )
    draw()
    bindTabs()
  }
  function lot(c) {
    const r = lotOf(arg)
    if (!r) {
      c.innerHTML = empty('此场次未收录')
      return
    }
    const t = r.group === 'transport'
    const entries = [
      ['交易商', r.firm],
      ['品种', r.kind],
      ['标的名称', r.subject],
      ['交易方式', r.dir + r.mode],
      ['场次状态', r.status],
      ['挂牌要求', r.whole === '1' ? '整单摘牌' : r.whole === '0' ? '允许部分摘牌' : ''],
      ['最低交易量', r.min > 0 ? r.min + ' ' + r.unit : ''],
      ['交收地', r.place],
      ['报名开始', r.sign],
      ['报名截止', r.deadline],
      ['开始时间', r.start],
      ['结束时间', r.end],
      ...Object.entries(r.attrs),
    ]
    const pairs = entries
      .filter((x) => x[1])
      .map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`)
      .join('')
    c.innerHTML = `<div class="narrow"><section class="paper pSec"><div class="pCap"><b>${pageTitles[r.group]}</b>${esc(r.dir + r.mode)}<span>${esc(r.status)}</span></div><h2>${esc(r.title)}</h2>
  <div class="pAmounts"><span>${lotLabel(r)} <b>${num(r.price, 2)}</b> 元/${esc(r.unit)}</span><span>${num(r.tons)} ${esc(r.unit)}</span></div>
  ${rule(r.mode, true)}<div class="pMeta">${stamp()} · 仅供查询</div></section>
  ${
    t
      ? section(
          '运费测算',
          `<p class="pIntro">${esc(route(r))} ${km(r) ? ' · ' + esc(km(r)) + ' 公里' : ''}</p><div class="formbox"><div class="formgrid"><label>运输量（吨）<input id="freightQty" type="number" min="0" inputmode="decimal" value="${r.tons}"></label><label>运费（元/吨）<input id="freightEach" type="number" min="0" inputmode="decimal" value="${r.price}"></label></div></div>
  <div id="pEstimate" aria-live="polite"></div><p class="pMeta">按该场次${lotLabel(r)}试算，实际运费以承运合同为准。</p>`,
          moreLink('按里程测算', 'cost'),
        )
      : ''
  }
  ${section('场次信息', '<dl class="pPairs">' + pairs + '</dl>')}</div>`
    if (t) {
      const calc = () => {
        const qty = by('freightQty').valueAsNumber,
          each = by('freightEach').valueAsNumber
        by('pEstimate').innerHTML =
          qty > 0 && each >= 0 && Number.isFinite(qty * each)
            ? `预计运费 <strong>¥${num(qty * each, 2)}</strong>${+km(r) > 0 ? '<small>折合 ' + (each / +km(r)).toFixed(3) + ' 元/吨公里</small>' : ''}`
            : '请填写运输量和每吨运费'
      }
      by('freightQty').oninput = by('freightEach').oninput = calc
      calc()
    }
  }
  let graphTab = 'publish',
    spotTab = 'trade',
    zoneTab = 'area'
  function chart() {
    const series = portal[graphTab],
      day = (i) => new Date(Date.parse(portal.week) + i * 86400000).toISOString().slice(0, 10)
    const vol = (i) => +series.find((v) => v.date === day(i))?.vol / 10000
    const vals = Array.from({ length: 7 }, (_, i) => [vol(i - 7), vol(i)])
    const max = Math.max(1, ...vals.flat().filter(Number.isFinite)),
      total = vals.reduce((v, a) => v + (a[1] || 0), 0)
    return section(
      '行情动态',
      `<div class="pChartHeader"><div><span>本周${graphTab === 'publish' ? '发布量' : '成交量'}</span><strong>${total.toFixed(2)} <small>万吨</small></strong></div><p>${day(0).slice(5)} 至 ${day(6).slice(5)}<br><i></i>本周　<i></i>上周</p></div>
   <div class="pChart">${vals.map((pair, i) => button(`<b>${Number.isFinite(pair[1]) ? num(pair[1]) : '–'}</b><div>${pair.map((v) => `<i style="height:${100 * ((v || 0) / max)}%"></i>`).join('')}</div><span>${day(i).slice(5)}</span>`, 'pDay', i)).join('')}</div>
   <div id="dayInfo" class="pMeta" aria-live="polite">点日期查看两周数据，横线表示暂无记录。</div>`,
      tabs(
        [
          ['publish', '发布量'],
          ['volume', '成交量'],
        ],
        graphTab,
        'pGraph',
      ),
    )
  }
  function ticker() {
    return section(
      portal.sample ? '成交示例' : '实时成交 · 快照',
      `<div class="pTicker">${portal.deals.map((r) => `<div><span>${esc(r.cancCustName || '未披露企业')}</span><b>${num(r.barVol)} ${esc(r.mercUnit)}</b><small>${esc(r.trdVartName)} · ${esc(r.barDateTime.slice(5, 16))}</small></div>`).join('')}</div>`,
      moreLink('成交公告', 'news/deals'),
    )
  }
  function stats() {
    const s = portal.stats,
      amount = (v) => Math.floor(+v / 1e6) / 100
    const items = [
      ['交易商（家）', s.custNums],
      ['商品数量（种）', s.mercNums],
      ['本年成交量（万吨）', +s.yearToDateTrdVolume / 10000],
      ['本年成交额（亿元）', amount(s.yearToDateSales)],
      ['累计成交量（万吨）', +s.trdAllVolume / 10000],
      ['累计成交额（亿元）', amount(s.trdAllAmount)],
    ]
    return section(
      '数据统计',
      `<div class="pStats">${items.map(([k, v]) => `<div><strong>${Number(v).toLocaleString('zh-CN', { maximumFractionDigits: 3 })}</strong>${k}</div>`).join('')}</div>`,
      `<small>${stamp()}</small>`,
    )
  }
  const roadIndex = () =>
    section(
      '公路运价指数',
      `<div class="pRoad">${[5, 6, 7].map((i) => button(`${indexTabs[i]}<strong>${esc(feed.indices[i].points.at(-1).value)}</strong>`, 'series', i)).join('')}</div><div class="subsource"><span>${esc(feed.indices[5].points.at(-1).date)}</span><span>元/吨公里</span></div>`,
      moreLink('运费测算', 'cost'),
    )
  function mini(r, coal) {
    const title = coal ? r.mine || r.kind || r.firm : brief(r)
    return goBtn(
      `<span>${esc(title)}</span><b>${r.price > 0 ? num(r.price) + ' 元/' + esc(r.unit || '吨') : '未披露'}</b><small>${esc(r.dir + r.mode)} · ${num(r.tons)} ${esc(r.unit || '吨')} · ${esc(coal ? status(r) : r.status)}</small>`,
      (coal ? 'detail/' : 'lot/') + r.id,
      'pMini',
    )
  }
  const areas = ['鄂尔多斯市', '呼伦贝尔市', '乌海市', '锡林郭勒盟', '通辽市', '赤峰市']
  const firms = ['内蒙古伊泰集团有限公司', '内蒙古伊东集团有限公司', '内蒙古能源集团有限公司']
  const zoneItems = () => (zoneTab === 'area' ? areas : firms)
  function zones() {
    return section(
      '交易专区',
      tabs(
        [
          ['area', '区域专区'],
          ['firm', '企业专区'],
          ['joint', '联合交易专区'],
        ],
        zoneTab,
        'pZone',
      ) +
        (zoneTab === 'joint'
          ? headList([...list('zone'), ...list('zdeal').slice(0, 1), ...list('new').slice(0, 1)]) +
            goBtn('更多联合交易公告 ›', 'news/joint', 'assistlink')
          : `<div class="pZones ${zoneTab}">${zoneItems()
              .map((x, i) => goBtn(x + ' ›', 'zone/' + zoneTab + i))
              .join('')}</div>`),
    )
  }
  function zone(c) {
    const isArea = arg.startsWith('area'),
      i = Number(arg.slice(4)),
      name = (isArea ? areas : firms)[i]
    if (!name) {
      c.innerHTML = empty('未找到专区')
      return
    }
    const key = isArea ? name.slice(0, -1) : ['伊泰', '伊东', '内蒙古能源'][i]
    const all = [...(portal.sample ? market.practice.rows : market.rows), ...portal.lots].filter((r) =>
      [r.firm, ...(isArea ? [r.address, r.mine, r.place, r.attrs?.['发货地'], r.attrs?.['到货地']] : [])]
        .join(' ')
        .includes(key),
    )
    c.innerHTML = `<div class="narrow">${section(esc(name), `<p class="pMeta">按本次快照中的${isArea ? '地址或企业名称' : '企业名称'}匹配，共 ${all.length} 条</p>` + (all.map((r) => mini(r, !r.group)).join('') || empty('暂未收录相关场次', goBtn('查看煤炭交易', 'trade', 'softbtn'))))}</div>`
  }
  function preview() {
    const coal = spotTab === 'trade'
    const sample = coal
      ? (portal.sample ? market.practice.rows : market.rows)
          .filter((r) => r.dir === '销售' && r.mode === '挂牌')
          .sort((a, b) => Number(active(b)) - Number(active(a)))
      : portal.lots.filter((r) => r.group === spotTab)
    return section(
      '交易大厅',
      tabs(
        [
          ['trade', '煤炭交易'],
          ['transport', '运力交易'],
          ['chem', '煤化工交易'],
        ],
        spotTab,
        'pSpot',
      ) +
        sample
          .slice(0, 3)
          .map((x) => mini(x, coal))
          .join('') +
        moreLink('查看全部场次', spotTab),
    )
  }
  function services() {
    return section(
      '物流与线上服务',
      submenu('truck', '运力交易', 'transport', '线路、运价与测算') +
        submenu('history', '中长期合同签订', 'long', '说明与流程') +
        submenu('doc', '交易与结算规则', 'rules', '业务规则') +
        `<p class="pMeta">${portal.sample ? '本机演示' : '官方服务时间 9:00–18:00<br>煤炭服务 0477-3102458　产能服务 0477-8183368'}</p>`,
    )
  }
  function home() {
    return `<div class="homecols pHome"><div>${chart()}${preview()}${zones()}</div><div>${ticker()}${stats()}${section('新闻动态', headList(list('center').slice(0, 2)), moreLink('更多', 'news/center'))}${services()}</div></div>`
  }
  function banner() {
    const first = list('notice')[0]
    return first
      ? goBtn(
          `<b>平台公告</b><span>${esc(first.title)}</span>${icon('right', 16)}`,
          'article/' + first.id,
          'pBulletin',
        )
      : ''
  }
  const actions = {
    pMode: (id) => go(id === 'cost' ? 'cost' : page + '/' + id),
    pReset: () => {
      delete filters[lotKey]
      render(false)
    },
    moreLots: () => {
      filters[lotKey].n += 12
      render(false)
    },
    library: (k) => go(page + '/' + k),
    zoom: (_, b) =>
      modal(
        '双指缩放或滑动查看',
        `<div class="pZoom"><img alt="公告图片" src="${esc(b.querySelector('img').src)}"></div>`,
      ),
    pZone: (k) => {
      zoneTab = k
      render(false)
    },
    pSpot: (k) => {
      spotTab = k
      render(false)
    },
    pGraph: (k) => {
      graphTab = k
      render(false)
    },
    pDay: (n) => {
      const info = (i) => {
        const d = new Date(Date.parse(portal.week) + i * 86400000).toISOString().slice(0, 10)
        const r = portal[graphTab].find((x) => x.date === d)
        return d.slice(5) + ' ' + (r ? num(+r.vol) + ' 吨' : '暂无记录')
      }
      by('dayInfo').textContent = info(+n) + '　上周 ' + info(+n - 7)
    },
  }
  function view(c) {
    const route = {
      transport: board,
      chem: board,
      lot,
      capacity: library,
      news: library,
      rules: library,
      article,
      long: longTerm,
      zone,
    }
    if (!Object.hasOwn(route, page)) return false
    route[page](c)
    return true
  }
  return { view, actions, home, longTerm, rule, headList, articles, roadIndex, banner }
})()
