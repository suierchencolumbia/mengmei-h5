'use strict'
const by = (id) => document.getElementById(id),
  esc = (x) =>
    String(x ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    )
const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem('nm2:' + key)) ?? fallback
  } catch {
    return fallback
  }
}
const save = (key, data) => {
  try {
    localStorage.setItem('nm2:' + key, JSON.stringify(data))
  } catch {
    pop('当前浏览器仅支持临时保存')
  }
}
const num = (v, fix = 0) =>
  Number(v).toLocaleString('zh-CN', {
    minimumFractionDigits: fix,
    maximumFractionDigits: Math.max(2, fix),
  })
const button = (label, act, id = '', cls = '', extras = '') =>
  `<button type="button" class="${cls}" data-act="${act}" data-id="${esc(id)}" ${extras}>${label}</button>`
const goBtn = (t, p, c = '') => button(t, 'go', p, c)
const out = (text, url, c = '') =>
  `<a class="${c}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${text}</a>`
const pageTitles = {
  home: '首页',
  publish: '发布供需', postings: '我的发布', publication: '发布进度',
  plan:'企业采购方案',
  assistant: '智能采购助手',
  chat: '邀约磋商',
  proof: '企业认证',
  privacy: '隐私与授权',
  contracts: '订单与合同',
  contract: '合同详情',
  template: '合同范本',
  watch: '盯价提醒',
  search: '全市场搜索',
  trade: '煤炭交易',
  map: '地图找煤',
  services: '业务中心',
  me: '我的',
  detail: '交易详情',
  news: '新闻中心',
  index:'指数与行情',capacity:'产能置换',rules:'平台法规',lot:'场次详情',article:'正文',zone:'交易专区',
  long: '中长期交易',
  transport: '运力交易',
  chem: '煤化工交易',
  favorites: '我的关注',
  recent: '最近浏览',
  records: '演练记录',
  message: '消息',
  cost: '运费测算',
  luck: '周易日签',
  about: '数据说明',
  finance: '金融服务',
}
const pages = ['home', 'trade', 'services', 'message', 'me']
let market, portal,
  rows = [],
  feed,
  geo,
  routes,
  aliases,
  page = 'home',
  arg = '',
  toastTimer,
  here = '',
  pageStart = 0
let fav = read('fav', []),
  recent = read('recent', []),
  records = read('records', []),
  mapChoice = 'all',
  newsN = 20,
  series = 0,
  period = 26,
  frontNews = '交易预告'
let practicing = false
const rowBy = (id) => rows.find((r) => r.id === id) ||
  market.rows.find(r => r.id === id) || market.practice.rows.find(r => r.id === id) ||
  Desk.state?.extra.find(r => r.id === id)
