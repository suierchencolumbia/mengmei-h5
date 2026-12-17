// 矿点坐标及路线采用 WGS84，预计算距离（米）按 routes.seats 顺序存储。
;(() => {
  'use strict'
  let ctx,
    points,
    names,
    aliases,
    target,
    roads,
    view,
    dialog,
    activeJob,
    lastRequest = 0
  const esc = (s) =>
    String(s ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    )
  const num = (n) => Number(n).toLocaleString('zh-CN', { maximumFractionDigits: 2 })
  const key = (p) => p.lng + ',' + p.lat
  const isPoint = (p) =>
    p &&
    p.lng >= 70 &&
    p.lng <= 140 &&
    p.lat >= 1 &&
    p.lat <= 59 &&
    Number.isFinite(p.lng) &&
    Number.isFinite(p.lat) &&
    typeof p.n === 'string'
  const load = (k, def) => {
    try {
      return JSON.parse(localStorage.getItem('nmg.h5.map.' + k)) ?? def
    } catch {
      return def
    }
  }
  function store(k, v) {
    try {
      localStorage.setItem('nmg.h5.map.' + k, JSON.stringify(v))
    } catch {
      ctx?.notify?.('本次修改仅在当前页面有效')
    }
  }
  const icon = (k, size = 19) =>
    `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" width="${size}" height="${size}" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round"><path d="${
      {
        pin: 'M19.7 10c0 5.7-7.7 12-7.7 12S4.3 15.7 4.3 10a7.7 7.7 0 1 1 15.4 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
        route: 'M3 11 21 3l-8 18-2.5-7.5L3 11Z',
        go: 'M9 5l7 7-7 7',
        plus: 'M5 12h14M12 5v14',
        minus: 'M5 12h14',
        reset:
          'M12 2v4m0 12v4M2 12h4m12 0h4M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
        close: 'M6 6l12 12M6 18 18 6',
        search: 'M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0Z',
        layers: 'M2 8 12 3l10 5-10 5ZM2 12l10 5 10-5M2 16l10 5 10-5',
        car: 'M3 16V9h18v7h-2m-14 0H3m6 0h6M4 9l2-5h12l2 5M9 16a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm10 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM6 12h2m8 0h2',
      }[k]
    }"/></svg>`
  function init(options) {
    unmount()
    ctx = options
    points = new Map(ctx.geo.mines.map((p) => [p.id, p]))
    names = new Map()
    for (const p of ctx.geo.mines) names.set(p.n, names.has(p.n) ? null : p)
    aliases = Object.entries(ctx.aliases || {}).sort((a, b) => b[0].length - a[0].length)
    target = load('dest', null)
    if (!isPoint(target)) target = null
    roads = load('roads', {})
  }
  function point(row) {
    if (!row) return null
    const mine = String(row.mine || '').trim()
    return (
      points.get(row.mid) ||
      names.get(mine) ||
      points.get(aliases.find(([k]) => mine.includes(k))?.[1]) ||
      null
    )
  }
  function route(p) {
    if (!p || !target || !ctx) return null
    const index = ctx.routes.seats.findIndex((t) => key(t) === key(target)),
      pre = ctx.routes.points[p.id]
    if (index >= 0 && pre && pre.from.join(',') === key(p) && Number.isFinite(pre.m[index])) {
      return { m: pre.m[index], snap: pre.snap, last: [11, 77, 2, 77, 27, 29, 7, 20, 68][index] }
    }
    const item = roads[key(target) + '/' + key(p)]
    return Number.isFinite(item?.m) && item.m >= 0 ? item : null
  }
  function km(row) {
    const item = route(point(row))
    return item ? item.m / 1000 : null
  }
  function amap(row) {
    const p = point(row)
    if (!p || !target) return null
    return (
      'https://uri.amap.com/navigation?from=' +
      key(p) +
      ',' +
      encodeURIComponent('供货矿点') +
      '&to=' +
      key(target) +
      ',' +
      encodeURIComponent('收货点') +
      '&mode=car&policy=0&coordinate=wgs84&src=coalh5&callnative=1'
    )
  }
  function closeDialog() {
    if (!dialog) return
    const el = dialog
    dialog = null
    el.close?.()
    el.remove()
  }
  function modal(title, html) {
    closeDialog()
    const el = (dialog = document.createElement('dialog'))
    el.className = 'cm-dialog'
    el.setAttribute('aria-label', title)
    el.innerHTML = `<div class="cm-sheet"><div class="cm-title">${esc(title)}<button aria-label="关闭" class="cm-x">${icon('close')}</button></div>${html}</div>`
    document.body.append(el)
    el.querySelector('.cm-x').onclick = closeDialog
    el.onclick = (e) => {
      if (e.target === el) closeDialog()
    }
    el.onclose = () => {
      if (dialog === el) dialog = null
      el.remove()
    }
    if (el.showModal) el.showModal()
    else el.setAttribute('open', '')
    return el
  }
  function missing() {
    const candidates = [...(view?.items || []).map((item) => item.p), ...ctx.rows.map(point)]
    return [...new Map(candidates.filter((p) => p && !route(p)).map((p) => [key(p), p])).values()].slice(
      0,
      60,
    )
  }
  function changed() {
    if (view) {
      view.selected = []
      view.sort = target ? 'distance' : 'new'
      view.limit = 15
      view.render(true)
    }
    ctx.change?.()
  }
  function setTarget(p, ask) {
    activeJob?.abort()
    activeJob = null
    target = p
    store('dest', p)
    closeDialog()
    changed()
    if (!p) {
      ctx.notify?.('已移除运输目的地')
      return
    }
    if (ask && missing().length) {
      askRoad()
      return
    }
    ctx.notify?.('已设为运输目的地 · ' + p.n)
  }
  function askRoad() {
    if (!target || activeJob) return
    const ps = missing()
    if (!ps.length) {
      ctx.notify?.('已有可用路线')
      return
    }
    const el = modal(
      '查询公路里程',
      `<p class="cm-copy">将 ${ps.length} 个矿点与「${esc(target.n)}」的经纬度提交给 OSRM 查询普通驾车距离。结果保存在本机，不含货车限行、限高和限重。</p><div class="cm-actions"><button class="cm-soft" id="cm-no">暂不查询</button><button class="cm-main" id="cm-yes">同意并查询</button></div>`,
    )
    el.querySelector('#cm-no').onclick = closeDialog
    el.querySelector('#cm-yes').onclick = () => {
      closeDialog()
      lookup(ps)
    }
  }
  async function lookup(ps) {
    if (!target || activeJob) return
    if (Date.now() - lastRequest < 3000) {
      ctx.notify?.('请间隔三秒再查询')
      return
    }
    lastRequest = Date.now()
    const job = (activeJob = new AbortController()),
      timer = setTimeout(() => job.abort(), 16000),
      stamp = key(target)
    const coords = [...ps, target].map((p) => p.lng.toFixed(6) + ',' + p.lat.toFixed(6)).join(';')
    const endpoint =
      'https://routing.openstreetmap.de/routed-car/table/v1/driving/' +
      coords +
      '?sources=' +
      ps.map((_, i) => i).join(';') +
      '&destinations=' +
      ps.length +
      '&annotations=distance'
    ctx.notify?.('正在查询公路里程')
    view?.header()
    try {
      const resp = await fetch(endpoint, {
        credentials: 'omit',
        referrerPolicy: 'origin',
        signal: job.signal,
        redirect: 'error',
      })
      if (!resp.ok) throw Error()
      const data = await resp.json()
      if (activeJob !== job || !target || stamp !== key(target)) return
      if (data.code !== 'Ok' || data.distances?.length !== ps.length) throw Error()
      let count = 0
      data.distances.forEach((vals, i) => {
        const m = vals?.[0]
        if (Number.isFinite(m) && m >= 0) {
          roads[stamp + '/' + key(ps[i])] = {
            m,
            snap: Math.round(data.sources[i].distance),
            last: Math.round(data.destinations[0].distance),
          }
          count++
        }
      })
      if (!count) throw Error()
      roads = Object.fromEntries(Object.entries(roads).slice(-800))
      store('roads', roads)
      changed()
      ctx.notify?.('已获得 ' + count + ' 条公路里程')
    } catch {
      if (job === activeJob) ctx.notify?.('暂未取得公路里程，可打开高德核对路线')
    } finally {
      clearTimeout(timer)
      if (job === activeJob) {
        activeJob = null
        view?.header()
      }
    }
  }
  function destination(custom = null) {
    const given = isPoint(custom) ? custom : target
    const el = modal(
      '运输目的地',
      `
 <div class="cm-line"><span>选择旗区参考点</span>${target ? '<button id="cm-remove">移除目的地</button>' : ''}</div>
 <div class="cm-seats">${ctx.routes.seats.map((p, i) => `<button class="${target && key(p) === key(target) ? 'on' : ''}" data-seat="${i}">${esc(p.n)}</button>`).join('')}</div>
 <div class="cm-line"><span>自定义收货地</span><button id="cm-choose">${icon('pin', 17)}地图选点</button></div>
 <form class="cm-form">
 <label>地点名称<input id="cm-name" name="title" maxlength="36" placeholder="例如，一号厂区" value="${esc(given?.n)}"></label>
 <div class="cm-coords">${['lng', 'lat'].map((k, i) => `<label>${i ? '纬度' : '经度'}<input type="number" inputmode="decimal" required min="${i ? 1 : 70}" max="${i ? 59 : 140}" step="any" name="${k}" placeholder="${i ? '39.6100' : '109.7900'}" value="${esc(given?.[k])}"></label>`).join('')}</div>
 <p class="cm-note">使用 WGS84 坐标。收货地保存在本机，自定义地点可在保存后选择是否联网查路。</p>
 <button class="cm-main" type="submit">保存收货地</button></form>`,
    )
    el.querySelectorAll('[data-seat]').forEach(
      (b) => (b.onclick = () => setTarget(ctx.routes.seats[Number(b.dataset.seat)], false)),
    )
    if (target) el.querySelector('#cm-remove').onclick = () => setTarget(null, false)
    el.querySelector('#cm-choose').onclick = () => {
      const entered = el.querySelector('#cm-name').value.trim(),
        name = entered === target?.n && ctx.routes.seats.some((t) => t.n === entered) ? '' : entered
      closeDialog()
      if (view?.node.isConnected) view.pick(name)
      else {
        selecting = name
        if (ctx.openMap) ctx.openMap()
        else {
          selecting = null
          ctx.notify?.('请前往矿点地图选取收货地')
        }
      }
    }
    el.querySelector('form').onsubmit = (e) => {
      e.preventDefault()
      const f = e.currentTarget.elements
      setTarget(
        {
          n: el.querySelector('#cm-name').value.trim() || '我的收货地',
          lng: +f.lng.value,
          lat: +f.lat.value,
        },
        true,
      )
    }
  }
  let selecting = null
  const state = (r) => (ctx.active(r) ? ctx.status(r) : '历史')
  const live = (r) => state(r) !== '历史'
  const priority = (a, b) =>
    Number(state(a) === '历史') - Number(state(b) === '历史') ||
    String(b.start || '').localeCompare(a.start || '')
  const amount = (r) => (+r.price > 0 ? '¥' + num(r.price) : '未披露')
  const dist = (p) => {
    const d = route(p)
    return d ? (d.m / 1000).toFixed(1) + ' km' + (d.snap > 1000 || d.last > 1000 ? ' *' : '') : '待查询'
  }
  function unmount() {
    if (view) {
      view.stop()
      view = null
    }
  }
  function mount(container, { rows = ctx.rows, focusId } = {}) {
    unmount()
    const matched = new Map(),
      focus = rows.find((r) => String(r.id) === String(focusId)),
      fp = point(focus)
    for (const row of rows) {
      const p = point(row)
      if (!p) continue
      if (!matched.has(p.id)) matched.set(p.id, { p, rs: [] })
      matched.get(p.id).rs.push(row)
    }
    const items = [...matched.values()]
    items.forEach((item) => item.rs.sort(priority))
    items.sort((a, b) => priority(a.rs[0], b.rs[0]))
    container.innerHTML = `<section class="cm-shell"><div class="cm-map">
 <div class="cm-transport"></div>
 <div class="cm-viewport"><canvas aria-label="鄂尔多斯矿点示意图"></canvas><div class="cm-bubbles"></div>
 <div class="cm-tools"><button data-cm="plus" aria-label="放大">${icon('plus')}</button><button data-cm="minus" aria-label="缩小">${icon('minus')}</button><button data-cm="reset" aria-label="复位">${icon('reset')}</button></div>
 <div class="cm-helper"></div><div class="cm-source">区位示意 · GEM / Natural Earth</div></div>
 <div class="cm-mapnote"></div></div>
 <div class="cm-results"><div class="cm-search"><label>${icon('search', 17)}<input type="search" aria-label="搜索矿名、企业或旗区" placeholder="矿名、企业或旗区"></label><select aria-label="排序"><option value="new">最新报价</option><option value="distance">公路最近</option><option value="cheap">价格最低</option></select></div><div class="cm-found"></div><div class="cm-cards"></div></div></section>`
    const node = container.querySelector('.cm-shell'),
      q = (sel) => node.querySelector(sel),
      atlas = q('.cm-viewport'),
      canvas = q('canvas')
    const vm = (view = {
      node,
      items,
      selected: fp ? [fp.id] : [],
      limit: 15,
      sort: target ? 'distance' : 'new',
      header,
      render,
      pick,
      stop,
    })
    let visible = items,
      picking = false,
      pickName = '',
      query = '',
      cx,
      cy,
      z,
      w,
      h,
      clusters = [],
      raf = 0,
      observer
    function header() {
      q('.cm-transport').innerHTML =
        `<button data-cm="dest">${icon('pin', 20)}<span>${target ? '运至 <b>' + esc(target.n) + '</b>' : '设置运输目的地'}</span><strong>${target ? '更换' : '选择'}${icon('go', 15)}</strong></button>`
      q('.cm-mapnote').innerHTML =
        `<span>${target ? '普通驾车 · 未计货车限行' : '红色为在挂或预告，灰色为历史'}</span>${target && missing().length ? `<button data-cm="query">${activeJob ? '查询中…' : '补查里程'}</button>` : '<button data-cm="info">说明</button>'}`
      q('select').value = vm.sort
    }
    function cards() {
      const out = visible.filter((t) => !vm.selected.length || vm.selected.includes(t.p.id))
      const rs = out.flatMap((t) => t.rs)
      const value = (r) => (vm.sort === 'cheap' ? Number(r.price) || Infinity : (km(r) ?? Infinity))
      rs.sort(
        (a, b) =>
          +!!(focusId && b === focus) - +!!(focusId && a === focus) ||
          (vm.sort !== 'new' && value(a) - value(b)) ||
          priority(a, b),
      )
      q('.cm-found').innerHTML =
        `<b>${out.length} 个矿点 · ${rs.length} 条场次</b>${vm.selected.length ? '<button data-cm="all">显示全部 ×</button>' : `<small>${rs.some(r=>r.official) ? (rs.some(r=>!live(r)) ? '快照含历史场次' : '官网快照') : '模拟报价'}</small>`}`
      q('.cm-cards').innerHTML = rs.length
        ? rs
            .slice(0, vm.limit)
            .map((r, i) => {
              const p = point(r),
                d = route(p),
                closed = state(r) === '历史'
              return `<article class="cm-card"><button class="cm-core" data-cm="detail" data-i="${i}">
   <div class="cm-mainline"><b>${esc(r.mine || p.n)}</b><strong class="${closed ? 'cm-past' : ''}">${amount(r)}${+r.price > 0 ? '<small> / 吨</small>' : ''}</strong></div>
   <div class="cm-sub">${esc([r.mode, state(r), r.kind || r.coal, r.q ? 'Q' + r.q : null, +r.tons ? num(r.tons) + ' 吨' : null].filter(Boolean).join(' · '))}</div>
   <div class="cm-meta">${esc(r.priceLabel || '报价')} · ${esc((r.start || '').slice(0, 16))}${icon('go', 14)}</div></button>
   <div class="cm-links"><button data-cm="focus" data-id="${esc(p.id)}">${icon('pin', 15)}${esc(p.c || '矿点定位')}</button>
   ${target ? `<a href="${esc(amap(r))}" target="_blank" rel="noreferrer">${icon('route', 15)}${d ? dist(p) + ' · ' : ''}高德路线</a>` : `<button data-cm="dest">${icon('car', 16)}查公路里程</button>`}</div></article>`
            })
            .join('') +
          (rs.length > vm.limit ? '<button data-cm="more" class="cm-more">查看更多场次</button>' : '') +
          `<p class="cm-foot">${target ? '* 起终点距道路超过 1 公里，请核对实际装车口和厂门。<br>© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap 贡献者</a> · OSRM　' : ''}<button data-cm="info">数据说明</button></p>`
        : `<div class="cm-empty">${query ? '暂无匹配矿点' : '这些场次暂无可定位的煤矿'}${query ? '<br><button data-cm="clear">清空搜索</button>' : ''}</div>`
      vm.list = rs
    }
    function pick(name) {
      picking = true
      pickName = name
      q('.cm-helper').innerHTML = '<button data-cm="cancel">点地图选择收货地　× 取消</button>'
      draw()
      if (atlas.getBoundingClientRect().top < 0) node.scrollIntoView({ block: 'start' })
    }
    function cancel() {
      picking = false
      q('.cm-helper').innerHTML = ''
      draw()
    }
    function render(reset = false) {
      visible = items
        .map(({ p, rs }) => ({
          p,
          rs: rs.filter(
            (r) => !query || [p.n, p.c, r.mine, r.firm, r.batch].join(' ').toLowerCase().includes(query),
          ),
        }))
        .filter((t) => t.rs.length)
      header()
      cards()
      if (reset) fit()
      draw()
    }
    function showMine(p) {
      vm.selected = [p.id]
      vm.limit = 15
      cx = p.lng
      cy = p.lat
      z = Math.max(z, 1000)
      cards()
      draw()
      if (atlas.getBoundingClientRect().top < 0)
        node.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
    q('select').onchange = (e) => {
      if (e.target.value === 'distance' && !target) {
        e.target.value = vm.sort
        destination()
        return
      }
      focusId = null
      vm.sort = e.target.value
      vm.limit = 15
      cards()
    }
    q('input').oninput = (e) => {
      query = e.target.value.trim().toLowerCase()
      vm.selected = []
      vm.limit = 15
      render(true)
    }
    node.onclick = (e) => {
      const el = e.target.closest('[data-cm]')
      if (!el) return
      const d = el.dataset
      switch (d.cm) {
        case 'dest':
          cancel()
          destination()
          break
        case 'query':
          askRoad()
          break
        case 'cancel':
          cancel()
          break
        case 'more':
          vm.limit += 15
          cards()
          break
        case 'detail':
          ctx.detail(vm.list[+d.i].id)
          break
        case 'focus':
          showMine(points.get(d.id))
          break
        case 'all':
        case 'clear':
        case 'reset':
          if (d.cm === 'clear') {
            query = ''
            q('input').value = ''
          }
          vm.selected = []
          focusId = null
          vm.limit = 15
          render(true)
          break
        case 'plus':
          zoom(1.55)
          break
        case 'minus':
          zoom(1 / 1.55)
          break
        case 'pin': {
          const c = clusters[+d.i]
          if (!c) return
          const ps = c.members.map((item) => item.p)
          vm.selected = ps.map((p) => p.id)
          vm.limit = 15
          focusId = null
          cx = ps.reduce((a, p) => a + p.lng, 0) / ps.length
          cy = ps.reduce((a, p) => a + p.lat, 0) / ps.length
          if (ps.length > 1) z = Math.min(14500, z * 2.1)
          cards()
          draw()
          break
        }
        case 'info':
          modal(
            '里程与矿点说明',
            `<p class="cm-copy">仅展示能匹配参考坐标的场次。价格标记优先展示当前场次，再按发布时间排序。气泡标注首条场次价格，角标为聚合矿点数量。点击可放大。</p><p class="cm-copy">矿点参考 Global Energy Monitor，区位底图参考 Natural Earth、DataV。示意图仅用于找煤，定位与实际装车口可能不同。</p><p class="cm-copy">九个旗区均为参考点，内置 414 组普通驾车路线。数据取自 2026 年 12 月 17 日的 OSRM 道路规划。未考虑货车限行、限高和限重。打开高德会传递矿点与收货地坐标，请核对车辆信息。</p><p class="cm-note">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap 贡献者</a> · OSRM</p>`,
          )
      }
    }

    function size() {
      w = atlas.clientWidth || 330
      h = atlas.clientHeight || 305
    }
    const project = (x, y) => [(x - cx) * z * 0.776 + w / 2, (cy - y) * z + h / 2]
    const inv = (x, y) => ({
      lng: +(cx + (x - w / 2) / (z * 0.776)).toFixed(6),
      lat: +(cy - (y - h / 2) / z).toFixed(6),
    })
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
    function fit() {
      size()
      const ps = visible.map((t) => t.p)
      if (!ps.length) {
        cx = 109.97
        cy = 39.14
        z = 115
        return
      }
      if (target && target.lng > 106.5 && target.lng < 112 && target.lat > 37.8 && target.lat < 41)
        ps.push(target)
      const xs = ps.map((p) => p.lng),
        ys = ps.map((p) => p.lat)
      cx = (Math.min(...xs) + Math.max(...xs)) / 2
      cy = (Math.min(...ys) + Math.max(...ys)) / 2
      z = clamp(
        Math.min(
          (w - 112) / (0.776 * (Math.max(...xs) - Math.min(...xs))),
          (h - 82) / (Math.max(...ys) - Math.min(...ys)),
        ),
        40,
        710,
      )
      cx += 13 / z / 0.776
      cy += 9 / z
    }
    function zoom(scale, x = w / 2, y = h / 2) {
      const a = inv(x, y)
      z = clamp(z * scale, 42, 14500)
      const b = inv(x, y)
      cx += a.lng - b.lng
      cy += a.lat - b.lat
      queue()
    }
    function queue() {
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0
          draw()
        })
    }
    function draw() {
      if (!node.isConnected) return
      size()
      const g = canvas.getContext('2d'),
        dpr = Math.min(2.5, window.devicePixelRatio || 1)
      canvas.width = w * dpr
      canvas.height = h * dpr
      g.scale(dpr, dpr)
      g.fillStyle = '#f1f3ed'
      g.fillRect(0, 0, w, h)
      const path = (coords) => {
        g.beginPath()
        for (let i = 0; i < coords.length; i++) {
          const [x, y] = coords[i]
          g[i ? 'lineTo' : 'moveTo'](...project(x, y))
        }
      }
      const pal = [
        '#ecf2e7',
        '#f6f5e9',
        '#e5f0e1',
        '#f1f3e9',
        '#f0f3ec',
        '#e9f1de',
        '#f5f2e4',
        '#f4f2e4',
        '#e8f1e3',
      ]
      ctx.geo.districts.forEach(([, line], i) => {
        path(line)
        g.fillStyle = pal[i % 9]
        g.fill()
        g.setLineDash([3, 4])
        g.strokeStyle = '#c2cec3'
        g.lineWidth = 1
        g.stroke()
      })
      g.lineJoin = 'round'
      g.lineCap = 'round'
      const lines = (k, n, c, dash = []) => {
        g.strokeStyle = c
        g.lineWidth = n
        g.setLineDash(dash)
        for (const line of ctx.geo[k]) {
          path(line)
          g.stroke()
        }
      }
      const weight = clamp(z / 150, 0.8, 1.8)
      lines('water', 5 * weight, '#a2d6ee')
      lines('roads', 3.9 * weight, '#e8d7a0')
      lines('roads', 2.3 * weight, '#fffdf5')
      lines('rail', 1, '#abb6af', [5, 4])
      g.setLineDash([])
      const occupied = []
      const posFor = (p) => project(p.lng, p.lat)
      clusters = []
      if (!picking) {
        const sorted = [...visible].sort(
          (a, b) =>
            Number(vm.selected.includes(b.p.id)) - Number(vm.selected.includes(a.p.id)) ||
            priority(a.rs[0], b.rs[0]),
        )
        for (const item of sorted) {
          const [x, y] = posFor(item.p)
          if (x < 0 || x > w || y < 0 || y > h) continue
          const px = clamp(x, 36, w - (y < 147 ? 74 : 36)),
            py = clamp(y, 37, h - 19)
          let group = clusters.find((c) => Math.abs(c.x - px) < 72 && Math.abs(c.y - py) < 38)
          if (group && live(group.members[0].rs[0])) {
            // Keep current prices readable even in the dense northeastern mining area.
            const historical = !live(item.rs[0])
            const near =
              historical &&
              clusters.find(
                (c) => !live(c.members[0].rs[0]) && Math.abs(c.x - px) < 86 && Math.abs(c.y - py) < 61,
              )
            const offset =
              !near &&
              [
                [0, -40],
                [0, 40],
                [-73, 0],
                [73, 0],
                [-73, -40],
                [73, -40],
                [-73, 40],
                [73, 40],
              ]
                .map(([dx, dy]) => [px + dx, py + dy])
                .find(
                  ([u, v]) =>
                    u > 34 &&
                    v > 34 &&
                    u < w - (v < 147 ? 74 : 34) &&
                    v < h - 18 &&
                    !clusters.some((c) => Math.abs(c.x - u) < 72 && Math.abs(c.y - v) < 38),
                )
            if (near) group = near
            else if (offset) {
              clusters.push({ x: offset[0], y: offset[1], members: [item] })
              continue
            }
          }
          if (group) group.members.push(item)
          else clusters.push({ x: px, y: py, members: [item] })
        }
      }
      const html = clusters
        .map((c, i) => {
          const current = c.members.find((t) => live(t.rs[0]))?.rs[0] || c.members[0].rs[0],
            count = c.members.length,
            active = c.members.some((t) => vm.selected.includes(t.p.id))
          const past = c.members.every((t) => state(t.rs[0]) === '历史')
          const title = count > 1 ? count + ' 个矿点' : current.mine + ' · ' + amount(current)
          occupied.push([c.x, c.y - 14])
          const [mx, my] = posFor(c.members[0].p)
          if (Math.hypot(mx - c.x, my - c.y) > 5) {
            g.strokeStyle = '#8796a6'
            g.lineWidth = 1
            g.beginPath()
            g.moveTo(mx, my)
            g.lineTo(c.x, c.y - 3)
            g.stroke()
            g.beginPath()
            g.arc(mx, my, 2, 0, Math.PI * 2)
            g.fillStyle = '#637488'
            g.fill()
          }
          return `<button class="cm-pin ${past ? 'cm-archive' : ''} ${active ? 'cm-active' : ''}" style="left:${c.x}px;top:${c.y}px" data-cm="pin" data-i="${i}" aria-label="${esc(title)}">${count > 1 ? (past ? icon('layers', 14) + count + ' 矿' : amount(current) + '<i>' + count + '</i>') : amount(current)}</button>`
        })
        .join('')
      let flag = ''
      if (target) {
        const [x, y] = posFor(target)
        if (x > 0 && y > 0 && x < w && y < h) {
          flag = `<div class="cm-flag" style="left:${x}px;top:${y}px">收</div>`
          occupied.push([x, y + 9])
        }
      }
      q('.cm-bubbles').innerHTML = html + flag
      const places = [
        { n: '鄂尔多斯', lng: 109.72, lat: 39.58 },
        ...ctx.geo.seats,
        { n: '神木', lng: 110.5, lat: 38.82 },
        { n: '榆林', lng: 109.73, lat: 38.28 },
        { n: '包头', lng: 109.84, lat: 40.65 },
        { n: '府谷', lng: 111.06, lat: 39.03 },
      ]
      for (const p of places) {
        const [x, y] = posFor(p)
        if (
          x < 14 ||
          x > w - 14 ||
          y < 14 ||
          y > h - 5 ||
          occupied.some(([a, b]) => Math.abs(x - a) < 62 && Math.abs(y - b) < 22)
        )
          continue
        g.font = p.n === '鄂尔多斯' ? 'bold 16px sans-serif' : '600 12px sans-serif'
        g.textAlign = 'center'
        g.lineWidth = 3
        g.strokeStyle = '#ffffffdc'
        g.strokeText(p.n, x, y)
        g.fillStyle = p.n === '鄂尔多斯' ? '#43576b' : '#73847a'
        g.fillText(p.n, x, y)
        occupied.push([x, y])
      }
    }
    const touches = new Map(),
      pos = (e) => {
        const rect = atlas.getBoundingClientRect()
        return [e.clientX - rect.left, e.clientY - rect.top]
      }
    let moved = false,
      initial
    function span() {
      const [a, b] = [...touches.values()]
      return [Math.hypot(a[0] - b[0], a[1] - b[1]), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    }
    atlas.onpointerdown = (e) => {
      if (e.target.closest('button') || touches.size > 1 || e.button > 0) return
      atlas.setPointerCapture?.(e.pointerId)
      initial = pos(e)
      touches.set(e.pointerId, initial)
      moved = touches.size > 1
    }
    atlas.onpointermove = (e) => {
      const old = touches.get(e.pointerId)
      if (!old) return
      const distance = touches.size === 2 ? span()[0] : 0,
        cur = pos(e)
      touches.set(e.pointerId, cur)
      if (distance) {
        const [d, x, y] = span()
        zoom(d / distance, x, y)
        return
      }
      if (Math.hypot(cur[0] - initial[0], cur[1] - initial[1]) > 4) moved = true
      if (moved) {
        cx = clamp(cx - (cur[0] - old[0]) / z / 0.776, 106.4, 113.1)
        cy = clamp(cy + (cur[1] - old[1]) / z, 37.6, 41.1)
        queue()
      }
    }
    atlas.onpointerup = (e) => {
      if (!touches.has(e.pointerId)) return
      touches.delete(e.pointerId)
      if (moved || touches.size || !picking) return
      const p = inv(...pos(e))
      cancel()
      destination({ ...p, n: pickName || '地图收货点' })
    }
    atlas.onpointercancel = (e) => touches.delete(e.pointerId)
    atlas.onlostpointercapture = (e) => touches.delete(e.pointerId)
    atlas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault()
        zoom(e.deltaY < 0 ? 1.22 : 0.82, ...pos(e))
      },
      { passive: false },
    )
    function stop() {
      observer?.disconnect()
      if (raf) cancelAnimationFrame(raf)
      touches.clear()
      node.remove()
    }
    if (window.ResizeObserver) {
      observer = new ResizeObserver(() => {
        if (node.isConnected) {
          if (Math.abs(atlas.clientWidth - w) > 14 && !vm.selected.length) fit()
          queue()
        }
      })
      observer.observe(atlas)
    }
    render(true)
    if (fp) showMine(fp)
    if (selecting !== null) {
      const n = selecting
      selecting = null
      pick(n)
    }
  }
  window.CoalMap = { init, mount, unmount, destination, dest: () => target, point, km, amap }
})()
