function practice(r) {
  if(r?.published) return Publishing.respond(r.id)
  if(!r || r.official) return pop('官网场次仅供查询')
  const prior=()=>records.filter(t=>t.id===r.id).length
  const limit=r.mode==='询价'?1:r.mode==='竞价'?Number(r.detail?.quoteTims||0):0
  if(r.mode==='竞价'&&limit>0&&prior()>=limit)return pop('已达本场报价次数上限')
  const locked = r.mode === '挂牌',
    whole = locked ? r.source.isWholeOrder === '1' : r.detail.isWholeBar === '1'
  const floor = whole ? r.tons : +(r.source?.minTrdVol || r.detail?.respdVolMin || 1)
  if (r.mode === '询价' && prior()) {
    modal(
      '已演练过此场询价',
      `<p>询价仅允许一次报价。本机已保存这场询价的演练记录。</p>${goBtn('查看记录', 'records', 'redbtn')}`,
    )
    return
  }
  modal(
    r.mode + '演练',
    `<form id="practiceForm" class="formbox"><h3>${esc(r.mine || r.firm)} · ${esc(r.kind)}</h3><p class="soft">${liveGroup(r) === '已结束' || liveGroup(r) === '已关闭' ? '历史场次复盘。' : ''}${locked ? '按挂牌价模拟摘牌。' : r.mode === '竞价' ? (limit?'本场限报 '+limit+' 次。':'本场可多次模拟报价。') : '本场限报一次，保存后不能修改或撤回。'}${whole ? '按整单数量计算。' : ''}</p>
 <label>${locked ? '挂牌单价' : '模拟报价'}（元/吨）<input name="price" required type="number" min="0.01" step="0.01" value="${r.price ?? ''}" ${locked && r.price ? 'readonly' : ''}></label><label>数量（吨）<input name="tons" type="number" min="${floor}" max="${r.tons}" step="any" value="${r.tons}" ${whole ? 'readonly' : ''} required></label>
 <div id="previewSum"></div><p class="soft">不含运费和交易费用。仅保存在本机，不报名、不下单、不划款。</p><button class="redbtn block">保存模拟记录</button></form>`,
  )
  const form = by('practiceForm')
  form.oninput = () => {
    by('previewSum').textContent =
      '货款试算　¥ ' + num(form.elements.price.value * form.elements.tons.value, 2)
  }
  form.oninput()
  form.onsubmit = (e) => {
    e.preventDefault()
    if(r.mode==='询价')records=read('records',records)
    if(limit>0 && prior()>=limit)return pop('已达本场报价次数上限')
    let bid = locked? r.price : +form.elements.price.value,
      quantity = +form.elements.tons.value
    if(!(bid>0) || quantity<floor || quantity>r.tons || (whole&&quantity!==r.tons))return pop('请核对价格和数量')
    if (
      r.price &&
      !locked &&
      ((r.dir === '销售' && bid < r.price) || (r.dir === '采购' && bid > r.price))
    ) {
      pop('请按交易方向核对报价与限价')
      return
    }
    records.unshift({ id: r.id, bid, quantity, name: r.mine || r.firm, mode: r.mode, at: bj() })
    save('records', records)
    modal(
      '演练已保存',
      `<p>已保存至「我的 · 交易演练记录」，未提交至交易中心。</p>${goBtn('查看演练记录', 'records', 'redbtn block')}`,
    )
  }
}
function cost() {
  const entries = rows.filter(
    (r) => r.mode === '挂牌' && r.dir === '销售' && CoalMap.point(r) && r.price != null,
  )
  const unique = [
    ...new Map(
      entries
        .slice()
        .sort((a, b) => Number(active(b)) - Number(active(a)))
        .map((r) => [r.mid, null]),
    ).keys(),
  ].map((k) => entries.find((x) => x.mid === k && active(x)) || entries.find((x) => x.mid === k))
  return `<section class="paper menulist">${submenu("truck","运力交易","transport","按场次运费测算")}</section><section class="paper prose formbox"><h2>矿点至收货地</h2>
 <label>选取一笔参考挂牌<select id="costRow">${unique.map((r) => `<option value="${r.id}">${esc(r.mine)} · ${r.price} 元/吨 · ${status(r)}</option>`).join('')}</select></label>
 ${button(icon('pin') + '<b id="costDest"></b>' + icon('right'), 'dest', '', 'subitem')}
 <div class="rail ratestrip">${[5, 6, 7].map((i) => button(indexTabs[i] + ' ' + feed.indices[i].points.at(-1).value, 'presetCost', i)).join('')}</div>
 <small>${feed.indices[5].points.at(-1).date} 公路运价参考，可手动修改。</small>
 <div class="formgrid"><label>运价（元/吨公里）<input id="costRate" type="number" step="0.001" min="0" inputmode="decimal" placeholder="选择或输入运价"></label><label>运距（公里）<input id="costKm" type="number" min="0" inputmode="decimal" placeholder="设运输地或手填"></label>
 <label>货物单价（元/吨）<input id="costPrice" type="number" min="0" inputmode="decimal"></label><label>其他费用（元/吨）<input id="extraFee" type="number" min="0" inputmode="decimal" value="0"></label></div>
 <div id="result"></div>${button("仅带入运价，比较企业方案","plFromCost","","linkbtn")}<p class="soft">到货价 = 货物单价 + 运距 × 运价 + 其他费用。运距默认按普通公路规划，可手动填入货车实际里程。交收地和税费请单独核实。</p></section>`
}
let costKey = ''
function bindCost() {
  costKey = ''
  by('costRow').onchange = updateCost
  for (let id of ['costRate', 'costPrice', 'costKm', 'extraFee']) by(id).oninput = calculate
  updateCost()
}
function updateCost() {
  const row = rowBy(by('costRow').value)
  if (costKey !== row.id) {
    by('costPrice').value = row.price
    costKey = row.id
  }
  by('costDest').textContent = CoalMap.dest() ? '运至 ' + CoalMap.dest().n : '添加运输目的地'
  by('costKm').value = CoalMap.km(row)?.toFixed(1) ?? ''
  calculate()
}
serviceActs.presetCost = (id, b) => {
  by('costRate').value = feed.indices[+id].points.at(-1).value
  for (let el of b.parentElement.children) el.classList.toggle('sel', el === b)
  calculate()
}
function calculate() {
  const a = ['costRate', 'costKm', 'costPrice', 'extraFee'].map((x) => by(x).value)
  if (a.some((x) => !x || !isFinite(+x) || Number(x) < 0)) {
    by('result').textContent = '填写运距、货价和运价后查看试算。'
    return
  }
  const [rate, km, price, extra] = a.map(Number)
  by('result').innerHTML =
    `运费 ${num(Planner.freight(rate,km), 2)} 元/吨<div>参考到货价 <strong>${num(Planner.freight(rate,km) + price + extra, 2)}</strong> 元/吨</div>`
}
async function luck() {
  const node = by('fortune')
  try {
    if (!window.Solar)
      await new Promise((ok, fail) => {
        let js = document.createElement('script')
        js.src = 'lunar.js'
        js.onload = ok
        js.onerror = fail
        document.head.append(js)
      })
    const day = bj().slice(0, 10),
      lunar = Solar.fromYmd(...day.split('-').map(Number)).getLunar(),
      yi = lunar.getDayYi(),
      ji = lunar.getDayJi()
    const names =
      '乾 坤 屯 蒙 需 讼 师 比 小畜 履 泰 否 同人 大有 谦 豫 随 蛊 临 观 噬嗑 贲 剥 复 无妄 大畜 颐 大过 坎 离 咸 恒 遁 大壮 晋 明夷 家人 睽 蹇 解 损 益 夬 姤 萃 升 困 井 革 鼎 震 艮 渐 归妹 丰 旅 巽 兑 涣 节 中孚 小过 既济 未济'.split(
        ' ',
      )
    const i = Math.floor(Date.parse(day) / 86400000) % 64
    const say = ji.includes('交易')
      ? '黄历 · 忌交易'
      : yi.includes('交易')
        ? '黄历 · 宜交易'
        : ji.includes('诸事不宜') || yi.includes('诸事不宜')
          ? '黄历 · 诸事不宜'
          : '黄历未单列交易宜忌'
    const words = [
      '天行健，君子以自强不息。',
      '地势坤，君子以厚德载物。',
      '初始多变，先理清头绪。',
      '有所不明，不妨多问。',
      '云聚未雨，耐心等候。',
      '各有立场，先听对方说完。',
      '众人同行，贵在步调一致。',
      '相知相助，比邻而安。',
      '风行天上，小积成多。',
      '脚下有度，步步从容。',
      '天地相交，彼此通达。',
      '往来不畅，不妨静一静。',
      '相遇于野，求同存异。',
      '心有余裕，乐于分享。',
      '山藏地中，谦和自持。',
      '雷出地奋，与人同乐。',
      '顺时而动，也守住本心。',
      '整理旧事，让新风进来。',
      '临水观岸，留心细处。',
      '多看一眼，风景自有不同。',
      '解开症结，心下便明朗。',
      '文质相映，朴素也动人。',
      '落叶归根，安养内在。',
      '一阳来复，新意初生。',
      '心存坦荡，顺其自然。',
      '山里藏天，日有所积。',
      '慎言语，节饮食。',
      '栋梁负重，也需支撑。',
      '水流不息，循序过险。',
      '两明相继，照见远近。',
      '山泽相感，真心有应。',
      '风雷相与，常在坚持。',
      '退一步，留些从容。',
      '力量充沛，也要知止。',
      '日出地上，光明渐长。',
      '光藏于内，静待天明。',
      '灯火可亲，言行有信。',
      '各有不同，仍可相伴。',
      '山前有水，换个方向看看。',
      '雷雨过后，心结渐开。',
      '去繁就简，留住本真。',
      '风雷相助，彼此成全。',
      '泽水盈满，心事说开。',
      '风起天际，偶遇新意。',
      '众人相聚，各有所长。',
      '木生地中，一寸一寸向上。',
      '水少泽浅，先安顿身心。',
      '汲水有时，饮水思源。',
      '旧叶辞枝，新芽自来。',
      '慢火调和，滋味渐成。',
      '雷声惊醒，也能安神。',
      '山外有山，知止而定。',
      '鸿雁远行，一程一程飞。',
      '看清彼此的节奏。',
      '日中光盛，珍惜此刻。',
      '山中有火，旅途有光。',
      '随风入隙，柔和而坚定。',
      '朋友讲习，相谈甚欢。',
      '风吹水面，郁结渐散。',
      '有节有度，留有余地。',
      '心中有信，言语自真。',
      '飞鸟低翔，留心小事。',
      '一事初成，记得善后。',
      '渡水未尽，故事待续。',
    ]
    node.innerHTML = `<section class="fortuneCard"><small>${day.split('-').join(' / ')}　农历${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}</small><div class="hex">${String.fromCodePoint(0x4dc0 + i)}</div><h1>${names[i]}卦</h1><p>${words[i]}</p><div class="judgment">${say}</div>
 ${[yi, ji].map((a, k) => `<div class="almanac"><b>${k ? '忌' : '宜'}</b><span>${esc(a.join('　'))}</span></div>`).join('')}</section>
 <div class="note-center">按北京时间轮换六十四卦，宜忌另取自 ${out('6tail 黄历', 'https://github.com/6tail/lunar-javascript')}。<br>仅供娱乐，和行情排序、价格及交易操作无关。</div>`
  } catch {
    node.innerHTML = empty('日签加载失败', button('重试', 'go', 'luck', 'redbtn'))
  }
}