function setScene(usePractice) {
  if(portal.sample) usePractice=true
  if (practicing === usePractice) return
  practicing = usePractice
  direction = '销售'
  tradeMode = '挂牌'
  keyword = ''
  filter = {}
  order = '推荐'
  shown = 16
  mapChoice = 'all'
  Desk.refreshRows()
  Assistant.resetScene()
  Planner.reset()
}
function chooseScene() {
  if(portal.sample) return modal('交易演练', '<p>公开源码包使用示例场次。官网原文和交易数据只在授权演示环境提供。</p>'+goBtn('进入演练','trade','redbtn block'))
  modal('行情与演练', `<div class="sceneOptions">
    <button type="button" data-act="scene" data-id="official"><b>官网快照 ${practicing ? '' : ' · 当前'}</b><p>内蒙古煤炭交易中心 · ${market.snapshot} 采集<br>查看 ${market.rows.length} 条公开场次、历史行情及运费试算。</p></button>
    <button type="button" data-act="scene" data-id="practice"><b>交易演练 ${practicing ? ' · 当前' : ''}</b><p>使用示例煤源，可模拟买卖磋商、下单、签约及交收。不会提交至交易中心。</p></button>
  </div>${goBtn('数据来源与说明','about','assistlink')}`)
}
const when = (s) => (s ? Date.parse(s.replace(' ', 'T') + '+08:00') : NaN)
const bj = (ms = Date.now()) => new Date(ms + 28800000).toISOString().slice(0, 16).replace('T', ' ')
const activeLabels = ['挂牌中', '交易中', '待开始']
function status(r) {
  if (!activeLabels.includes(r.status)) return r.status
  if (when(r.end) <= Date.now()) return '已到期'
  if (when(r.start) > Date.now()) return '待开始'
  if (r.status === '待开始') return r.mode === '挂牌' ? '挂牌中' : '交易中'
  return r.status
}
const active = (r) => activeLabels.includes(status(r))
function pop(msg) {
  let el = by('notice')
  ;(by('sheet').open ? by('sheet') : document.body).append(el)
  el.textContent = msg
  el.className = 'visible'
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (el.className = ''), 2500)
}
function closeModal() {
  const d = by('sheet')
  if (by('notice').parentElement === d) document.body.append(by('notice'))
  d.close()
  d.innerHTML = ''
  document.body.classList.remove('locked')
}
function modal(title, html, c = '') {
  closeModal()
  const d = by('sheet')
  d.className = c
  d.innerHTML = `<div class="sheethead"><h2>${esc(title)}</h2>${button(icon('close', 24), 'close', '', 'square', 'aria-label="关闭"')}</div><div class="sheetbody">${html}</div>`
  d.showModal()
  document.body.classList.add('locked')
}
by('sheet').addEventListener('cancel', (e) => {
  e.preventDefault()
  closeModal()
})
by('sheet').addEventListener('click', (e) => {
  let b = e.currentTarget.getBoundingClientRect()
  if (e.target === by('sheet') && (e.clientY < b.top || e.clientX < b.left || e.clientX > b.right))
    closeModal()
})
const actions = {
  chooseScene,
  scene: id => {
    const keep = page==='trade' && {direction,tradeMode}
    setScene(id === 'practice')
    if(keep){ direction=keep.direction;tradeMode=keep.tradeMode }
    go('trade')
  },
  go: (id) => go(id),
  close: closeModal,
  back: () => (history.state?.depth ? history.back() : go('home')),
  reload: () => location.reload(),
  fav: (id) => {
    const liked = fav.includes(id)
    fav = liked ? fav.filter((x) => x !== id) : [id, ...fav]
    save('fav', fav)
    if (page === 'trade') renderCards()
    else render(false)
    pop(liked ? '已取消关注' : '已添加到我的关注')
  },
  toMap: (id) => {
    mapChoice = 'all'
    go('map/' + id)
  },
  dest: () => CoalMap.destination(),
  tryTrade: (id) => practice(rowBy(id)),
  openDetail: (id) => go('detail/' + id),
  mapChoice: (id) => {
    mapChoice = id
    render(false)
  },
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]')
  if (!el || el.disabled) return
  const action = actions[el.dataset.act]
  if (action) action(el.dataset.id, el)
})
function go(path) {
  if (path === here) {
    render()
    return
  }
  history.replaceState({ ...history.state, offset: window.scrollY }, '')
  history.pushState({ depth: (history.state?.depth || 0) + 1 }, '', '#' + path)
  render()
}
history.scrollRestoration = 'manual'
window.addEventListener('popstate', () => {
  if (!market) return
  render(false)
  window.scrollTo(0, history.state?.offset || 0)
})
function bar() {
  const tab = pages.includes(page)
    ? page
    : page === 'detail'
      ? 'trade'
      : ['favorites', 'recent', 'records', 'about'].includes(page)
        ? 'me'
        : 'services'
  const nav = pages
    .map((k) =>
      button(
        icon(k, 23) + pageTitles[k] + (k === 'message' ? Desk.badge() : ''),
        'go',
        k,
        k === tab ? 'on' : '',
        k === tab ? 'aria-current="page"' : '',
      ),
    )
    .join('')
  const logo = `<img src="brand.svg" alt=""><span>内蒙古煤炭交易中心</span>`
  const bell = button(
    icon('bell', 23) + Desk.badge(),
    'go',
    'message',
    'square bell',
    'aria-label="消息中心"',
  )
  const flag = button((practicing ? '交易演练' : '官网快照') + icon('down', 12), 'chooseScene', '', 'demo')
  by('head').innerHTML =
    `<div class="headerwrap">${goBtn(logo, 'home', 'logolink')}${flag}<nav class="topnav">${nav}</nav>${bell}</div>` +
    (page === 'home'
      ? ''
      : `<div class="subhead">${button(icon('back', 22), 'back', '', 'square', 'aria-label="返回"')}<h1>${pageTitles[page]}</h1>${page === 'trade' ? goBtn(icon('map', 21) + '地图', 'map', 'hmap') : page === 'map' ? goBtn('列表', 'trade', 'hmap') : button(icon('info', 20), 'go', 'about', 'square', 'aria-label="数据说明"')}</div>`)
  by('nav').innerHTML = nav
  by('nav').hidden = !pages.includes(page)
  document.title = (page === 'home' ? '' : pageTitles[page] + ' · ') + '内蒙古煤炭交易中心 · 移动演示版'
}
function render(top = true) {
  closeModal()
  filterKey = ''
  if (page === 'map') CoalMap.unmount()
  if(location.hash==='#plan'&&page==='assistant'&&by('criteria')&&!by('criteria').reportValidity()){
    history.replaceState(history.state,'','#'+here); return
  }
  Assistant.leave()
  try {
    here = decodeURIComponent(location.hash.slice(1)) || 'home'
  } catch {
    here = 'home'
  }
  ;[page, arg = ''] = here.split('/')
  if (!Object.hasOwn(pageTitles, page)) page = 'home'
  by('notice').className = ''
  if (arg && ['detail','assistant','chat','map'].includes(page)) {
    const lot = rowBy(arg)
    if (lot) setScene(!lot.official)
  }
  if (['publish','publication','postings'].includes(page)) setScene(true)
  Desk.enter()
  document.body.dataset.page = page
  bar()
  let c = by('content')
  c.className = 'page-' + page
  if (page === 'home') c.innerHTML = homepage()
  else if (page === 'trade') {
    c.innerHTML = tradeView()
    bindMarket()
  } else if (page === 'map') {
    let filtered =
      mapChoice === 'filter'
        ? matchRows()
        : mapChoice === 'active'
          ? rows.filter(active)
          : mapChoice === 'fav'
            ? rows.filter((x) => fav.includes(x.id))
            : rows
    c.innerHTML = `<div class="rail maprail">${[
      ['all', '全部场次'],
      ['active', '在挂 / 预告'],
      ['filter', '交易页筛选'],
      ['fav', '我的关注'],
    ]
      .map(([k, v]) => button(v, 'mapChoice', k, k === mapChoice ? 'sel' : ''))
      .join('')}</div><div id="cartography"></div>`
    CoalMap.mount(by('cartography'), { rows: filtered, focusId: mapChoice === 'all' ? arg : '' })
  } else if (page === 'detail') {
    const r = rowBy(arg)
    if (r) {
      recent = [arg, ...recent.filter((s) => s !== arg)].slice(0, 50)
      save('recent', recent)
      c.innerHTML = tradeDetail(r, {
        escape: esc,
        status,
        fav: fav.includes(arg),
        km: CoalMap.km(r),
        dest: CoalMap.dest()?.n || '',
        point: CoalMap.point(r),
        amap: CoalMap.amap(r),
      })
    } else c.innerHTML = empty('未收录该场次', goBtn('返回交易大厅', 'trade', 'redbtn'))
  } else if (!Publishing.draw(c) && !Portal.view(c) && !Desk.render(c) && !Planner.draw(c) && !Assistant.render(c)) renderServices(c)
  if (top) window.scrollTo(0, 0)
  updateTimers()
}
function changed() {
  if (!CoalMap.dest()) {
    delete filter.km
    if (order === '里程最近') order = '推荐'
  }
  if (!market || !here || page === 'map') return
  if (page === 'assistant') {
    Assistant.sync()
    return
  }
  if (page === 'cost') {
    updateCost()
    return
  }
  if (page === 'trade' && filterKey) {
    if (!CoalMap.dest()) delete draft.km
    by('query').closest('.tsearch').querySelector('.tloc span').textContent =
      CoalMap.dest()?.n || '运输地'
    drawFilter(filterKey)
    if (filterKey === 'all') marketActs.jump('limit')
    renderCards()
    return
  }
  render(false)
}
async function start() {
  try {
    const load = async (name) => {
      let r = await fetch(name + '.json')
      if (r.status === 401) {
        location.reload()
        throw Error('请重新登录')
      }
      if (!r.ok) throw Error('未加载' + name)
      return r.json()
    }
    ;[market, feed, geo, aliases, routes, portal] = await Promise.all(
      ['market', 'feed', 'geo', 'aliases', 'routes','portal'].map(load),
    )
    if(portal.sample) practicing=true
    await Desk.init()
    CoalMap.init({
      geo,
      routes,
      aliases,
      rows,
      status,
      active,
      detail: (id) => go('detail/' + id),
      change: changed,
      openMap: () => {
        mapChoice = 'all'
        go('map')
      },
      notify: pop,
    })
    Object.assign(actions, marketActs, serviceActs, Publishing.actions, Portal.actions, Desk.actions, Assistant.actions, Planner.actions)
    render()
    setInterval(updateTimers, 1000)
  } catch (err) {
    console.error(err)
    by('content').innerHTML =
      '<div class="loading"><h2>交易中心暂未加载</h2><p>' +
      esc(err.message) +
      '</p>' +
      button('重新载入', 'reload', '', 'redbtn') +
      '</div>'
  }
}
start()

const visitChannel =
  typeof BroadcastChannel === 'function' ? new BroadcastChannel('mengmei-session') : null
if (visitChannel)
  visitChannel.onmessage = (e) => {
    if (e.data === 'logout') location.replace('/')
  }
actions.logout = async (_, el) => {
  if (el.disabled) return
  el.disabled = true
  try {
    const r = await fetch('/api/logout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
      cache: 'no-store',
    })
    if (!r.ok) throw Error()
    Desk.clearLocal()
    visitChannel?.postMessage('logout')
    location.replace('/')
  } catch {
    el.disabled = false
    pop('未能退出，请检查网络后重试')
  }
}
async function checkVisit() {
  if (document.hidden) return
  try {
    const res = await fetch('/api/session', { cache: 'no-store' })
    if (res.status === 401) location.reload()
  } catch {}
}
document.addEventListener('visibilitychange', checkVisit)
window.addEventListener('pageshow', (e) => {
  if (e.persisted) checkVisit()
})
setInterval(checkVisit, 300000)
