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
function terms(b, rows) {
  const {dir, mode, coal, kind, tons, price, heat, sulfur, hours} = b
  requireThat(['销售','采购'].includes(dir) && ['挂牌','竞价'].includes(mode),'仅支持销售或采购的挂牌、竞价')
  requireThat(['动力煤','化工煤','炼焦煤','褐煤','无烟煤'].includes(coal) &&
    ['原煤','混煤','块煤','精煤','末煤'].includes(kind), '请选择煤种和品种')
  requireThat(unit(tons,1,10000000) && unit(heat,1,9000), '数量和热值须为正整数且在范围内')
  requireThat(validPrice(price) && Number.isFinite(sulfur) && sulfur >= 0 && sulfur <= 10 &&
    Math.round(sulfur*100)/100 === sulfur, '请核对单价及硫分，最多填写两位小数')
  requireThat([1,4,24,48].includes(hours),'请选择有效的交易时长')
  const mine = dir === '销售' ? rows.find(x=>x.id.startsWith('DEMO-') && x.mid && x.mid===b.mid) : null
  requireThat(dir !== '销售' || mine,'请选择示例煤矿')
  return {dir,mode,coal,kind,tons,price,heat,sulfur,hours,mid:mine?.mid || '',
    mine:mine?.mine || '产地不限',brand:safeText(b.brand,28),address:safeText(b.address,38)}
}
function listedRow(p, now) {
  const fixed = p.mode === '挂牌'
  const end = stamp(now + p.hours * 3600000)
  return {
    id:p.id, batch:p.id, published:true, official:false, firm:p.company, mode:p.mode,
    dir:p.dir, mine:p.mine, mid:p.mid, brand:p.brand, address:p.address, kind:p.kind, coal:p.coal,
    tons:p.tons, price:p.price, q:String(p.heat), s:String(p.sulfur), a:'',w:'',v:'',
    trade:p.dir==='销售' ? '场地自提' : '指定地点交货', pay:'按合同约定', ship:'汽车运输',
    start:stamp(now),end,status:fixed?'挂牌中':'交易中',priceLabel:fixed?'模拟挂牌价':'起始价',
    extra:{'数据性质':'交易商发布 · 仅本次演练'}, url:'',
    source:{mercUnit:'吨',isWholeOrder:'1', minTrdVol:p.tons, isPermTalk:'0',
      cancPrsnLimit:'2', ...(fixed?{pricType:'0',listgEffDate:end}:{})},
    detail:{isWholeBar:'1',respdVolMin:p.tons,respdVolMax:p.tons,quoteTims:'0',fees:[]},
  }
}
export function publish(state, b, rows, now, uid) {
  const items = state.publications ??= []
  const p = items.find(x=>x.id === b.id)
  if (b.action === 'publishSubmit' && !b.id) {
    requireThat(items.length < 20,'本次演练最多提交 20 笔发布申请')
    const data = terms(b,rows)
    items.unshift({...data,id:'PUB-'+uid(),company:state.company,status:'待审核',submitted:now})
    return
  }
  requireThat(p && p.company === state.company, '请核对发布申请及企业身份')
  if (b.action === 'publishSubmit') {
    requireThat(p.status==='已退回','只有退回的申请可以修改后重提')
    Object.assign(p,terms(b,rows),{status:'待审核',submitted:now,reviewed:null,reason:''})
    return
  }
  if (b.action === 'publishReview') {
    requireThat(p.status==='待审核','仅待审核的申请可进行审核')
    if (b.pass === true) {
      requireThat(b.checked===true,'请先核对申请信息')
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
  requireThat(b.confirm===true && b.tons===r.tons && validPrice(b.price),'请确认整单数量和价格')
  const sale=r.dir==='销售'
  if (r.mode==='竞价') {
    const last=r.lastBid
    const delta=(b.price-(last ?? r.price))*(sale?1:-1)
    requireThat(last==null?delta>=0:delta>0, sale?'报价不能低于起始价，继续出价须提高':'报价不能高于起始价，继续出价须降低')
    r.lastBid=b.price
    p.bids=(p.bids || 0)+1
    p.lastBid=b.price
    p.lastAt=now
    return
  }
  requireThat(b.price===r.price && r.status==='挂牌中','请按挂牌原价摘牌')
  const no='MM-'+stamp(now).slice(0,10).replaceAll('-','')+'-'+uid()
  state.orders.unshift({
    id:r.id,no,at:now,mode:'挂牌',owner:p.company,status:'待签署',
    seller:sale?p.company:'示例供煤方',buyer:sale?'示例购煤方':p.company,
    price:r.price,quantity:r.tons,total:Math.round(r.price*100)*r.tons/100,
    mine:r.mine,coal:r.coal,kind:r.kind,q:r.q,s:r.s,a:'待约定',w:'待约定',
    place:r.address,pay:r.pay,trade:r.trade,ship:r.ship,
  })
  r.status='已摘牌'
  r.contract=no
  p.status='已摘牌'
  p.contract=no
}
