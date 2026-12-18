// Publication and market responses belong to a single authenticated demo session.
// Approval is a deliberate role-play step, not a real moderator credential.
const requireThat = (ok, msg) => { if (!ok) throw new Error(msg) }
const stamp = ms => new Date(ms + 28800000).toISOString().slice(0,19).replace('T',' ')
const validPrice = x => Number.isFinite(x) && x >= 0.01 && x <= 99999 && Math.round(x*100)/100 === x
const unit = (x, low, high) => Number.isInteger(x) && x >= low && x <= high
const safeText = (raw, limit) => {
  const s = typeof raw === 'string' ? raw.trim() : ''
  requireThat(s.length >= 2 && s.length <= limit && /^[\p{Script=Han}A-Za-z0-9 ·（）()#、，。-]+$/u.test(s)
    && !/\d{9}|sk-[a-z0-9-]{8}/i.test(s.replace(/[ -]/g,'')), '请填写简短的示例信息，勿输入电话、证件或特殊符号')
  return s
}
function terms(b, rows, now) {
  const {dir, mode, coal, kind, tons, price, heat, sulfur, hours} = b
  requireThat(['销售','采购'].includes(dir) && ['挂牌','竞价','询价','中长期'].includes(mode),'请选择有效的交易方式')
  requireThat(['动力煤','化工煤','炼焦煤','褐煤','无烟煤'].includes(coal) &&
    ['原煤','混煤','块煤','精煤','末煤'].includes(kind), '请选择煤种和品种')
  requireThat(unit(tons,1,10000000) && unit(heat,1,9000), '数量和热值须为正整数且在范围内')
  requireThat(validPrice(price) && Number.isFinite(sulfur) && sulfur >= 0 && sulfur <= 10 &&
    Math.round(sulfur*100)/100 === sulfur, '请核对单价及硫分，最多填写两位小数')
  requireThat([1,4,24,48].includes(hours),'请选择有效的交易时长')
  const mine = dir === '销售' ? rows.find(x=>x.id.startsWith('DEMO-') && x.mid && x.mid===b.mid) : null
  requireThat(dir !== '销售' || mine,'请选择示例煤矿')
  const options={}
  if(mode==='竞价'){
    const whole=b.whole ?? '整体'
    requireThat(['整体','非整体'].includes(whole), '请选择竞价方式')
    const minimum=whole==='整体' ? tons : b.minimum
    requireThat(unit(minimum,1,tons) && (whole==='整体'||minimum<tons),'非整体竞价的最小回应量须低于总量')
    Object.assign(options,{whole,minimum})
  }
  if(mode==='中长期'){
    const {year,counterparty,parties,transport,quota}=b
    const thisYear=Number(stamp(now).slice(0,4))
    requireThat(unit(year,thisYear,thisYear+2), '请选择有效的合同年度')
    requireThat(['两方合同','三方合同'].includes(parties)&&['公路','铁路'].includes(transport),'请核对合同和运输方式')
    requireThat((dir==='销售'?['示例购煤方','示例电力公司']:['示例供煤方','示例煤炭集团']).includes(counterparty),'请选择有效的受邀企业')
    requireThat(b.onList===true && unit(quota,tons,10000000),'请确认公示名单，签订量不得超过公示量')
    requireThat(transport!=='铁路'||b.railOK===true,'请确认铁路发收货单位已在 95306 注册且名称一致')
    requireThat(parties!=='三方合同'||b.authorized===true,'请确认供货煤矿绑定或授权关系')
    Object.assign(options,{year,counterparty,parties,transport,quota,onList:true,
      ...(transport==='铁路'?{railOK:true}:{}),
      ...(parties==='三方合同'?{authorized:true,agent:'示例贸易公司'}:{})})
  }
  return {...options,dir,mode,coal,kind,tons,price,heat,sulfur,hours,mid:mine?.mid || '',
    mine:mine?.mine || '产地不限',brand:safeText(b.brand,28),address:safeText(b.address,38)}
}
function listedRow(p, now) {
  const fixed = p.mode === '挂牌'
  const long=p.mode==='中长期', partial=p.mode==='竞价'&&p.whole==='非整体'
  const end = stamp(now + p.hours * 3600000)
  return {
    ...(long?{counterparty:p.counterparty,parties:p.parties,year:p.year,quota:p.quota,agent:p.agent}:{}),
    id:p.id, batch:p.id, published:true, official:false, firm:p.company, mode:p.mode,
    dir:p.dir, mine:p.mine, mid:p.mid, brand:p.brand, address:p.address, kind:p.kind, coal:p.coal,
    tons:p.tons, price:p.price, q:String(p.heat), s:String(p.sulfur), a:'',w:'',v:'',
    trade:long?'按年度合同分批交付':p.dir==='销售' ? '场地自提' : '指定地点交货', pay:'按合同约定', ship:p.transport==='铁路'?'铁路运输':'汽车运输',
    start:stamp(now),end,status:fixed?'挂牌中':'交易中',priceLabel:({挂牌:'模拟挂牌价',竞价:'起始价',询价:'参考价',中长期:'协议单价'})[p.mode],
    extra:{'数据性质':'交易商发布 · 仅本次演练'}, url:'',
    source:{mercUnit:'吨',isWholeOrder:partial?'0':'1', minTrdVol:p.minimum||p.tons, isPermTalk:'0',
      cancPrsnLimit:long?'1':'2', ...(fixed?{pricType:'0',listgEffDate:end}:{})},
    detail:{isWholeBar:partial?'0':'1',respdVolMin:p.minimum||p.tons,respdVolMax:p.tons,quoteTims:p.mode==='询价'?'1':'0',fees:[]},
  }
}
export function publish(state, b, rows, now, uid) {
  const items = state.publications ??= []
  const p = items.find(x=>x.id === b.id)
  if (b.action === 'publishSubmit' && !b.id) {
    requireThat(items.length < 20,'本次演练最多提交 20 笔发布申请')
    const data = terms(b,rows,now)
    items.unshift({...data,id:'PUB-'+uid(),company:state.company,status:'待审核',submitted:now})
    return
  }
  requireThat(p && p.company === state.company, '请核对发布申请及企业身份')
  if (b.action === 'publishSubmit') {
    requireThat(p.status==='已退回','只有退回的申请可以修改后重提')
    const data=terms(b,rows,now)
    items[items.indexOf(p)]={...data,id:p.id,company:p.company,status:'待审核',submitted:now}
    return
  }
  if (b.action === 'publishReview') {
    requireThat(p.status==='待审核','仅待审核的申请可进行审核')
    if (b.pass === true) {
      requireThat(b.checked===true,'请先核对申请信息')
      if(p.mode==='中长期') requireThat(b.termsChecked===true,'请核对公示量和长协邀约条件')
      p.status='待上架'
    } else {
      requireThat(b.pass===false && ['请补充交货地点','请核对煤质指标','请核对单价和数量'].includes(b.reason),'请选择退回原因')
      p.status='已退回'
      p.reason=b.reason
    }
    p.reviewed=now
    return
  }
  if (b.action === 'publishList') {
    requireThat(p.status==='待上架','审核通过后才能上架，已上架的申请不可重复发布')
    const row=listedRow(p,now)
    p.listed=now
    p.status='已上架'
    state.extra.unshift(row)
    return
  }
  const r=state.extra.find(x=>x.id===p.id && x.published)
  requireThat(p.status==='已上架' && r && stamp(now)>=r.start && stamp(now)<r.end,'该场次未开放或已结束')
  const partial=r.mode==='竞价' && r.detail.isWholeBar==='0'
  requireThat(b.confirm===true && validPrice(b.price),'请确认数量和价格')
  requireThat(partial ? unit(b.tons,r.detail.respdVolMin,r.tons) : b.tons===r.tons,'请按场次允许的数量报价')
  const sale=r.dir==='销售'
  if (r.mode==='竞价') {
    const last=r.lastBid
    const delta=(b.price-(last ?? r.price))*(sale?1:-1)
    requireThat(last==null?delta>=0:delta>0, sale?'报价不能低于起始价，继续出价须提高':'报价不能高于起始价，继续出价须降低')
    r.lastBid=b.price
    p.lastTons=r.lastTons=b.tons
    p.bids=(p.bids || 0)+1
    p.lastBid=b.price
    p.lastAt=now
    return
  }
  if (r.mode==='询价'){
    requireThat(!p.bids && r.lastBid==null,'本场询价已报价，不可修改或重复提交')
    p.bids=1
    p.lastAt=now
    p.lastBid=r.lastBid=b.price
    p.lastTons=r.lastTons=b.tons
    return
  }
  const long=r.mode==='中长期'
  if (long) requireThat(r.status==='交易中' && b.counterparty===p.counterparty && b.price===p.price,'请以受邀企业身份确认原协议条款')
  else requireThat(r.mode==='挂牌' && b.price===r.price && r.status==='挂牌中','请按挂牌原价摘牌')
  const no='MM-'+stamp(now).slice(0,10).replaceAll('-','')+'-'+uid()
  state.orders.unshift({
    id:r.id,no,at:now,mode:r.mode,owner:p.company,status:'待签署',
    ...(long?{year:p.year,parties:p.parties,agent:p.agent,quota:p.quota}:{}),
    seller:sale?p.company:(p.counterparty||'示例供煤方'),buyer:sale?(p.counterparty||'示例购煤方'):p.company,
    price:r.price,quantity:r.tons,total:Math.round(r.price*100)*r.tons/100,
    mine:r.mine,coal:r.coal,kind:r.kind,q:r.q,s:r.s,a:'待约定',w:'待约定',
    place:r.address,pay:r.pay,trade:r.trade,ship:r.ship,
  })
  r.status=long?'已确认邀约':'已摘牌'
  r.contract=no
  p.status=r.status
  p.contract=no
}
