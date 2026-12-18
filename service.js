'use strict'
const quicks=[['trade','煤炭交易'],['transport','运力交易'],['chem','煤化工交易'],['capacity','产能置换'],['map','地图找煤'],['index','指数与行情'],['rules','平台法规'],['news','新闻中心']]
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
    `<span>${priceLabels[j]}</span><b class="${cl}">${num(p.value)}</b><div class="${cl}">${a.caution ? '环比待核' : signed(p.change)}</div>${graph(a.points.slice(-16), cl)}`,
    'series',
    i,
    'rate',
  )
}
const headsup = (items) => Portal.headList(items)
function quickPanel() {
  return `<div class="quick">${quicks.map(([k, x]) => goBtn(jewel(k) + '<span>' + x + '</span>', k)).join('')}</div>`
}
const newsList = tab => Portal.articles(tab)
const submenu = (img, t, p, meta = '') =>
  goBtn(icon(img, 22) + `<b>${t}</b><span>${esc(meta)}</span>` + icon('right', 17), p, 'subitem')
const fortuneLink = () =>
  `<aside class="egg">${submenu('circle', '周易日签', 'luck', '今日宜交易吗？')}</aside>`
function homepage() {
  const p = feed.indices[0].points.at(-1)
  return `<div class="first"><div class="launch"><section class="cover"><div><h1>蒙煤交易大厅</h1><p>${practicing ? "示例煤源 · 模拟交易" : "煤炭行情 · " + market.snapshot.slice(5).replace("-", "/") + " 采集"}</p>${goBtn('进入市场', 'trade', 'coverbtn')}</div></section>${quickPanel()}</div></div>
 ${Portal.banner()}${Desk.promo()}<div class="pubHome">${goBtn('<b>企业采购方案</b><span>公铁比选 ›</span>','plan','plEntry')}${goBtn('<b>发布供需</b><span>四种方式 ›</span>','publish','plEntry')}</div>
 <div class="homecols"><div><section class="paper quoteBlock">
 ${heading('煤价指数', moreLink('全部指数', 'index'))}<div class="rates">${[0, 3, 4].map(panelRate).join('')}</div><div class="subsource"><span>发布于 ${p.date}</span><span>指数点位 · 环比</span></div></section>
 ${Portal.roadIndex()}<section class="paper transportPromo">${button('<i>' + icon('truck', 27) + '</i><div><b>运输目的地</b><p>' + esc(CoalMap.dest()?.n || '添加收货地，比较矿点公路里程') + '</p></div><span>' + (CoalMap.dest() ? '更换' : '设置') + '</span>', 'dest')}</section>
 <div class="desktopEgg">${fortuneLink()}</div></div>
 <section class="paper homefeed">${heading('新闻中心', moreLink('查看全部', 'news/'+({交易预告:'new',成交公告:'deals',平台公告:'notice'})[frontNews]))}<div class="newstabs">${['交易预告', '成交公告', '平台公告'].map((t) => button(t, 'frontTab', t, t === frontNews ? 'sel' : '')).join('')}</div><div>${headsup(newsList(frontNews).slice(0, 4))}</div></section></div>
 ${Portal.home()}<div class="phoneEgg">${fortuneLink()}</div>${foot()}`
}
function foot() {
  if(portal.sample)return '<div class="note-center">公开版使用演示数据 · '+goBtn('数据说明','about')+'</div>'
  return `<div class="note-center">行情来源 ${out('内蒙古煤炭交易中心', feed.links.official)}<br>煤炭栏目首页更新于 ${esc(market.snapshot)}<br>运力、煤化工及公告采集于 ${esc(portal.asOf)}　${goBtn('数据说明', 'about')}</div>`
}
function showIndex() {
  const q = feed.indices[series],
    last = q.points.at(-1),
    ps = q.points.slice(-period)
  const groups = [...new Set(q.items.map((x) => x.group))]
  return `<div class="rail tabscroll" id="idxRail">${indexTabs.map((k, i) => button(k, 'series', i, i === series ? 'sel' : '')).join('')}</div>
 <section class="paper indexbody">${heading(series < 3 ? '鄂尔多斯煤综合序列' : q.name, `<small>第 ${last.issue} 期</small>`)}
 <div class="bigprice"><strong>${num(last.value)}</strong> ${esc(q.unit)} <span class="${shade(last.change)}">${q.caution ? '环比待核' : '环比 ' + signed(last.change)}</span></div>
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
 <p class="soft">滑动曲线查看每期价格。${series < 3 ? '三类煤共用鄂尔多斯煤价格指数，下方按品种列出价格。' : ''}${q.caution ? '<br>'+esc(q.caution)+' '+out('核对官网',q.url) : ''}</p></section>
 ${groups
   .map(
     (g) =>
       `<section class="paper indexbody">${heading(esc(g), '<small>' + esc(series < 5 ? '元/吨' : q.unit) + '</small>')}<table class="prices"><thead><tr><th>名称 / 指标</th><th>本期</th><th>环比</th></tr></thead><tbody>${q.items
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
function officialGroup(items) {
 const targets={official:'home',rules:'rules',risk:'rules/risk',faq:'rules/faq',notice:'news/notice'}
 return '<section class="paper menulist">'+items.map(([t,k])=>submenu('doc',t,targets[k])).join('')+'</section>'
}
function renderServices(c) {
  const container = (inner) => (c.innerHTML = '<div class="narrow">' + inner + '</div>')
  if (page === 'index') {
    container(showIndex())
    setupChart()
    return
  }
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
  if(page==='about'&&portal.sample)return container('<section class="paper prose"><h2>本机演示</h2><p>场次、资讯和企业均为示例，不能发起真实交易。真实快照未随公开仓库分发。</p></section>')
  if (page === 'about')
    return container(
      `<section class="paper prose"><h2>内蒙古煤炭交易中心 · 移动演示版</h2><p>本项目是独立 H5 原型，不代表交易中心。首页指数、资讯和「官网快照」市场来自${out('内蒙古煤炭交易中心官网',feed.links.official)}。煤炭交易栏目首页更新于北京时间 ${esc(market.snapshot)}，较早场次单独标记，不实时更新。场次、资格、价格及交易状态请以官网为准。</p><h3>本次采集范围</h3><p>${out('挂牌',feed.links.listing)}前 3 页、${out('竞价',feed.links.bid)}前 2 页及${out('询价',feed.links.inquiry)}前 3 页，共 ${market.rows.length} 条。未披露的字段留空。竞价显示起始价，询价上限为 0 时标为未披露。指数为官网各栏目最近 140 期数据。另于 ${esc(portal.asOf)} 收录运力和煤化工共 ${portal.lots.length} 条记录，站内共 ${portal.docs.length} 篇正文。含全部平台公告、业务规则、产能介绍和新闻等栏目首页可取得的原文，未收录外站不可访问的内容及独立附件。首页成交看板为采集时的官网数据。</p><h3>交易演练</h3><p>点击顶部标签可切换到示例市场。磋商、订单、认证、签署与模拟提醒仅供演练，真实场次不接受下单。站内提醒仅检查本次快照及主动触发的测试场次，未接入官网新增推送。</p><h3>地图与运输</h3><p>${rows.filter((r) => CoalMap.point(r)).length} 条记录匹配参考矿点。矿点来源为 ${out('Global Energy Monitor · GCMT', 'https://globalenergymonitor.org/projects/global-coal-mine-tracker/')}（2026-08，区域筛选和别名匹配，${out('CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/')}）。区位示意参考 Natural Earth 和 DataV。公路里程来自 © ${out('OpenStreetMap 贡献者', 'https://www.openstreetmap.org/copyright')} 和 OSRM，预计算于 2026-12-17。参考矿点与装车口可能不同，未纳入货车限行、限重及限高。</p><h3>本机记录</h3><p>关注、浏览、运输地与演练记录仅保存在此浏览器。自定义算路会按提示向路线服务发送起终点坐标。周易日签仅供娱乐。</p></section>${officialGroup(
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
  container(empty('暂无内容',goBtn('返回首页','home','softbtn')))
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
  newsTab: () => go('news/notice'),
  moreNews: () => {
    newsN += 20
    render(false)
  },
}
