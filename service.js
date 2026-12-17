'use strict'
const quicks = [
  ['trade', '煤炭交易'],
  ['map', '地图找煤'],
  ['transport', '公路运力'],
  ['cost', '运费测算'],
  ['chem', '煤化工交易'],
  ['long', '中长期交易'],
  ['index', '价格指数'],
  ['news', '能源资讯'],
]
const priceLabels = ['鄂尔多斯煤', '东部褐煤', '西部焦煤']
const indexTabs = ['混煤', '块煤', '原煤', '东部褐煤', '西部焦煤', '短途运价', '中途运价', '长途运价']
const moreLink = (label, path) => goBtn(label + icon('right', 15), path, 'sectionlink')
const heading = (label, more = '') => `<div class="hd"><h2>${label}</h2>${more}</div>`
function empty(title, more = '') {
  return `<div class="zerostate">${icon('doc', 38)}<h3>${esc(title)}</h3>${more}</div>`
}
function graph(ps, cls, big = false) {
  const values = ps.map((p) => +p.value),
    lo = Math.min(...values),
    hi = Math.max(...values),
    w = big ? 460 : 128,
    h = big ? 140 : 42,
    m = big ? 10 : 4
  const pts = values.map((v, i) => [
    m + ((w - 2 * m) * i) / (values.length - 1),
    h - m - (h - 2 * m) * (hi === lo ? 0.5 : (v - lo) / (hi - lo)),
  ])
  const line = pts.map((p) => p.map((x) => x.toFixed(2)).join(',')).join(' ')
  const id = 'plot' + (big ? 'big' : cls)
  return `<svg class="plot ${cls}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="currentColor" stop-opacity=".16"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>${big ? '<path d="M0 10h460M0 70h460M0 130h460" fill="none" stroke="#e1e5eb" stroke-dasharray="4 5"/>' : ''}<polygon points="${m},${h} ${line} ${w - m},${h}" fill="url(#${id})"/><polyline points="${line}" stroke="currentColor" stroke-width="${big ? 2.2 : 1.65}" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke" fill="none"/>${big && values.length <= 26 ? pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="currentColor" stroke="white"/>`).join('') : ''}</svg>`
}
const shade = (n) => (n > 0 ? 'rise' : n < 0 ? 'fall' : 'flat')
const signed = (n) => (n > 0 ? '+' : '') + Number(n).toFixed(2) + '%'
function panelRate(i, j) {
  const a = feed.indices[i],
    p = a.points.at(-1),
    cl = shade(p.change)
  return button(
    `<span>${priceLabels[j]}</span><b class="${cl}">${num(p.value)}</b><div class="${cl}">${signed(p.change)}</div>${graph(a.points.slice(-16), cl)}`,
    'series',
    i,
    'rate',
  )
}
const headsup = (list) =>
  list
    .map((n) =>
      out(
        `<p>${esc(n.title)}</p><div><span>${esc(n.category || '成交公告')}</span><time>${esc(n.date.slice(0, 16))}</time></div>`,
        n.url,
        'headline',
      ),
    )
    .join('')
function quickPanel() {
  return `<div class="quick">${quicks.map(([k, x]) => goBtn(jewel(k) + '<span>' + x + '</span>', k)).join('')}</div>`
}
function newsList(tab) {
  const list = [...feed.news, ...market.news.map((x) => ({ ...x, category: '成交公告' }))].sort((a, b) =>
    b.date.localeCompare(a.date),
  )
  return tab === '全部' ? list : list.filter((x) => x.category === tab)
}
const submenu = (img, t, p, meta = '') =>
  goBtn(icon(img, 22) + `<b>${t}</b><span>${esc(meta)}</span>` + icon('right', 17), p, 'subitem')
const fortuneLink = () =>
  `<aside class="egg">${submenu('circle', '周易日签', 'luck', '今日宜交易吗？')}</aside>`
function homepage() {
  const p = feed.indices[0].points.at(-1)
  return `<div class="first"><div class="launch"><section class="cover"><div><h1>煤炭交易大厅</h1><p>挂牌 · 竞价 · 询价</p>${goBtn('进入市场', 'trade', 'coverbtn')}</div></section>${quickPanel()}</div></div>
 <div class="homecols"><div><section class="paper quoteBlock">
 ${heading('价格指数', moreLink('全部指数', 'index'))}<div class="rates">${[0, 3, 4].map(panelRate).join('')}</div><div class="subsource"><span>示例日期 ${p.date}</span><span>元/吨 · 模拟环比</span></div></section>
 <section class="paper transportPromo">${button('<i>' + icon('truck', 27) + '</i><div><b>运输目的地</b><p>' + esc(CoalMap.dest()?.n || '添加收货地，比较矿点公路里程') + '</p></div><span>' + (CoalMap.dest() ? '更换' : '设置') + '</span>', 'dest')}</section>
 <div class="desktopEgg">${fortuneLink()}</div></div>
 <section class="paper homefeed">${heading('市场快讯', moreLink('查看全部', 'news'))}<div class="newstabs">${['交易预告', '成交公告', '平台公告'].map((t) => button(t, 'frontTab', t, t === frontNews ? 'sel' : '')).join('')}</div><div>${headsup(newsList(frontNews).slice(0, 4))}</div></section></div>
 <div class="phoneEgg">${fortuneLink()}</div>${foot()}`
}
function foot() {
  return `<div class="note-center">本机模拟数据 · 官方入口 ${out('内蒙古煤炭交易中心', feed.links.official)}<br>演示日期 ${esc(market.snapshot)}　${goBtn('数据说明', 'about')}</div>`
}
function showIndex() {
  const q = feed.indices[series],
    last = q.points.at(-1),
    ps = q.points.slice(-period)
  const groups = [...new Set(q.items.map((x) => x.group))]
  return `<div class="rail tabscroll" id="idxRail">${indexTabs.map((k, i) => button(k, 'series', i, i === series ? 'sel' : '')).join('')}</div>
 <section class="paper indexbody">${heading(series < 3 ? '鄂尔多斯煤综合序列' : q.name, `<small>第 ${last.issue} 期</small>`)}
 <div class="bigprice"><strong>${num(last.value)}</strong> ${esc(q.unit)} <span class="${shade(last.change)}">模拟环比 ${signed(last.change)}</span></div>
 <div class="indexdate">${last.date}　上期 ${last.previous}</div>
 <div class="intervals">${[
   [12, '近12期'],
   [26, '近半年'],
   [52, '近一年'],
   [140, '全部'],
 ]
   .map(([n, t]) => button(t, 'period', n, n === period ? 'sel' : ''))
   .join('')}</div>
 <div id="plotinfo"></div><div class="fullgraph"><div class="yMarks"><span>${Math.max(...ps.map((p) => p.value))}</span><span>${Math.min(...ps.map((p) => p.value))}</span></div><div id="curve">${graph(ps, 'rise', true)}<div id="inspect"></div><input type="range" id="selector" min="0" max="${ps.length - 1}" value="${ps.length - 1}" aria-label="选择指数期数"></div></div>
 <div class="plotdates">${[ps[0], ps[Math.floor(ps.length / 2)], last].map((p) => '<span>' + p.date + '</span>').join('')}</div>
 <p class="soft">滑动曲线查看每期价格。${series < 3 ? '混煤、块煤、原煤为模拟走势，下方为对应品种分项。' : ''}</p></section>
 ${groups
   .map(
     (g) =>
       `<section class="paper indexbody">${heading(esc(g), '<small>' + esc(q.unit) + '</small>')}<table class="prices"><thead><tr><th>名称 / 指标</th><th>本期</th><th>环比</th></tr></thead><tbody>${q.items
         .filter((x) => x.group === g)
         .map(
           (x) =>
             `<tr><td>${esc(x.name)}<small>${esc(x.city)}</small></td><td>${esc(x.value)}</td><td class="${shade(x.change)}">${signed(x.change)}</td></tr>`,
         )
         .join('')}</tbody></table></section>`,
   )
   .join('')}
 <div class="note-center">${out('查看官网指数与行情', q.url)}</div>`
}
function setupChart() {
  const ps = feed.indices[series].points.slice(-period),
    input = by('selector')
  const update = () => {
    const p = ps[input.value]
    by('plotinfo').textContent = p.date + '　' + p.value + ' ' + feed.indices[series].unit
    by('inspect').style.left = 2.17 + (95.66 * input.value) / (ps.length - 1) + '%'
  }
  input.oninput = update
  update()
  by('idxRail').scrollLeft = Math.max(0, by('idxRail').querySelector('.sel').offsetLeft - 70)
}
function officialGroup(list) {
  return `<section class="paper menulist">${list.map(([t, k]) => out(`<b>${t}</b><span>交易中心官网</span>${icon('right', 17)}`, feed.links[k], 'subitem')).join('')}</section>`
}
function msgPage() {
  let followed = fav.map(rowBy).filter(Boolean)
  return `<section class="paper menulist">${heading('关注场次')}${followed.map((r) => button(`<b>${esc(r.mine || r.firm)}</b><span>${esc(status(r))}</span>${icon('right', 17)}`, 'openDetail', r.id, 'subitem')).join('') || '<p class="soft">关注交易场次后，可在此查看时间和状态。</p>'}</section><section class="paper newsbox">${heading('平台公告', button('更多', 'newsTab', '平台公告', 'sectionlink'))}${headsup(newsList('平台公告').slice(0, 8))}</section>`
}
function renderServices(c) {
  const container = (inner) => (c.innerHTML = '<div class="narrow">' + inner + '</div>')
  if (page === 'index') {
    container(showIndex())
    setupChart()
    return
  }
  if (page === 'news') {
    let all = newsList(newsTab)
    container(
      `<div class="rail tabscroll" id="newsRail">${['全部', '交易预告', '成交公告', '平台公告', '中心新闻', '行业资讯', '市场研究', '政策法规'].map((t) => button(t, 'newsTab', t, t === newsTab ? 'sel' : '')).join('')}</div><section class="paper newsbox">${headsup(all.slice(0, newsN))}${all.length > newsN ? button('加载更多', 'moreNews', '', 'more') : ''}</section>`,
    )
    by('newsRail').scrollLeft = Math.max(0, by('newsRail').querySelector('.sel').offsetLeft - 80)
    return
  }
  if (page === 'services')
    return container(
      `<section class="paper">${quickPanel()}</section><section class="paper menulist">${heading('交易服务')}${submenu('pin', '设置运输地', 'map', CoalMap.dest()?.n || '地图选点')}${submenu('doc', '我的演练', 'records', records.length + ' 笔')}${submenu('bell', '交易消息', 'message')}</section>${officialGroup(
        [
          ['中长期交易', 'longterm'],
          ['平台规则', 'rules'],
          ['风险提示', 'risk'],
          ['常见问题', 'faq'],
        ],
      )}${fortuneLink()}${foot()}`,
    )
  if (page === 'me')
    return container(
      `<section class="profile"><div>${icon('me', 30)}</div><div><h2>我的交易助手</h2><p>演示账户 · 数据保存在本机</p></div></section><section class="paper menulist">${submenu('heart', '我的关注', 'favorites', fav.length + ' 条')}${submenu('history', '最近浏览', 'recent', recent.length + ' 条')}${submenu('doc', '交易演练记录', 'records', records.length + ' 笔')}${button(icon('pin', 22) + '<b>运输地</b><span>' + esc(CoalMap.dest()?.n || '未设置') + '</span>' + icon('right', 17), 'dest', '', 'subitem')}${submenu('bell', '消息中心', 'message')}</section>${fortuneLink()}<section class="paper menulist">${submenu('info', '数据与使用说明', 'about')}${out(icon('services', 22) + '<b>煤婆 · 企业报价与审核</b><span>GitHub</span>' + icon('right', 17), 'https://github.com/suierchencolumbia/meipo-h5', 'subitem')}</section><section class="paper menulist">${button('退出登录', 'logout', '', 'endVisit')}</section>${foot()}`,
    )
  if (page === 'message') return container(msgPage())
  if (page === 'luck') {
    container('<div id="fortune"></div>')
    luck()
    return
  }
  if (page === 'cost') {
    container(cost())
    bindCost()
    return
  }
  if (page === 'about')
    return container(
      `<section class="paper prose"><h2>内蒙古煤炭交易中心 · 移动演示版</h2><p>本项目是独立 H5 原型，不代表交易中心。本地版的企业、价格、煤质、数量、指数、资讯及日期均为虚构示例，不能用于实际交易。不会连接真实订单、账户或支付系统。</p><h3>演示数据</h3><p>共 ${num(rows.length)} 条示例。挂牌、竞价、询价均可在本机演练。矿名仅用于关联公开地理位置，不表示矿方发布了示例。</p><h3>地图与运输</h3><p>${rows.filter((r) => CoalMap.point(r)).length} 条记录匹配参考矿点。矿点来源为 ${out('Global Energy Monitor · GCMT', 'https://globalenergymonitor.org/projects/global-coal-mine-tracker/')}（2026-08，区域筛选和别名匹配，${out('CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/')}）。区位示意参考 Natural Earth 和 DataV。公路里程来自 © ${out('OpenStreetMap 贡献者', 'https://www.openstreetmap.org/copyright')} 和 OSRM，预计算于 2026-12-17。参考矿点与装车口可能不同，未纳入货车限行、限重及限高。</p><h3>本机记录</h3><p>关注、浏览、运输地与演练记录仅保存在此浏览器。自定义算路会按提示向路线服务发送起终点坐标。周易日签仅供娱乐。</p></section>${officialGroup(
        [
          ['内蒙古煤炭交易中心', 'official'],
          ['平台规则', 'rules'],
          ['风险提示', 'risk'],
        ],
      )}`,
    )
  if (['recent', 'favorites', 'search'].includes(page)) {
    let list =
      page === 'search'
        ? rows.filter((r) =>
            [r.firm, r.mine, r.brand, r.id, r.batch, r.kind, r.coal, r.q]
              .join(' ')
              .toLowerCase()
              .includes(keyword.toLowerCase()),
          )
        : (page === 'favorites' ? fav : recent).map(rowBy).filter(Boolean)
    c.innerHTML =
      (page === 'search'
        ? '<div class="searchMeta">全部市场 · ' + esc(keyword) + ' · ' + list.length + ' 条</div>'
        : '') +
      (list.length
        ? '<div class="lots">' +
          list.slice(0, newsN).map(lotCard).join('') +
          '</div>' +
          (list.length > newsN ? button('加载更多', 'moreNews', '', 'more') : '')
        : empty('暂时没有记录', goBtn('去交易大厅', 'trade', 'redbtn')))
    return
  }
  if (page === 'records')
    return container(
      records.length
        ? records
            .map(
              (x) =>
                `<section class="paper record"><small>${x.at} · 本机演练</small><h3>${esc(x.name)} · ${esc(x.mode)}</h3><p>${num(x.quantity)} 吨　${num(x.bid, 2)} 元/吨</p>${button('场次详情', 'openDetail', x.id, 'softbtn')}</section>`,
            )
            .join('')
        : empty('尚未参与演练', goBtn('去交易大厅', 'trade', 'redbtn')),
    )
  const isChem = page === 'chem'
  if (page === 'long')
    return container(
      `<section class="paper prose"><h2>中长期交易</h2><p>通过内蒙古煤炭交易中心官网查看中长期交易专区、合同安排与平台规则。签约需在官方平台办理。</p></section>${officialGroup(
        [
          ['中长期交易专区', 'longterm'],
          ['平台公告', 'notice'],
          ['平台规则', 'rules'],
          ['常见问题', 'faq'],
        ],
      )}`,
    )
  container(
    `<section class="paper prose"><h2>${pageTitles[page]}</h2><p>选择交易方式，在内蒙古煤炭交易中心官网查看最新场次。</p></section>${officialGroup(
      [
        ['挂牌', isChem ? 'chemical' : 'transport'],
        ['竞价', isChem ? 'chemicalBid' : 'transportBid'],
        ['询价', isChem ? 'chemicalInquiry' : 'transportInquiry'],
      ],
    )}${isChem ? '' : '<section class="paper menulist">' + submenu('truck', '运费测算', 'cost') + button(icon('chart') + '<b>公路运价走势</b>' + icon('right', 17), 'series', '5', 'subitem') + '</section>'}`,
  )
}
const serviceActs = {
  frontTab: (id) => {
    frontNews = id
    render(false)
  },
  series: (id) => {
    series = +id
    if (page === 'index') render(false)
    else go('index')
  },
  period: (id) => {
    period = +id
    render(false)
  },
  newsTab: (id) => {
    newsTab = id
    newsN = 20
    if (page === 'news') render()
    else go('news')
  },
  moreNews: () => {
    newsN += 20
    render(false)
  },
}
