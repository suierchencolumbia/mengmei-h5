/** Public records only. No order or bid is sent from the detail screen. */
;(() => {
  'use strict'
  const filled = (x) => x != null && String(x).trim() !== ''
  const esc = (x) =>
    String(x ?? '').replace(
      /[&<>"']/g,
      (c) =>
        ({
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;',
        })[c],
    )
  const show = (x, digits = 0) =>
    filled(x) && Number.isFinite(Number(x))
      ? Number(x).toLocaleString('zh-CN', {
          minimumFractionDigits: digits,
          maximumFractionDigits: Math.max(2, digits),
        })
      : ''
  const withUnit = (x, u) => (filled(x) ? String(x) + ' ' + u : '')
  const duration = (days, epoch) =>
    !filled(days) ? '' : +days === -1 ? '无限制' : epoch + ' ' + days + ' 个交易日'
  const yesNo = (n) => ({ 0: '否', 1: '是' })[n]
  const principle = {
    0: '价格优先、数量优先、时间优先',
    1: '价格优先、时间优先',
    2: '时间优先、数量优先',
    99: '发起方评选',
  }
  function sourceLink(url, label, className) {
    if (!/^https:\/\/(?:www\.)?nmgctc\.com\.cn\//i.test(url || '')) return ''
    return `<a class="dt-link ${className}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${label}</a>`
  }
  function grid(items) {
    return (
      '<dl class="dt-list">' +
      items
        .filter(Boolean)
        .map(
          ([k, v]) =>
            `<div><dt>${esc(k)}</dt><dd>${filled(v) ? esc(v) : '<span class="dt-na">—</span>'}</dd></div>`,
        )
        .join('') +
      '</dl>'
    )
  }
  function card(title, content, className = '') {
    return `<section class="dt-box ${className}"><h3 class="dt-h">${esc(title)}</h3>${content}</section>`
  }
  const icon = (path, fill = 'none') =>
    `<svg width="18" height="18" viewBox="0 0 24 24" fill="${fill}" aria-hidden="true" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`
  const star =
    'M12 2.5l3.05 6.14 6.78.99-4.91 4.79 1.16 6.75L12 18l-6.08 3.17 1.16-6.75-4.91-4.79 6.78-.99Z'
  const pin =
    'M19.6 10c0 5.1-7.6 11.5-7.6 11.5S4.4 15.1 4.4 10a7.6 7.6 0 0 1 15.2 0ZM14.7 10a2.7 2.7 0 1 1-5.4 0 2.7 2.7 0 1 1 5.4 0'
  const truck =
    'M2 18h2m5 0h6m5 0h2v-6l-4-5h-4M2 15V5h12v12M15 12h6M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Zm11 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z'
  function route(r, ctx) {
    const point = ctx.point
    const origin = r.mine || point?.n || '产地待核实'
    const km = Number.isFinite(ctx.km) && ctx.km >= 0 ? ctx.km.toFixed(1) : ''
    const hint = !point
      ? '暂无可靠矿点坐标，无法计算里程。'
      : !ctx.dest
        ? '设置运输地后，可对比各矿点的公路里程。'
        : !km
          ? '暂无公路里程，可在地图中查询。'
          : '普通驾车参考，装车点和货车限行需另行核实。'
    const amap =
      /^https:\/\/(?:uri|www)\.amap\.com\//i.test(ctx.amap || '') && point && ctx.dest
        ? `<a class="dt-link" href="${esc(ctx.amap)}" target="_blank" rel="noopener noreferrer">高德路线</a>`
        : ''
    return `<section class="dt-box dt-route">
      <div class="dt-line"><h3 class="dt-h">${icon(truck)} 运输路线</h3>
        ${km && ctx.dest && point ? `<strong class="dt-km">${km} <small>公里</small></strong>` : ''}
      </div>
      <div class="dt-stops"><div>${esc(origin)}</div>
      <button type="button" data-act="dest" class="dt-dest"><span>${esc(ctx.dest || '设置运输地')}</span>${ctx.dest ? '<small>更换</small>' : ''}</button></div>
      <p class="dt-sub">${hint}</p>
      ${point ? `<div class="dt-route-links"><button class="dt-link" type="button" data-act="toMap" data-id="${esc(r.id)}">${icon(pin)} 地图定位</button>${amap}</div>` : ''}
    </section>`
  }

  function quality(r) {
    const entries = Object.entries(r.extra || {}).filter(
      ([k, v]) =>
        filled(v) &&
        ![
          '煤种',
          '品类（品牌）',
          '热值(kcal/kg)',
          '硫分(St)(%)',
          '全水分(Mt)(%)',
          '灰分(Aad)(%)',
          '挥发分(Vad)(%)',
          '灰熔点(ST) (℃)',
          '交货方式',
          '运输方式',
          '付款方式',
          '供货煤矿/产地',
          '违约赔付比例',
        ].includes(k) &&
        !(k === '全硫（St,ar）(%)' && !r.extra['硫分(St)(%)']),
    )
    return card(
      '商品属性',
      grid([
        ['煤种', r.kind],
        ['品类（品牌）', r.brand],
        ['热值 kcal/kg', r.q],
        [r.extra?.['全硫（St,ar）(%)'] && !r.extra?.['硫分(St)(%)'] ? '全硫 St,ar %' : '硫分 St %', r.s],
        ['全水分 Mt %', r.w],
        ['灰分 Aad %', r.a],
        ['挥发分 Vad %', r.v],
        ['灰熔点 ST ℃', r.extra?.['灰熔点(ST) (℃)']],
        ...entries,
      ]),
    )
  }
  function trade(r, d, s, tons) {
    const listed = r.mode === '挂牌',
      bid = r.mode === '竞价'
    const terms = listed
      ? [
          ['最小交易量', tons(s.minTrdVol)],
          ['整件下单', yesNo(s.isWholeOrder)],
          ['结算方式', { 0: '线上结算', 1: '线下结算' }[s.settlMode]],
          ['支付方式', String(s.payMode) === '0' ? '仅现金' : ''],
          ['摘牌人限制', { 0: '白名单', 1: '定向交易商', 2: '全体交易商' }[s.cancPrsnLimit] || r.scope],
          ['成交条件', '按挂牌条件摘牌'],
        ]
      : [
          filled(s.enrlStartDateTime) && ['报名开始', s.enrlStartDateTime],
          filled(s.enrlEndDateTime) && ['报名截止', s.enrlEndDateTime],
          bid && filled(s.fredmEndDateTime) && ['自由报价截止', s.fredmEndDateTime],
          r.mode!=='中长期' && ['报价次数', r.mode==='询价' ? '1 次' : String(d.quoteTims) === '0' ? '不限制' : withUnit(d.quoteTims, '次')],
          bid && +d.priceChgMin > 0 && ['最小调价幅度', withUnit(show(d.priceChgMin, 2), '元')],
          bid && +d.priceChgMax > 0 && ['最大调价幅度', withUnit(show(d.priceChgMax, 2), '元')],
          bid && +d.delayTime > 0 && ['延时时间', withUnit(d.delayTime, '秒')],
          bid && +d.respdVolMin > 0 && ['最小回应数量', tons(d.respdVolMin)],
          bid && +d.respdVolMax > 0 && ['最大回应数量', tons(d.respdVolMax)],
          ['整体成交', yesNo(d.isWholeBar)],
          ['成交原则', principle[d.barMode]],
          filled(d.confmEndDateTime) && ['成交确认截止', d.confmEndDateTime],
        ]
    return card(
      '交易信息',
      grid([
        [r.batch && !listed ? '申请编号' : '交易编号', r.batch || r.id],
        r.batch && ['场次 ID', r.id],
        ['交易方向', r.dir],
        ['交易方式', lotType(r) || r.mode],
        listed && filled(s.listgEffDate) && ['挂牌有效期至', s.listgEffDate],
        ...terms,
        ['交货方式', r.trade],
        ['运输方式', r.ship],
        ['付款方式', r.pay],
        ['供货煤矿 / 产地', r.mine],
        filled(r.extra?.['违约赔付比例']) && ['违约赔付比例', r.extra['违约赔付比例']],
      ]),
    )
  }

  function settlement(r, d, s) {
    const contract = '合同生成后'
    return card(
      '交收信息',
      grid([
        ['交收地', r.address],
        filled(s.delivMode) && ['交收方式', String(s.delivMode) === '1' ? '线下交收' : ''],
        ['发货截止日', duration(d.delivGoodsEndDay, contract)],
        ['验货截止日', duration(d.checkGoodsEndDay, '发货后')],
        ['付款截止日', duration(d.paymentEndDay, contract)],
        ['收款截止日', duration(d.paymentCheckEndDay, '线下付款后')],
        ['最终结算截止日', duration(d.lastSettlEndDay, contract)],
        ['开票截止日', duration(d.invoEndDay, '结算完成后')],
        ['确认发票截止日', duration(d.invoConfmEndDay, '结算完成且卖方开票后')],
      ]),
    )
  }

  window.tradeDetail = function tradeDetail(r, ctx = {}) {
    const s = r.source || {},
      d = r.detail || {}
    const unit = s.mercUnit || '吨'
    const tons = (v) => withUnit(show(v), unit)
    const state = typeof ctx.status === 'function' ? ctx.status(r) : r.status
    const ended = /已结束|已摘牌|已关闭|已到期|已过期|已撤|历史/.test(state)
    const title =
      [r.coal || s.mercName, r.kind || r.brand || s.trdTargetName]
        .filter((v, i, a) => v && a.indexOf(v) === i)
        .join(' · ') ||
      r.mine ||
      '煤炭'
    const fees = Array.isArray(d.fees) ? d.fees.filter((x) => x?.label && filled(x.value)) : []
    const feeCard = card(
      '费率信息',
      fees.length
        ? grid(fees.map((it) => [it.label, String(it.value).replace(/^\d{4,}/, (n) => show(n))]))
        : r.official ? '<p class="dt-sub">本次未收录费率，请以官网详情为准。</p>' : '<p class="dt-sub">此示例未设置费率。</p>',
    )
    const amount = show(r.price, 2)
    const note =
      r.mode==='中长期' ? '定向邀约 · 已商定条款，仅供受邀方确认' : r.mode === '竞价'
        ? '起始价不代表成交价'
        : r.mode === '询价'
          ? (r.official ? '回应价格上限不代表成交价' : '询价演练限报一次')
          : { 0: '一口价', 1: '暂定价' }[s.pricType] || ''
    return `<div class="dt-page">
      <section class="dt-box dt-hero">
        <div class="dt-line">
          <div class="dt-pills"><span>${esc(r.dir)}${esc(r.mode==='竞价'?lotType(r):r.mode)}</span><span class="${ended ? 'dt-muted' : ''}">${esc(state)}</span></div>
          <button type="button" class="dt-fav" data-act="fav" data-id="${esc(r.id)}" aria-pressed="${!!ctx.fav}">${icon(star, ctx.fav ? 'currentColor' : 'none')}${ctx.fav ? '已关注' : '关注'}</button>
        </div>
        <div class="dt-intro">
          <div class="dt-thumb" aria-hidden="true"><span>示意图</span></div>
          <div><h2>${esc(title)}</h2><p>${esc(r.firm || '企业名称未披露')}</p></div>
        </div>
        <div class="dt-numbers">
          <div><span>${esc(r.priceLabel || '参考价')}（元/${esc(unit)}）</span><strong class="${amount ? 'dt-price' : 'dt-unknown'}">${amount || '未披露'}</strong></div>
          <div><span>${r.mode === '挂牌' ? '挂牌量' : '交易总量'}（${esc(unit)}）</span><strong>${show(r.tons) || '—'}</strong></div>
        </div>
        ${note ? `<p class="dt-note">${esc(note)}</p>` : ''}
        <div class="dt-time"><span>${r.mode==='中长期'?'邀约':esc(r.mode)}开始</span><time>${esc(r.start || '—')}</time>
          <span>${r.mode==='中长期'?'邀约':esc(r.mode)}结束</span><time>${esc(r.end || '—')}</time></div>
        ${Portal.rule(r.mode,true)}${window.Desk.detail(r)}
        ${r.published ? `<p class="dt-caution">我的发布 · 仅限本次演练，未提交至交易中心。</p>` : r.official ? `<p class="dt-caution">官网快照 · ${esc(r.asOf||market.snapshot)} 采集，非实时</p>
        <div class="dt-ctas">${sourceLink(r.url, r.url.includes(r.id) ? '查看官网详情' : '查看官网栏目', 'dt-origin')}
        <button type="button" class="dt-try" data-act="scene" data-id="practice">进入交易演练</button></div>
        <p class="dt-caution">演练使用独立示例煤源，不会向本场次下单。</p>` : `<div class="dt-ctas"><button class="dt-try" type="button" data-act="tryTrade" data-id="${esc(r.id)}">${r.mode==='挂牌'?'摘牌':esc(r.mode)}演练</button>
          ${sourceLink(r.url, '官网栏目', 'dt-origin')}</div>
        <p class="dt-caution">演练不会提交真实交易。</p>`}
      </section>
      ${r.published ? card('交收约定',grid([['商品名称',r.brand],['交货地点',r.address],['交货方式',r.trade]])) : ''}
      ${r.published && (r.dir==='采购'||r.mode==='中长期') ? '' : route(r, ctx)}
      <div class="dt-stack">${quality(r)}${trade(r, d, s, tons)}</div>
      <div class="dt-stack">${feeCard}${settlement(r, d, s)}</div>
      <p class="dt-foot">以上时间均为北京时间。缺失字段以「—」表示。<br>${r.official ? '采集后状态可能变化，请以交易中心官网为准。' : '本地虚构场次，不代表实际矿方报价。'}</p>
    </div>`
  }
})()
