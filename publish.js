'use strict'
window.Publishing = (() => {
  const items = () => Desk.state.publications || []
  const find = id => items().find(p => p.id===id)
  const priceName = p => p.mode==='挂牌' ? '挂牌价' : '起始价'
  const tag = p => p.dir+p.mode
  const note = s => `<p class="pubNote">${s}</p>`
  const option = (choices,current) => choices.map(x=>`<option ${x===current?'selected':''}>${esc(x)}</option>`).join('')
  const pill = p => {
    const st = p.status==='已上架' && status(rowBy(p.id))==='已到期'?'已到期':p.status
    return `<span class="pubStatus" data-status="${st}">${st}</span>`
  }
  const step = (a,b) => `<div class="pubLine">${a}${b}</div>`
  function entry(small=false) {
    const n = items().filter(p=>['待上架','待审核','已退回'].includes(p.status)).length
    return `<div class="pubEntry ${small?'pubSmall':''}">${goBtn(icon('doc',18)+'<b>发布供需</b>'+(small?'':'<small>货源 / 采购需求</small>'),'publish')}${goBtn('我的发布'+(n?' · '+n+' 待办':'')+icon('right',14),'postings')}</div>`
  }
  function select(name,title,choices,current) {
    return `<label>${title}<select name="${name}">${option(choices,current)}</select></label>`
  }
  function numeric(key,title,val,low,high,dec=false) {
    return `<label><span data-heading="${key}">${title}</span><input type="number" required name="${key}" inputmode="${dec?'decimal':'numeric'}" step="${dec?'0.01':'1'}" min="${low}" max="${high}" value="${esc(val??'')}" placeholder="请输入"></label>`
  }
  function segment(key,title,labels,val) {
    return `<div class="pubChoice"><b>${title}</b>${labels.map(([v,l])=>`<label><input type="radio" name="${key}" value="${v}" ${val===v?'checked':''}><span>${l}</span></label>`).join('')}</div>`
  }
  function form(p) {
    const mines = new Map(market.practice.rows.filter(r=>r.mid).map(r=>[r.mid,r.mine]))
    return `<form id="pubForm" class="fields">
    <section class="pubCard">
      ${step('<strong>'+esc(Desk.state.company)+'</strong>',goBtn('我的发布 ›','postings','linkbtn'))}
      ${note('仅在本次交易演练中展示，请使用示例信息。')}
      ${segment('dir','发布内容',[['销售','销售货源'],['采购','采购需求']],p.dir || '销售')}
      ${segment('mode','交易方式',[['挂牌','挂牌'],['竞价','竞价']],p.mode || '挂牌')}
      <p class="pubHint" id="pubHint"></p>
    </section>
    <section class="pubCard">
      ${step('<strong>商品与交付</strong>',button('填入示例','pubFill','','linkbtn'))}
      <label>商品名称<input name="brand" maxlength="28" minlength="2" required placeholder="例如，电厂补库动力煤" value="${esc(p.brand)}"></label>
      <div class="pubGrid">${select('coal','煤种',['动力煤','化工煤','炼焦煤','褐煤','无烟煤'],p.coal)}
      ${select('kind','品种',['原煤','混煤','块煤','精煤','末煤'],p.kind)}
      ${numeric('heat','热值（大卡）',p.heat,1,9000)}${numeric('sulfur','硫分（%）',p.sulfur,0,10,true)}
      ${numeric('tons','数量（吨）',p.tons,1,10000000)}${numeric('price','单价（元/吨）',p.price,0.01,99999,true)}</div>
      <label id="pubMine">供货煤矿<select name="mid">${[...mines].map(([k,v])=>`<option value="${esc(k)}" ${k===p.mid?'selected':''}>${esc(v)}</option>`).join('')}</select></label>
      <label><span id="pubLocation">交货地点</span><input name="address" required maxlength="38" minlength="2" placeholder="请填写示例交货地" value="${esc(p.address)}"></label>
      <label>上架后有效时长<select name="hours">${[1,4,24,48].map(x=>`<option value="${x}" ${x===(p.hours||24)?'selected':''}>${x} 小时</option>`).join('')}</select></label>
      ${note('仅支持整单交易。提交后先审核，通过后手动上架。')}
      <button class="redbtn block" type="submit">${p.id?'重新提交审核':'提交审核'}</button>
    </section></form>`
  }
  function refreshForm() {
    const f=by('pubForm').elements, sale=f.dir.value==='销售', fixed=f.mode.value==='挂牌'
    by('pubMine').hidden=!sale
    by('pubLocation').textContent=sale?'提货地点':'收货地点'
    by('pubForm').querySelector('[data-heading=price]').textContent=(fixed?'挂牌价':'起始价')+'（元/吨）'
    by('pubForm').querySelector('[data-heading=heat]').textContent=(sale?'热值':'最低热值')+'（大卡）'
    by('pubForm').querySelector('[data-heading=sulfur]').textContent=(sale?'硫分':'最高硫分')+'（%）'
    by('pubHint').textContent=fixed?'按固定价格整单摘牌，不接受场内询价。':sale?'买方从起始价向上竞价，按整单报价。':'供方从起始价向下竞价，按整单报价。'
  }
  function fill() {
    const f=by('pubForm').elements, sale=f.dir.value==='销售'
    const sample=market.practice.rows.find(x=>x.id==='DEMO-004')
    for(const [key,v] of Object.entries({
      brand:sale?'动力煤现货':'电厂补库动力煤',coal:'动力煤',kind:'原煤',heat:4200,sulfur:0.8,
      tons:500,price:sale?392:400,hours:24,mid:sample.mid,address:sale?sample.address:'巴图塔站（模拟）',
    })) f[key].value=v
    refreshForm()
  }
  function submit(e) {
    e.preventDefault()
    const form=e.currentTarget, data=Object.fromEntries(new FormData(form))
    for(const k of ['tons','price','heat','sulfur','hours'])data[k]=Number(data[k])
    if(arg)data.id=arg
    Desk.change('publishSubmit',data,()=>{
      go('publication/'+(data.id || items()[0].id))
      pop('已提交，审核前不会出现在市场')
    })
  }
  const infoLine = p => `${esc(p.coal)} · Q${p.heat} · ${num(p.tons)} 吨 · ${num(p.price,2)} 元/吨`
  function list() {
    return `<section class="pubCard">${step('<strong>发布记录 · '+items().length+'</strong>',goBtn('发布供需','publish','redbtn'))}${note('仅本次演练可见，待审核和待上架的申请不会进入市场。')}</section>`+
      (items().map(p=>goBtn(`${step('<b>'+tag(p)+' · '+esc(p.brand)+'</b>',pill(p))}<p>${infoLine(p)}</p>${step('<small>'+bj(p.submitted)+'</small>','<span>查看进度 ›</span>')}`,'publication/'+p.id,'pubCard pubItem')).join('') || empty('还没有发布记录',goBtn('提交第一笔供需','publish','softbtn')))
  }
  function show(p) {
    const shown=!!p.listed, reject=p.status==='已退回'
    const phase=shown?3:p.status==='待上架'?2:1
    const next = {
      待审核:'提交成功。请模拟平台审核，确认商品、数量与交付信息。',
      已退回:'退回原因：'+esc(p.reason)+'。修改后可重新提交。',
      待上架:'审核已通过。确认上架后，交易时段开始计时。',
      已上架:'已进入'+p.dir+'市场，点击下方按钮查看场次。',
      已摘牌:'对方已整单摘牌，模拟合同已生成。'
    }
    let action
    if(p.contract) action=goBtn('查看模拟合同','contract/'+p.contract,'redbtn block')
    else if(shown)action=button('在'+p.dir+'市场查看','pubMarket',p.id,'redbtn block')+goBtn('直接查看交易详情','detail/'+p.id,'assistlink')
    else if(reject)action=goBtn('修改后重新提交','publish/'+p.id,'redbtn block')
    else if(phase===1)action=button('模拟平台审核','pubReview',p.id,'redbtn block')
    else action=button('确认上架','pubList',p.id,'redbtn block')
    return `<section class="pubCard pubProgress">${step('<strong>'+tag(p)+'申请</strong>',pill(p))}
      <ol>${['提交申请',reject?'审核退回':'平台审核','上架展示'].map((x,i)=>`<li class="${i<phase?'done':''}"><span>${i<phase?icon('check',14):i+1}</span>${x}</li>`).join('')}</ol>
      ${note(next[p.status])}</section>
      <section class="pubCard">${step('<strong>'+esc(p.brand)+'</strong>','<small>'+p.id+'</small>')}
      ${Desk.pair('交易商',esc(p.company))}${Desk.pair('标的',p.coal+' · '+p.kind+' · Q'+p.heat)}
      ${Desk.pair(p.dir==='销售'?'硫分':'最高硫分',p.sulfur+'%')}
      ${Desk.pair('数量',num(p.tons)+' 吨')}${Desk.pair(priceName(p),num(p.price,2)+' 元/吨')}
      ${p.dir==='销售'?Desk.pair('供货煤矿',esc(p.mine)):''}${Desk.pair('交货地点',esc(p.address))}
      ${Desk.pair('有效时长','上架后 '+p.hours+' 小时')}${Desk.pair('提交时间',bj(p.submitted))}
      ${p.reviewed?Desk.pair(reject?'退回时间':'审核通过',bj(p.reviewed)):''}
      ${shown?Desk.pair('上架时间',bj(p.listed)):''}
      ${p.bids?Desk.pair('演练出价',p.bids+' 次 · 最新 '+num(p.lastBid,2)+' 元/吨'):''}
      ${action}</section>${step(goBtn('查看我的发布','postings','assistlink'),goBtn('再发一笔','publish','assistlink'))}`
  }


  function review(id) {
    const p=find(id)
    modal('模拟平台审核',`<form id="pubReview" class="fields">
      ${Desk.pair('交易方式',tag(p))}${Desk.pair('商品',esc(p.brand))}${Desk.pair('煤质',p.coal+' · Q'+p.heat+' · 硫分 '+p.sulfur+'%')}
      ${Desk.pair('数量与价格',num(p.tons)+' 吨 · '+num(p.price,2)+' 元/吨')}
      ${Desk.pair('交货地点',esc(p.address))}${Desk.pair('交易时长',p.hours+' 小时')}
      <label class="agree"><input type="checkbox" required name="checked">已核对交易商、商品、报价及交货条件</label>
      <button type="submit" class="redbtn block">审核通过</button>
      ${button('退回修改','pubReject',p.id,'softbtn block')}
    </form>`)
    by('pubReview').onsubmit=e=>{
      e.preventDefault()
      Desk.change('publishReview',{id,pass:true,checked:e.target.elements.checked.checked},()=>render())
    }
  }
  function reject(id) {
    modal('退回修改',`<form id="pubReject" class="fields">${select('reason','退回原因',['请补充交货地点','请核对煤质指标','请核对单价和数量'])}
     <button class="redbtn block" type="submit">确认退回</button></form>`)
    by('pubReject').onsubmit=e=>{
      e.preventDefault()
      Desk.change('publishReview',{id,pass:false,reason:e.target.elements.reason.value},()=>render())
    }
  }
  function marketView(id) {
    const p=find(id)
    setScene(true)
    direction=p.dir
    tradeMode=p.mode==='竞价'?'竞价（整体）':'挂牌'
    order='推荐'
    shown=16
    keyword=p.id
    filter={}
    go('trade')
  }
  function draw(c) {
    if (!['publish','publication','postings'].includes(page)) return false
    const p=find(arg)
    let body
    if(!Desk.state.company)body=`<section class="pubCard"><strong>认证后发布供需</strong>${note('选择一家示例企业，即可提交销售货源或采购需求。仅在本次演练中有效。')}${goBtn('去认证','proof/'+(page==='publish'?'publish':'postings'),'redbtn block')}</section>`
    else if(page==='postings')body=list()
    else if(page==='publish' && (!arg||p?.status==='已退回'))body=form(p||{})
    else if(p)body=show(p)
    else body=list()
    c.innerHTML=`<div class="publishWrap">${body}</div>`
    if(by('pubForm')) {
      refreshForm()
      by('pubForm').onchange=refreshForm
      by('pubForm').onsubmit=submit
    }
    return true
  }
  function detail(r) {
    const sale=r.dir==='销售', fixed=r.mode==='挂牌'
    let action=''
    if(r.contract)action=goBtn('查看模拟合同','contract/'+r.contract,'redbtn block')
    else if(['挂牌中','交易中'].includes(status(r))) action=button('模拟'+(sale?'买方':'供方')+(fixed?'摘牌':'出价'),'pubRespond',r.id,'redbtn block')
    return (r.lastBid?Desk.pair('最新模拟报价',num(r.lastBid,2)+' 元/吨'):'')+action+
      goBtn('查看发布进度','publication/'+r.id,'assistlink')
  }
  function respond(id) {
    const r=rowBy(id)
    if(!r?.published)return
    if (!Desk.state.company) return go('proof/postings')
    const sale=r.dir==='销售',fixed=r.mode==='挂牌'
    const asking=fixed?r.price:(r.lastBid==null?r.price: +(r.lastBid+(sale?0.01:-0.01)).toFixed(2))
    modal('模拟'+(sale?'买方':'供方')+(fixed?'摘牌':'出价'),`<form id="pubRespond" class="fields">
     ${Desk.pair('发布企业',esc(r.firm))}${Desk.pair('模拟对方',sale?'示例购煤方':'示例供煤方')}
     ${Desk.pair('整单数量',num(r.tons)+' 吨')}
     ${fixed?Desk.pair('挂牌单价',num(r.price,2)+' 元/吨'):numeric('price','本次报价（元/吨）',asking,0.01,99999,true)}
     ${note(fixed?'按挂牌原价整单摘牌，生成模拟合同。':'按起始价'+(sale?'向上':'向下')+'竞价。仅记录本次模拟报价，不判定最终成交。')}
     <label class="agree"><input name="confirmed" type="checkbox" required>已切换为模拟对手方，并核对交易条件</label>
     <button type="submit" class="redbtn block">${fixed?'确认摘牌并生成合同':'提交模拟报价'}</button></form>`)
    by('pubRespond').onsubmit=e=>{
      e.preventDefault()
      const f=e.target.elements
      Desk.change('publishRespond',{id,tons:r.tons,price:fixed?r.price:+f.price.value,confirm:f.confirmed.checked},()=>{
        if(fixed)go('contract/'+find(id).contract)
        else {render();pop('模拟报价已保存')}
      })
    }
  }
  const actions={pubFill:fill,pubReview:review,pubReject:reject,pubMarket:marketView,pubRespond:respond,
    pubList:id=>Desk.change('publishList',{id},()=>{render();pop('已在演练市场上架')})}
  return {entry,actions,draw,detail,respond}
})()
