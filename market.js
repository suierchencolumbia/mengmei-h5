'use strict'
let direction = '销售',
  tradeMode = '挂牌',
  keyword = '',
  filter = {},
  order = '推荐',
  shown = 16,
  filterKey = '',
  draft = {}
const marketModes = ['挂牌', '竞价', '询价', '中长期']
const inMode = (r, m) => m==='全部' || r.mode===m
function lotType(r) {
  if (r.mode==='中长期') return r.year+'年 · '+r.parties
  if (r.mode!=='竞价') return ''
  return {'0':'非整体竞价','1':'整体竞价'}[String(r.detail?.isWholeBar)] || '竞价'
}
const liveGroup = (r) =>
  active(r)
    ? status(r) === '待开始'
      ? '待开始'
      : '进行中'
    : /已撤|停牌|暂停/.test(status(r))
      ? '已关闭'
      : '已结束'
function matchRows(f = filter) {
  let words = keyword.trim().toLowerCase().split(/\s+/)
  const list = rows.filter((r) => {
    if (r.dir !== direction || !inMode(r, tradeMode) || (f.state && f.state !== liveGroup(r)))
      return false
    if ((f.coal?.length && !f.coal.includes(r.coal)) || (f.kind?.length && !f.kind.includes(r.kind)))
      return false
    if (
      (f.q && !(parseFloat(r.q) >= Number(f.q))) ||
      (f.p && (!r.price || r.price > Number(f.p))) ||
      (f.s && !(parseFloat(String(r.s).replace(/^≤/,'')) <= Number(f.s)))
    )
      return false
    if ((f.day && r.end.slice(0, 10) < f.day) || (f.until && r.start.slice(0, 10) > f.until))
      return false
    if (f.km && (CoalMap.km(r) == null || CoalMap.km(r) > Number(f.km))) return false
    if (
      (f.orig && ![r.mine, r.address, CoalMap.point(r)?.c].join(' ').includes(f.orig)) ||
      (f.firm && !r.firm?.includes(f.firm)) ||
      (f.brand && !r.brand?.includes(f.brand))
    )
      return false
    if (keyword) {
      const text = [r.firm, r.mine, r.id, r.kind, r.coal, r.brand, r.q, r.address, r.batch, r.mode, r.counterparty, lotType(r)]
        .join(' ')
        .toLowerCase()
      if (!words.every((k) => text.includes(k))) return false
    }
    return true
  })
  const val = (r) =>
    order === '价格最低'
      ? (r.price ?? Infinity)
      : order === '里程最近'
        ? (CoalMap.km(r) ?? Infinity)
        : order === '热值最高'
          ? -(parseFloat(r.q) || 0)
          : order === '最新'
            ? -when(r.start)
            : active(r)
              ? -1
              : 0
  return list.sort((a, b) => val(a) - val(b))
}
function tradeView() {
  const long = tradeMode==='中长期'
  const sceneLine=`<div class="snapline"><span>${practicing ? (long?'定向邀约 · 仅本次演练':'示例市场 · 仅供演练') : long?'官网中长期交易指南':'首页采集 · ' + market.snapshot}</span>${button(portal.sample?'演练说明':practicing ? '返回官网快照' : '交易演练 ›', portal.sample?'chooseScene':'scene', practicing ? 'official' : 'practice')}</div>`
  const picked = Object.entries(filter).filter(([k, v]) => v && v.length && k !== 'state')
  return `<div class="tradehead">
 <div class="tsearch"><label>${icon('search', 19)}<input id="query" value="${esc(keyword)}" type="search" autocomplete="off" placeholder="商品名称 / 编号 / 企业 / 煤矿" aria-label="搜索商品、企业或煤矿"></label>${button(icon('pin', 18) + '<span>' + esc(CoalMap.dest()?.n || '运输地') + '</span>', 'dest', '', 'tloc')}</div>
 <div class="direction">${['销售', '采购'].map((k) => button('<b>' + k + '</b>市场', 'direction', k, direction === k ? 'chosen' : '')).join('')}</div>
 <div class="modes">${marketModes.map((m) => button(m, 'mode', m, m === tradeMode ? 'chosen' : '')).join('')}</div>
 ${long?`</div><div class="tresults termMarket">${Publishing.entry(true)}${sceneLine}<div id="matches"></div><div id="longGuide"></div></div>`:`<div class="filterline">${['进行中', '待开始'].map((k) => button(k, 'live', k, k === filter.state ? 'chosen' : '')).join('')}${[
   ['coal', '类别'],
   ['kind', '煤种'],
   ['brand', '品种'],
 ]
   .map(([k, n]) => button(n + icon('down', 13), 'filter', k, filter[k]?.length ? 'chosen' : ''))
   .join(
     '',
   )}${button(icon('filter', 16) + '筛选' + (picked.length ? '·' + picked.length : ''), 'filter', 'all', 'filterall')}</div>
 <div id="dropdown" hidden></div></div>
 <div class="tresults">${Publishing.entry(true)}<div class="ruleStrip">${Portal.rule(tradeMode)}</div>${sceneLine}<section class="orderline"><span id="summary"></span><div>${button(icon('map', 16) + '地图看', 'filteredMap', '', 'miniMap')}<label aria-label="排序"><select id="sort" aria-label="排序方式">${['推荐', '最新', '价格最低', '热值最高', '里程最近'].map((o) => `<option ${order === o ? 'selected' : ''}>${o}</option>`).join('')}</select>${icon('down', 14)}</label></div></section>
 <div id="matches"></div><div class="note-center">${practicing ? '示例场次 · 不会提交交易' : '内蒙古煤炭交易中心官网快照 · 非实时<br>仅收录部分场次，最新状态以官网为准'}</div></div>`}`
}
function bindMarket() {
  by('query').oninput = (e) => {
    keyword = e.target.value
    shown = 16
    renderCards()
  }
  if (tradeMode==='中长期'){
    by('query').placeholder=practicing?'查找本次演练中的定向邀约':'搜索签订说明或业务流程'
    by('query').setAttribute('aria-label',by('query').placeholder)
    Portal.longTerm(by('longGuide'),true)
    renderCards()
    return
  }
  by('sort').onchange = (e) => {
    if (e.target.value === '里程最近' && !CoalMap.dest()) {
      e.target.value = order
      CoalMap.destination()
      return
    }
    order = e.target.value
    shown = 16
    renderCards()
  }
  renderCards()
}
function renderCards() {
  const matches = matchRows()
  if (tradeMode==='中长期'){
    if(!practicing) {
      const query=keyword.trim()
      const guide=by('longGuide')
      const sections=guide.querySelectorAll('section')
      let count=0
      for(const section of sections){
        section.hidden=!!query&&!section.textContent.includes(query)
        if(!section.hidden)count++
      }
      by('matches').innerHTML=query?`<div class="orderline">${count?'找到 '+count+' 个相关栏目':'暂无相关内容'}${button('清空搜索','resetTrade','','clearFilters')}</div>`:''
      return
    }
    by('matches').innerHTML=(matches.length||keyword)?
      `<div class="orderline"><span>定向邀约 · ${matches.length} 条</span>${keyword?button('清空搜索','resetTrade','','clearFilters'):''}</div><div class="lots">${matches.map(lotCard).join('')}</div>`:''
    updateTimers()
    return
  }
  by('summary').innerHTML =
    `${tradeMode === '全部' ? '全部方式 · ' : ''}${matches.length} 条${Object.keys(filter).length || keyword || order !== '推荐' ? button('清空', 'resetTrade', '', 'clearFilters') : ''}`
  let alt = keyword
    ? rows.filter((r) =>
        [r.firm, r.mine, r.brand, r.id, r.batch, r.kind, r.coal, r.q]
          .join(' ')
          .toLowerCase()
          .includes(keyword.toLowerCase()),
      ).length
    : 0
  by('matches').innerHTML = matches.length
    ? `<div class="lots">${matches.slice(0, shown).map(lotCard).join('')}</div>${matches.length > shown ? button('加载更多', 'more', '', 'more') : ''}`
    : empty(
        '当前列表没有匹配场次',
        `<p>${practicing ? '可切换市场或放宽筛选条件。' : '本次快照只收录部分场次，可切换交易方式或查看官网。'}</p>${alt ? button('在全部市场搜索', 'allSearch', '', 'redbtn') : button('清空筛选', 'resetTrade', '', 'redbtn')}`,
      )
  updateTimers()
}
function lotCard(r) {
  const live = active(r),
    next = status(r) === '待开始',
    km = CoalMap.km(r)
  const tags = [
    lotType(r),
    r.q ? 'Q' + r.q : '',
    r.s ? '硫 ' + r.s + '%' : '',
    r.a ? '灰 ' + r.a + '%' : '',
    r.official && r.source.cancPrsnLimit === '1' ? '定向交易' : r.trade,
    r.source.isWholeOrder === '1' ? '整单' : '',
  ]
    .filter(Boolean)
    .slice(0, 3)
  return `<article class="lot"><button class="lotBody" data-act="openDetail" data-id="${r.id}">
 <div class="lothead"><strong>${esc(r.firm || r.mine || '未披露企业')}</strong><small class="${live ? (next ? 'early' : 'live') : ''}">${esc(status(r))}</small></div>
 <div class="lotDesc">${r.published?'<span class="myLot">我的发布</span>':''}<b>${esc(r.batch || r.id)}</b>${esc([...new Set([r.mine, r.coal, r.kind, r.brand].filter(Boolean))].join(' · '))}</div>
 <div class="lottags">${tags.map((t) => '<span>' + esc(t) + '</span>').join('')}</div>
 <div class="lotNumbers"><div><small>${esc(r.priceLabel)}</small><b>${r.price != null ? num(r.price, 2) : '未披露'}</b>${r.price != null ? ' 元/吨' : ''}</div><div><small>数量</small>${num(r.tons)} 吨</div></div>
 ${live ? `<div class="timed"><small>${next ? '开场' : '截止'}倒计时</small><strong data-deadline="${when(next ? r.start : r.end)}"></strong></div>` : ''}
 ${r.asOf?`<div class="tperiod">历史采集 · ${esc(r.asOf)}</div>`:''}
 <div class="tperiod"><small>${r.mode==='中长期'?'邀约有效期':'交易时间'}</small>${esc(r.start?.slice(0, 16))} 至 ${esc(r.end?.slice(0, 10) === r.start?.slice(0, 10) ? r.end?.slice(11, 16) : r.end?.slice(5, 16))}</div>
 </button><div class="lotbase">${button(icon('heart', 18, fav.includes(r.id)), 'fav', r.id, 'like ' + (fav.includes(r.id) ? 'hot' : ''), 'aria-label="关注场次"')}${CoalMap.point(r) ? button(icon('pin', 16) + '<span>' + esc(km != null ? '公路 ' + km.toFixed(1) + ' km' : CoalMap.point(r)?.c || '查看矿点') + '</span>', 'toMap', r.id, 'place') : '<span class="mini">矿点待核</span>'}${button('查看详情', 'openDetail', r.id, 'lotcta')}</div></article>`
}
function updateTimers() {
  let tick = false
  document.querySelectorAll('[data-deadline]').forEach((el) => {
    let s = Math.max(0, Math.ceil((Number(el.dataset.deadline) - Date.now()) / 1000))
    if (!s) {
      el.textContent = '时间已到'
      tick = true
      return
    }
    const f = (n) => String(Math.floor(n)).padStart(2, '0')
    el.textContent = `${f(s / 86400)}天${f((s / 3600) % 24)}时${f((s / 60) % 60)}分${f(s % 60)}秒`
  })
  if (tick && page === 'trade' && !filterKey) renderCards()
}
const sections = {
  state: '状态',
  coal: '类别',
  kind: '煤种',
  brand: '品种',
  orig: '产地',
  firm: '委托交易商',
  time: '交易时间',
  limit: '煤质与价格',
}
function drawFilter(key) {
  const val = (k, p, type = 'search') =>
    `<label class="finput">${type === 'search' ? icon('search', 16) : ''}<input name="${k}" type="${type}" ${type === 'number' ? 'min="0" step="any" inputmode="decimal"' : ''} aria-label="${p}" placeholder="${p}" value="${esc(draft[k])}"></label>`
  const section = (k) => {
    let options =
      k === 'state'
        ? ['进行中', '待开始', '已结束', '已关闭']
        : ['coal', 'kind'].includes(k)
          ? [...new Set(rows.map((x) => x[k]).filter(Boolean))]
          : null
    let part = options
      ? `<div class="filtergrid">${options.map((t) => button(esc(t), 'mark', t, (k === 'state' ? draft[k] === t : draft[k]?.includes(t)) ? 'chosen' : '', `data-group="${k}"`)).join('')}</div>`
      : k === 'time'
        ? `<div class="range">${val('day', '开始日期', 'date')}至${val('until', '结束日期', 'date')}</div>`
        : k === 'limit'
          ? `<div class="range two">${val('q', '最低热值', 'number')}${val('s', '最高硫分 %', 'number')}${val('p', '最高价 元/吨', 'number')}${CoalMap.dest() ? val('km', '公路上限 km', 'number') : button('设置运输地', 'dest', '', 'finput')}</div>`
          : val(k, '请输入' + sections[k])
    return `<div id="fs-${k}">${key === 'all' ? '<h3>' + sections[k] + '</h3>' : ''}${part}</div>`
  }
  const body =
    key === 'all'
      ? `<div class="sections"><aside>${Object.entries(sections)
          .map(([k, t]) => button(t, 'jump', k))
          .join(
            '',
          )}</aside><div id="filterScroll">${Object.keys(sections).map(section).join('')}</div></div>`
      : `<div class="fquick">${section(key)}</div>`
  const drop = by('dropdown')
  drop.hidden = false
  drop.style.setProperty('--filterTop', Math.ceil(drop.getBoundingClientRect().top) + 'px')
  drop.innerHTML = `<div class="dim" data-act="cancelFilter"></div><div class="panel">${body}<div class="factions">${button('重置', 'resetFilter')}${button('确定', 'applyFilter')}</div></div>`
  drop.oninput = (e) => {
    if (e.target.name) draft[e.target.name] = e.target.value.trim()
  }
  document.body.classList.add('locked')
}
function hideFilter() {
  if (by('dropdown')) by('dropdown').hidden = true
  filterKey = ''
  document.body.classList.remove('locked')
}
window.addEventListener('resize', () => {
  const drop = by('dropdown')
  if (drop && !drop.hidden)
    drop.style.setProperty('--filterTop', Math.ceil(drop.getBoundingClientRect().top) + 'px')
})
function newList() {
  hideFilter()
  shown = 16
  render()
}
function resetTrade() {
  filter = {}
  keyword = ''
  order = '推荐'
  newList()
}
const marketActs = {
  direction: (id) => {
    if (direction !== id) {
      direction = id
      if (keyword.startsWith('PUB-')) keyword=''
      filter = {}
      newList()
    }
  },
  mode: (id) => {
    if(!marketModes.includes(id))return
    if (id==='中长期' || tradeMode==='中长期' || keyword.startsWith('PUB-')){
      keyword=''
      filter={}
      order='推荐'
    }
    tradeMode = id
    delete filter.state
    newList()
  },
  live: (id) => {
    if (filter.state === id) delete filter.state
    else filter.state = id
    newList()
  },
  mark: (id, b) => {
    const k = b.dataset.group
    if (k === 'state') {
      draft.state = draft.state === id ? '' : id
      for (let el of b.parentNode.children) el.classList.toggle('chosen', el.dataset.id === draft.state)
    } else {
      const a = draft[k] || []
      draft[k] = a.includes(id) ? a.filter((x) => x !== id) : [...a, id]
      b.classList.toggle('chosen', draft[k].includes(id))
    }
  },
  more: () => {
    shown += 20
    renderCards()
  },
  resetTrade,
  filter: (id) => {
    if (id === filterKey) {
      hideFilter()
      return
    }
    filterKey = id
    draft = JSON.parse(JSON.stringify(filter))
    window.scrollTo(0, 0)
    drawFilter(id)
  },
  jump: (id) => {
    const el = by('fs-' + id),
      scr = by('filterScroll')
    scr.scrollTop += el.getBoundingClientRect().top - scr.getBoundingClientRect().top
  },
  resetFilter: () => {
    if (filterKey === 'all') draft = {}
    else delete draft[filterKey]
    drawFilter(filterKey)
  },
  applyFilter: () => {
    if (draft.day && draft.until && draft.day > draft.until) {
      pop('结束日期不能早于开始日期')
      return
    }
    if ([...by('dropdown').querySelectorAll('input')].some((x) => !x.checkValidity())) {
      pop('请核对筛选数值')
      return
    }
    filter = Object.fromEntries(Object.entries(draft).filter(([, v]) => v?.length))
    newList()
  },
  cancelFilter: hideFilter,
  allSearch: () => {
    go('search')
  },
  filteredMap: () => {
    mapChoice = 'filter'
    go('map')
  },
}
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && page === 'trade' && filterKey) hideFilter()
})
