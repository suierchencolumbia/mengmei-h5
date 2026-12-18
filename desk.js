'use strict'
window.Desk = (() => {
  let state,
    pendingOrder = null,
    busy = false,
    manual = false,
    seller = false
  const money = (p) => '¥' + num(p, 2)
  const thread = (id) => state.threads.find((t) => t.id === id)
  const eligible = (r) => r && r.dir === '销售' && r.mode === '挂牌' && status(r) === '挂牌中'
  const unread = () => state.notices.filter((n) => !n.read).length
  const badge = () => (unread() ? '<i class="unread">' + unread() + '</i>' : '')
  const verified = () => !!state.company
  const sections = (...xs) => xs.join('')
  const block = (t, body, action = '') =>
    `<section class="paper module">${heading(t, action)}${body}</section>`
  const pair = (label, value) => `<div class="pair"><span>${label}</span><b>${esc(value)}</b></div>`
  const companyBlock = () =>
    `<div class="identity"><i>${icon('shield', 27)}</i><div><h3>${esc(state.company || (state.role === 'trader' ? '企业交易员' : '普通用户'))}</h3><p>${verified() ? '示例经办人 · 已模拟认证' : '可看行情、模拟磋商，下单前需认证'}</p></div>${goBtn(verified() ? '查看认证' : '去认证', 'proof', 'mini')}</div>`
  async function api(path, body) {
    const r = await fetch('/api/' + path, {
      cache: 'no-store',
      ...(body
        ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
        : {}),
    })
    if (r.status === 401) {
      location.reload()
      throw Error('请重新登录')
    }
    const data = await r.json()
    if (!r.ok) throw Error(data.error || '暂时无法完成操作')
    return data
  }
  function load(next) {
    if (state && state.version > next.version) return
    state = next
    refreshRows()
  }
  function refreshRows() {
    const currentRows = practicing ? [...state.extra, ...market.practice.rows] : market.rows
    rows.splice(0, rows.length, ...currentRows)
  }
  async function sync() {
    if (document.hidden || busy || !state) return
    try {
      const next = await api('desk')
      if (next.version > state.version) {
        const more = next.notices.filter((n) => !n.read).length > unread()
        load(next)
        if (
          !by('sheet').open &&
          !document.querySelector('dialog[open]') &&
          !document.activeElement.matches('input,textarea,select')
        ) {
          if (
            ['watch', 'message', 'services', 'contracts', 'contract', 'postings', 'publication', 'me', 'proof', 'chat'].includes(
              page,
            )
          )
            render(false)
          else bar()
        }
        if (more) pop('发现符合条件的挂牌，打开消息查看')
      }
    } catch {}
  }
  async function init() {
    load(await api('desk'))
    setInterval(sync, 30000)
    document.addEventListener('visibilitychange', sync)
  }
  function clearLocal() {
    try {
      for (const k of Object.keys(localStorage))
        if (k.startsWith('nm2:') || k.startsWith('nmg.h5.map.')) localStorage.removeItem(k)
    } catch {
      pop('请在浏览器设置中清除本机存储')
    }
  }
  async function change(action, params = {}, after = () => render(false)) {
    if (busy) return
    busy = true
    try {
      const data = await api('desk', { ...params, action, version: state.version })
      load(data)
      after()
    } catch (e) {
      pop(e.message)
    } finally {
      busy = false
    }
  }
  function promo() {
    return `<div class="ai-entry">${goBtn(`<i>${icon('spark', 23)}</i><div><b>采购助手 <small class="ai-mark">AI</small></b><p>比到厂价，找更近的煤源</p></div>${icon('right', 16)}`, 'assistant')}${goBtn(icon('bell', 17) + '盯价提醒', 'watch')}</div>`
  }
  function detail(r) {
    if (r.published) return Publishing.detail(r)
    if (!eligible(r)) return ''
    if (r.official) return goBtn(icon('spark', 17) + ' 计算到厂价', 'assistant/' + r.id, 'redbtn block')
    const t = thread(r.id)
    if (t?.order) return goBtn('查看模拟合同', 'contract/' + t.order, 'redbtn block')
    return button('按挂牌价摘牌','checkout',r.id,'redbtn block')+goBtn(icon('spark',17)+' 计算到厂价','assistant/'+r.id,'assistlink')
  }
  const links = (items) =>
    `<section class="paper menulist">${items.map((x) => submenu(...x)).join('')}</section>`
  const pocket = (path, k, name, label) =>
    goBtn(`<i>${icon(k, 22)}</i><b>${name}</b><small>${label}</small>`, path)
  function services() {
    const pending = state.orders.filter((o) => o.status !== '已归档')
    const first = state.threads.find((t) => !t.order)
    return `<section class="brief"> <div class="spread"><b>交易工作台</b>${goBtn((verified() ? '已认证' : '企业认证') + icon('right', 14), 'proof')}</div>
   <div class="metrics">${[
     ['message', '磋商中', state.threads.filter((x) => !x.order).length],
     ['contracts/sign', '待签署', pending.filter((x) => !x.seal).length],
     ['contracts/delivery', '交收中', pending.filter((x) => x.seal).length],
     ['contracts/done', '已归档', state.orders.length - pending.length],
   ]
     .map(([k, t, n]) => goBtn(`<b>${n}</b>${t}`, k))
     .join('')}</div></section>
   ${Publishing.entry()}
   ${pending.length ? block('下一步', orderCard(pending[0])) : first ? block('继续磋商', threadCard(first)) : promo()}
   <section class="paper menulist">${button(icon('services',22)+'<b>进入交易演练</b><span>示例挂牌与签约</span>'+icon('right',17),'scene','practice','subitem')}</section>
   ${block('采购与履约', `<div class="workflow">${pocket('map', 'map', '地图找煤', '矿点与线路')}${pocket('assistant', 'spark', '到厂比价', '煤价加运费')}${pocket('message', 'message', '邀约磋商', '沟通与还价')}${pocket('contracts', 'doc', '订单合同', '签署与验收')}</div>`)}
   ${links([
     ['doc', '合同范本', 'template', '煤炭现货买卖'],
     ['history', '中长期交易', 'long'],
     ['truck', '运力交易', 'transport'],
     ['chart', '煤化工交易', 'chem'],
     ['bell', '盯价提醒', 'watch', state.watches.length + ' 条'],
   ])}
   ${officialGroup([
     ['平台法规', 'rules'],
     ['风险提示', 'risk'],
     ['常见问题', 'faq'],
   ])}${foot()}`
  }
  function me() {
    return (
      companyBlock() +
      links([
        ['doc', '我的发布', 'postings', (state.publications?.length || 0) + ' 笔'],
        ['doc', '订单与合同', 'contracts', state.orders.length + ' 笔'],
        ['message', '消息与磋商', 'message'],
        ['bell', '我的盯价', 'watch'],
        ['heart', '我的关注', 'favorites', fav.length + ' 条'],
        ['history', '最近浏览', 'recent', recent.length + ' 条'],
        ['doc', '交易演练记录', 'records', records.length + ' 笔'],
      ]) +
      `<section class="paper menulist">${button(icon('pin', 22) + '<b>运输地</b><span>' + esc(CoalMap.dest()?.n || '未设置') + '</span>' + icon('right', 17), 'dest', '', 'subitem')}${submenu('shield', '隐私与授权', 'privacy')}${submenu('info', '数据与使用说明', 'about')}${out(icon('services', 22) + '<b>煤婆 · 企业报价与审核</b><span>GitHub</span>' + icon('right', 17), 'https://github.com/suierchencolumbia/meipo-h5', 'subitem')}</section>${fortuneLink()}<section class="paper menulist">${button('退出登录', 'logout', '', 'endVisit')}</section>${foot()}`
    )
  }
  const agree = (text) =>
    `<label class="agree"><input type="checkbox" required id="ack"><span>${text}</span></label>`
  const warn = (text) => `<p class="hint">${text}</p>`
  const cta = (txt, key, id = '') => button(txt, key, id, 'redbtn block')
  function proof() {
    if (verified())
      return (
        companyBlock() +
        block(
          '经办授权',
          pair('授权范围', '模拟发布、下单、签约与交收') +
            pair('有效期', '本次演示会话内') +
            warn('演示认证不具备实名效力。撤回后仍可查阅已有模拟订单。') +
            button('撤回认证', 'revoke', '', 'softbtn block'),
        )
      )
    return `<section class="paper module"><div class="flagline">${icon('shield')} 交易员身份核验 · 模拟</div><h2>绑定示例企业</h2>${warn('普通用户可直接查价。确认订单、签署和交收需企业授权。请勿提交真实证照、印章或银行资料。')}
   <form class="fields" id="verifyForm"><label>购煤企业<select name="company">${['蒙原热力（示例）', '北辰能源（示例）'].map((name) => `<option ${state.orders.length && state.orders[0].buyer !== name ? 'disabled' : ''}>${name}</option>`).join('')}</select></label>
   ${pair('主体信息', '示例营业执照 · 已匹配')}${pair('经办人', '采购员 01 · 模拟授权')}${pair('授权范围', '发布、下单、签署与验收')}
   ${agree('我同意使用示例企业与经办信息完成本次模拟认证，知悉不发生真实交易。')}
   <button class="redbtn block">确认认证${pendingOrder ? '，返回订单' : ''}</button></form>${goBtn('查看隐私与授权', 'privacy', 'assistlink')}</section>`
  }
  function privacy() {
    return sections(
      block(
        '授权管理',
        pair('企业经办授权', verified() ? '已模拟认证' : '未授权') +
          goBtn(verified() ? '查看或撤回认证' : '查看认证范围', 'proof', 'softbtn block') +
          pair('在线解析 / 地址算路', '每次单独确认') +
          pair('麦克风', '点击后由浏览器申请') +
          warn(
            '语音识别可能由浏览器服务商联网处理。可在浏览器网站设置中撤销麦克风权限。本应用不保存录音。',
          ),
      ),
      block(
        '你的数据保存在何处',
        `<div class="reading"><b>登录与会话</b><p>体验码用于访问校验。服务端按会话暂存示例企业、供需发布、站内磋商、合同与提醒，最多 7 天，退出时删除。请勿输入真实证件、联系方式、印章或商业秘密。</p>
    <b>本机与外部服务</b><p>本浏览器保留关注、浏览、演练和地图偏好。在线解析只发送你确认的需求文字给 DeepSeek。使用活动额度时会经 OpenDev 转发。请勿填入个人或企业敏感信息。在线算路只发送你确认的地址给高德，地图自定义查路经确认发送坐标给 OSRM。外部导航会携带起终点。可用预置地点、手填参数和本地识别。</p>
    <b>演示协议</b><p>独立原型，模拟供方、合同和签署仅用于展示。未接入真实订单、支付、征信、签章或微信推送。退出时也会清除本机演示记录。</p></div>` +
          button('清除全部演示记录', 'askClear', '', 'softbtn block'),
      ),
    )
  }
  function threadCard(t) {
    const r = rowBy(t.id),
      last = t.messages.at(-1)
    return goBtn(
      `<div class="spread"><b>${esc(r?.firm)} · ${esc(r?.coal)}</b><small>${t.order ? '已落单' : t.pending ? '待回复' : '磋商中'}</small></div><p>${esc(last?.text)}</p><small>${esc(r?.mine)}　${bj(t.at)}</small>`,
      'chat/' + t.id,
      'threadcard',
    )
  }
  function messages() {
    const r = market.practice.rows.find(r => r.id === 'DEMO-004' && eligible(r))
    return (
      block(
        '邀约磋商',
        state.threads.map(threadCard).join('') ||
          (r
            ? `<div class="spread"><b>${esc(r.mine)}</b><small>模拟供方</small></div>${warn(r.coal + ' · Q' + r.q + ' · ' + money(r.price) + '/吨，可发消息或商议价格。')}${goBtn('发起邀约演练', 'chat/' + r.id, 'softbtn')}`
            : warn('暂无进行中的销售挂牌')),
        moreLink('找煤源', 'trade'),
      ) +
      block(
        '盯价消息',
        state.notices
          .map((n) =>
            goBtn(
              `<b>${n.read ? '' : '<em>新</em>'}${esc(n.title)}</b><p>${esc(n.summary)} · ${bj(n.at)}</p>`,
              'detail/' + n.id,
              'threadcard',
            ),
          )
          .join('') || warn('订阅后，匹配的销售挂牌会出现在这里。'),
        moreLink('管理提醒', 'watch'),
      ) +
      block(
        '关注场次',
        fav
          .map(rowBy)
          .filter(Boolean)
          .map((r) =>
            goBtn(
              `<b>${esc(r.mine)}</b><span>${esc(status(r))}</span>${icon('right', 15)}`,
              'detail/' + r.id,
              'subitem',
            ),
          )
          .join('') || warn('点击场次详情右上角的「关注」即可添加。'),
      ) +
      block(
        '平台公告',
        headsup(newsList('平台公告').slice(0, 4)),
        button('更多', 'newsTab', '平台公告', 'sectionlink'),
      )
    )
  }
  const actor = () => (seller ? '供方' : '我')
  function chat() {
    const r = rowBy(arg),
      t = thread(arg)
    if (!r) return empty('场次未找到')
    if(!r.official && (r.mode!=='挂牌'||r.source?.isPermTalk!=='1'))return empty('此煤源不支持邀约演练')
    if (r.official) return empty('官网快照仅供查询',button('进入交易演练','scene','practice','redbtn'))
    const mode = t?.order
      ? '已生成订单'
      : !eligible(r)
        ? '场次已结束'
        : t?.pending
          ? '等待供方确认'
          : t?.revision
            ? '供方已报价'
            : '邀约参考价'
    return (
      block(
        esc(r.firm),
        `<div class="spread"><b>${esc(r.mine)} · Q${r.q}</b>${goBtn('详情' + icon('right', 14), 'detail/' + arg, 'mini')}</div>
    <div class="terms"><div><small>${mode} · 元/吨</small><strong>${num(t?.price ?? r.price, 2)}</strong></div><div><small>${t?.revision ? '商议数量' : '意向数量'} · 吨</small><strong>${num(t?.revision ? t.quantity : Assistant.quantity(r))}</strong></div></div>
    ${warn('独立邀约演练。以示例煤源为参考，双方协商后签约，原挂牌价不变。')}${seller ? '' : Assistant.delivered(arg, t?.price ?? r.price)}
    <div class="switchline">${[
      ['auto', '自动回复'],
      ['buyer', '扮演买方'],
      ['seller', '扮演供方'],
    ]
      .map(([key, txt]) =>
        button(txt, 'actor', key, key === (!manual ? 'auto' : seller ? 'seller' : 'buyer') ? 'sel' : ''),
      )
      .join('')}</div>`,
        `<small>同机模拟</small>`,
      ) +
      `<div class="bubbles" id="bubbles">${[{ from: '供方', text: '您好，' + r.kind + '可供 ' + num(r.tons) + ' 吨。可以询问煤质、提货或提交议价。' }, ...(t?.messages || [])].map((m) => `<div class="bubble ${m.from === actor() ? 'mine' : ''}"><small>${m.from === '我' ? '买方' : '供方'}${m.at ? ' · ' + bj(m.at).slice(11) : ''}</small><p>${esc(m.text)}</p></div>`).join('')}</div>
    <section class="paper module composer">${
      t?.order
        ? goBtn('查看合同', 'contract/' + t.order, 'redbtn block')
        : !eligible(r)
          ? warn('该挂牌已结束。')
          : `<form id="talk"><input name="text" maxlength="240" placeholder="${seller ? '供方' : '买方'}发言，请勿填写私人信息" required autocomplete="off"><button class="mini">发送</button></form>
    <div class="dual">${button(seller ? '供方报价' : '发起议价', 'offer', arg, 'softbtn')}${seller ? button('切换买方', 'actor', 'buyer', 'redbtn') : t?.pending ? button('切换供方回复', 'actor', 'seller', 'redbtn') : t?.revision?button('确认下单', 'checkout', arg, 'redbtn'):button('切换供方', 'actor', 'seller', 'redbtn')}</div>`
    }</section>`
    )
  }

  function quoteForm(id, order = false, draft = null) {
    const r = rowBy(id),
      t = thread(id)
    if (r?.published) return Publishing.respond(r.id)
    if (r?.official || !eligible(r)) return pop('该场次当前不可下单')
    if (t?.order) return go('contract/' + t.order)
    const invitation=draft?.invitation??(page==='chat')
    if(!order&&!invitation)return pop('请先进入邀约演练')
    if(order&&invitation&&!t?.revision)return pop('请先发起议价，确认双方条件')
    if (order && invitation && t?.pending) return pop('等待供方回复')
    const unit = invitation?(draft?.price ?? t?.price ?? r.price):r.price
    const qty = draft?.quantity ?? (invitation && t?.revision ? t.quantity : Assistant.quantity(r))
    const min = r.source.isWholeOrder === '1' ? r.tons : r.source.minTrdVol
    const revision = invitation?(draft?.revision ?? t?.revision ?? 0):0
    modal(
      order ? (invitation?'确认邀约订单':'确认模拟摘牌') : seller ? '供方报价' : '发起议价',
      `<form class="fields" id="quoteForm"><h3>${esc(r.mine)} · ${esc(r.coal)}</h3>
     ${warn('挂牌价 ' + money(r.price) + '/吨 · 最低 ' + num(min) + ' 吨 · ' + r.trade)}
     <div class="dual"><label>${order ? '确认单价' : '商议单价'}（元/吨）<input type="number" step="0.01" inputmode="decimal" name="price" required min="0.01" max="${r.price}" value="${unit}" ${order ? 'readonly' : ''}></label>
     <label>数量（吨）<input type="number" step="1" inputmode="numeric" name="quantity" required min="${min}" max="${r.tons}" value="${qty}" ${min === r.tons || (order && revision) ? 'readonly' : ''}></label></div>
     <div id="amount" class="sum"></div>
     ${order ? Assistant.delivered(id, unit) + pair('买方', state.company || '提交前需认证') + pair('供方', r.firm) + pair('交货地', r.address) + warn('按坑口价生成合同，买方承担另计的运费。没有资金划转。') + agree('已核对煤质、价格和数量，确认模拟下单。') : warn('仅在演示会话中协商。使用自动回复时，系统按示例供方的价格规则返回报价。')}
     <button class="redbtn block">${order ? (verified() ? '提交并生成合同' : '认证后继续下单') : seller ? '确认供方报价' : '发送议价单'}</button></form>`,
    )
    const form = by('quoteForm')
    form.oninput = () =>
      (by('amount').textContent =
        '预计货款　' + money(+form.elements.price.value * +form.elements.quantity.value))
    form.oninput()
    form.onsubmit = (e) => {
      e.preventDefault()
      const draft = {
        id, invitation,
        price: +form.elements.price.value,
        quantity: +form.elements.quantity.value,
        revision,
      }
      if (order && !verified()) {
        pendingOrder = draft
        go('proof')
        return
      }
      change(order ? 'order' : 'offer', { ...draft, asSeller: seller, manual, confirm: order }, () => {
        if (!order) {
          render(false)
          return
        }
        const o = state.orders.find((o) => o.id === id)
        go('contract/' + o.no)
        modal(
          '模拟订单已提交',
          `<div class="success"><i>${icon('check', 27)}</i><h3>已生成煤炭买卖合同</h3>${warn(o.no)}${pair('合同货款', money(o.total))}${pair('商定数量', num(o.quantity) + ' 吨')}${button('核对合同并签署', 'close', '', 'redbtn block')}</div>`,
        )
      })
    }
  }
  const steps = [
    ['sign', '买方签署', '确认模拟签署'],
    ['seal', '供方会签', '模拟供方会签'],
    ['deliver', '安排交货', '模拟供方发货'],
    ['accept', '到货验收', '确认验收并归档'],
  ]
  const pathFor = o => o?.agent?[steps[0],steps[1],['agentSeal','贸易方签署','模拟贸易方会签'],steps[2],steps[3]]:steps
  const ready = o => o.seal && (!o.agent || o.agentSeal)
  const orderCard = (o) =>
    goBtn(
      `<div class="spread"><b>${o.year?o.year+' 年中长期 · ':''}${esc(o.mine)}</b><em>${o.status}</em></div><p>${o.coal} · ${num(o.quantity)} 吨　货款 ${money(o.total)}</p><small>${o.no}　${bj(o.at)}</small>`,
      'contract/' + o.no,
      'threadcard',
    )
  function contracts() {
    const stages = [
      ['', '全部', () => true],
      ['sign', '待签署', (o) => !ready(o)],
      ['delivery', '交收中', (o) => ready(o) && !o.accept],
      ['done', '已归档', (o) => o.accept],
    ]
    const [key, , matches] = stages.find((s) => s[0] === arg) || stages[0]
    return (
      `<div class="switchline">${stages.map(([k, t]) => goBtn(t, k ? 'contracts/' + k : 'contracts', k === key ? 'sel' : '')).join('')}</div>` +
      block(
        '我的订单与合同',
        state.orders.filter(matches).map(orderCard).join('') ||
          (key ? warn('当前没有这个阶段的合同。') : '') ||
          `${warn('按挂牌价摘牌或协商邀约条件，核对后生成模拟合同。')}${goBtn('选购煤源', 'trade', 'softbtn')}`,
        moreLink('查看范本', 'template'),
      ) +
      links([
        ['message', '磋商记录', 'message'],
        ['history', '演练记录', 'records'],
      ])
    )
  }
  function terms(o) {
    if(o?.mode==='中长期')return [
      ['一、合同主体及期限',o.year+' 年度'+o.parties+'。买方 '+o.buyer+'，供方 '+o.seller+(o.agent?'，贸易方 '+o.agent:'')+'。'],
      ['二、标的与质量',o.coal+'（'+o.kind+'），热值 '+o.q+' kcal/kg，硫分 '+o.s+'%。其他质量指标按协议确认。'],
      ['三、年度数量与价款','公示量 '+num(o.quota)+' 吨，模拟签订量 '+num(o.quantity)+' 吨，协议单价 '+num(o.price,2)+' 元/吨。'],
      ['四、运输与交付',o.ship+'，交货地为'+o.place+'。按年度协议分批交付，发运、验收和结算以双方约定为准。'],
      ['五、签约与履约','按公示名单和公示量办理，核对价格政策和授权关系。签订后按平台要求完成电子签章、签署履约承诺书并上传经济合同。'],
      ['演示声明','本页为模拟邀约记录，不是官方合同范本。签署与交收均为演示，不产生真实合同、付款或运输委托。']
    ]
    return [
      [
        '一、买卖双方',
        '买方 ' +
          (o?.buyer || '________') +
          '　供方 ' +
          (o?.seller || '________') +
          '。双方确认以下模拟交易条件。',
      ],
      [
        '二、标的与质量',
        o
          ? o.mine +
            '的' +
            o.coal +
            '（' +
            o.kind +
            '），参考热值 ' +
            o.q +
            ' kcal/kg，硫分 ' +
            o.s +
            (o.owner ? '%。灰分与水分由双方另行约定。' : '%，灰分 ' + o.a + '%，水分 ' + o.w + '%。')
          : '煤源 ____，品种 ____，参考热值 ____ kcal/kg，硫分 ____%，灰分 ____%，水分 ____%。',
      ],
      [
        '三、数量与价款',
        o
          ? num(o.quantity) +
            ' 吨 × ' +
            num(o.price, 2) +
            ' 元/吨，货款合计人民币 ' +
            num(o.total, 2) +
            ' 元。运输和中转费用由买方另付，不计入货款。'
          : '数量 ____ 吨，单价 ____ 元/吨，货款合计 ____ 元。运输和中转费用由买方另付。',
      ],
      [
        '四、交付与结算',
        (o ? o.place + '，' + o.trade + '，' + o.ship : '交货地 ____，交付及运输方式 ____') +
          '。采用' +
          (o?.pay || '____') +
          '，双方签署后 5 个交易日内付款，20 个交易日内交货。按双方确认的磅单结算，结算后 5 个交易日内开票。',
      ],
      [
        '五、计量与验收',
        '装车时双方共同取样、封存并留存磅单。收货后 3 个交易日内核验数量和煤质，存在异议时共同委托检测并协商价差。',
      ],
      [
        '六、异常处理',
        '如遇延迟交货、数量短缺或质量偏差，通知对方并记录补交、退换或调价方案。未尽事宜由双方另行书面确认。',
      ],
      ['演示声明', '本示例不产生真实订单、电子签章或付款。仅供演示，不能用于正式签约。'],
    ]
  }
  function contract() {
    const o = page === 'template' ? null : state.orders.find((x) => x.no === arg)
    if (page !== 'template' && !o)
      return empty('未找到本次会话的合同', goBtn('返回合同列表', 'contracts', 'softbtn'))
    const next = o && pathFor(o).find(([k]) => !o[k])
    const label = o ? o.status : '空白范本'
    return `${o ? block('履约进度', `<div class="journey${o.agent?' three':''}">${pathFor(o).map(([key, title]) => `<span class="${o[key] ? 'done' : next?.[0] === key ? 'now' : ''}"><i>${o[key] ? icon('check', 14) : ''}</i>${title}</span>`).join('')}</div>${next ? cta(verified() ? next[2] : '认证后继续', 'step', o.no) : warn('本次模拟交收已完成。')}`, `<em>${label}</em>`) : ''}
   <article class="paper document"><div class="spread"><small>${o?.no || '蒙煤 · 现货交易'}</small><em>仅供演示</em></div><h2>${o?.year?'煤炭中长期合同':'煤炭买卖合同'}</h2>
   <p class="caption">${o ? bj(o.at) + '　'+esc(o.mode)+' · ' + esc(o.id) : '现货合同范本 · 双方'}</p>
   ${o ? pair('货款合计', money(o.total)) + pair('含运费', o.year?'按协议约定':'否 · 买方自理') : ''}
   ${terms(o)
     .map(([a, b]) => `<h4>${a}</h4><p>${esc(b)}</p>`)
     .join('')}
   <div class="seals${o?.agent?' three':''}">${pathFor(o)
     .slice(0, o?.agent?3:2)
     .map(
       ([k, title]) =>
         `<div>${title}<br><strong>${o?.[k] ? '已模拟签署' : '________'}</strong><small>${o?.[k] ? bj(o[k]) : ''}</small></div>`,
     )
     .join('')}</div>
   ${o?.deliver ? pair('模拟发货', bj(o.deliver)) : ''}${o?.accept ? pair('模拟验收', bj(o.accept)) : ''}</article>
   <div class="dual docbuttons">${button('下载' + (o ? '合同' : '范本'), 'downloadDoc', o?.no || '', 'softbtn')}${o ? goBtn('订单与合同', 'contracts', 'redbtn') : goBtn('选择挂牌生成', 'trade', 'redbtn')}</div>`
  }
  function step(id) {
    if (!verified()) return go('proof/' + id)
    const o = state.orders.find((x) => x.no === id)
    const [key, title, cta] = pathFor(o).find(([k]) => !o[k])
    const scope = key==='agentSeal'?o.agent:['seal', 'deliver'].includes(key) ? o.seller : o.buyer
    modal(
      title,
      `<form id="stageForm" class="fields">${pair('本次身份', scope)}${pair('合同编号', id)}${pair('交收数量', num(o.quantity) + ' 吨')}${pair('煤款合计', money(o.total))}
   ${agree({ agentSeal: '切换至模拟贸易方，核对供货授权后会签。', sign: '已阅读本合同，以示例企业经办人身份模拟签署。', seal: '切换至模拟供方，确认合同内容并会签。', deliver: '切换至模拟供方，确认已装车并留存磅单。', accept: '已核对模拟磅单、数量与煤质，确认验收。' }[key])}
   <button class="redbtn block">${cta}</button></form>`,
    )
    by('stageForm').onsubmit = (e) => {
      e.preventDefault()
      change(key, { id, confirm: true }, () => {
        render()
        pop('已完成' + title)
      })
    }
  }
  function download(id) {
    const o = state.orders.find((x) => x.no === id)
    const doc =
      '<!doctype html><meta charset="utf-8"><title>煤炭买卖合同 · 仅供演示</title><style>body{max-width:720px;margin:30px auto;padding:18px;line-height:1.8}h2,.caption{text-align:center}em{color:#b42b20}span{margin-right:20px}.seals{display:flex;justify-content:space-between;margin:30px 0}small{display:block}</style>' +
      document.querySelector('.document').outerHTML
    const a = document.createElement('a')
    a.download = (o?.no || '煤炭买卖合同范本') + '-仅供演示.html'
    a.href = URL.createObjectURL(new Blob([doc], { type: 'text/html;charset=utf-8' }))
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 30000)
  }
  function enter() {
    if (!['proof', 'privacy'].includes(page)) pendingOrder = null
    if (page !== 'chat') {
      manual = false
      seller = false
    }
  }
  function draw(c) {
    const views = {
      services,
      me,
      privacy,
      proof,
      message: messages,
      chat,
      contracts,
      contract,
      template: contract,
    }
    if (!Object.hasOwn(views, page)) return false
    c.innerHTML = `<div class="narrow desk">${views[page]()}</div>`
    if (page === 'message' && unread()) change('read', {}, () => bar())
    if (by('verifyForm'))
      by('verifyForm').onsubmit = (e) => {
        e.preventDefault()
        change('verify', { company: e.target.elements.company.value, consent: true }, () => {
          const draft = pendingOrder
          pendingOrder = null
          if (draft) {
            go((draft.invitation?'chat/':'detail/') + draft.id)
            quoteForm(draft.id, true, draft)
          } else if (/^new-[01]-[0-3]$/.test(arg)) go('publish/'+arg)
          else if (arg === 'publish' || arg === 'postings') go(arg)
          else if (arg) go('contract/' + arg)
          else go('services')
          if (!draft) pop('示例企业认证成功')
        })
      }
    if (by('talk')) {
      const box = by('bubbles')
      box.scrollTop = box.scrollHeight
      by('talk').onsubmit = (e) => {
        e.preventDefault()
        change('chat', { invitation:true,id: arg, text: e.target.elements.text.value, manual, asSeller: seller })
      }
    }
    return true
  }
  const actions = {
    checkout: (id) => quoteForm(id, true),
    offer: (id) => quoteForm(id),
    actor: (key) => {
      seller = key === 'seller'
      manual = key !== 'auto'
      render(false)
    },
    step,
    downloadDoc: download,
    revoke: () =>
      change('revoke', {}, () => {
        render()
        pop('已撤回经办授权')
      }),
    askClear: () =>
      modal(
        '清除演示记录',
        warn(
          '将清除当前会话的供需发布、订单、合同、磋商、订阅和认证，以及本机的关注、演练和地图记录。此操作无法撤销。',
        ) + cta('确认清除', 'clearDesk'),
      ),
    clearDesk: () =>
      change('clear', {}, () => {
        clearLocal()
        location.replace('/')
        location.reload()
      }),
  }
  return {
    actions,
    enter,
    init,
    api,
    change,
    render: draw,
    badge,
    detail,
    clearLocal,
    refreshRows,
    promo,
    eligible,
    block,
    pair,
    warn,
    cta,
    get state() {
      return state
    },
  }
})()
