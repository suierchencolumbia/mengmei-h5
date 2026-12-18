'use strict'
window.Publishing = (() => {
  const items = () => Desk.state.publications || []
  const find = id => items().find(p => p.id===id)
  const priceName = p => ({挂牌:'挂牌价',竞价:'起始价',询价:'参考价',中长期:'协议单价'})[p.mode]
  const buyers=['示例购煤方','示例电力公司'], sellers=['示例供煤方','示例煤炭集团']
  const presets=/^new-[01]-[0-3]$/
  const pref = id=>presets.test(id)?{dir:id[4]==='1'?'采购':'销售',mode:marketModes[+id[6]]}:null
  const checks = (name,txt,ok=false)=>`<label class="agree"><input type="checkbox" required name="${name}" ${ok?'checked':''}>${txt}</label>`
  const terms = p => p.mode==='中长期' ?
    Desk.pair('定向受邀方',p.counterparty)+Desk.pair('合同年度与类型',p.year+' 年 · '+p.parties)+
    (p.agent?Desk.pair('贸易方',p.agent):'')+Desk.pair('公示量',num(p.quota)+' 吨')+
    Desk.pair('运输方式',p.transport+(p.transport==='铁路'?' · 已核对 95306':''))
    : p.mode==='竞价'?Desk.pair('竞价方式',p.whole==='非整体'?'非整体 · 最少 '+num(p.minimum)+' 吨':'整体竞价')
    : p.mode==='询价'?Desk.pair('回应规则','每个参与方只能报价一次'):''
  const tag = p => p.dir+p.mode
  const note = s => `<p class="pubNote">${s}</p>`
  const option = (choices,current) => choices.map(x=>`<option ${x===current?'selected':''}>${esc(x)}</option>`).join('')
  const pill = p => {
    const st = p.status==='已上架' && status(rowBy(p.id))==='已到期'?'已到期':p.status
    return `<span class="pubStatus" data-status="${st}">${st}</span>`
  }
  const step = (a,b) => `<div class="pubLine">${a}${b}</div>`
  function entry(small=false,mode=tradeMode) {
    const target=small?'publish/new-'+Number(direction==='采购')+'-'+marketModes.indexOf(mode):'publish'
    const text=small?(mode==='中长期'?'发布中长期邀约':'发布'+direction+mode):'发布供需'
    const n = items().filter(p=>['待上架','待审核','已退回'].includes(p.status)).length
    return `<div class="pubEntry ${small?'pubSmall':''}">${goBtn(icon('doc',18)+'<b>'+text+'</b>'+(small?'':'<small>货源 / 采购需求</small>'),target)}${goBtn('我的发布'+(n?' · '+n+' 待办':'')+icon('right',14),'postings')}</div>`
  }
  function select(name,title,choices,current) {
    return `<label>${title}<select name="${name}">${option(choices,current)}</select></label>`
  }
  function numeric(key,title,val,low,high,dec=false) {
    return `<label><span data-heading="${key}">${title}</span><input type="number" required name="${key}" inputmode="${dec?'decimal':'numeric'}" step="${dec?'0.01':'1'}" min="${low}" max="${high}" value="${esc(val??'')}" placeholder="请输入"></label>`
  }
  function segment(key,title,labels,val) {
    return `<div class="pubChoice choice-${key}"><b>${title}</b>${labels.map(([v,l])=>`<label><input type="radio" name="${key}" value="${v}" ${val===v?'checked':''}><span>${l}</span></label>`).join('')}</div>`
  }
  function form(p) {
    const baseYear=Number(bj().slice(0,4))
    const mines = new Map(market.practice.rows.filter(r=>r.mid).map(r=>[r.mid,r.mine]))
    return `<form id="pubForm" class="fields">
    <section class="pubCard">
      ${step('<strong>'+esc(Desk.state.company)+'</strong>',goBtn('我的发布 ›','postings','linkbtn'))}
      ${note('仅在本次交易演练中展示，请使用示例信息。')}
      ${segment('dir','发布内容',[['销售','销售货源'],['采购','采购需求']],p.dir || '销售')}
      ${segment('mode','交易方式',marketModes.map(m=>[m,m]),p.mode || '挂牌')}
      <fieldset id="bidOptions">
       ${segment('whole','竞价方式',[['整体','整体'],['非整体','非整体']],p.whole||'整体')}
       <fieldset id="minOptions">${numeric('minimum','最小回应量（吨）',p.minimum,1,9999999)}</fieldset>
      </fieldset>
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
      <fieldset id="termOptions">
        <h3>中长期定向邀约</h3>
        ${select('counterparty','受邀企业',p.dir==='采购'?sellers:buyers,p.counterparty)}
        <div class="pubGrid">${select('year','合同年度',[baseYear,baseYear+1,baseYear+2],p.year)}
        ${select('parties','合同类型',['两方合同','三方合同'],p.parties)}</div>
        ${select('transport','运输方式',['公路','铁路'],p.transport)}
        ${numeric('quota','公示量（吨）',p.quota,1,10000000)}
        ${checks('onList','已核对模拟公示名单和公示量',p.onList)}
        <fieldset id="railCheck">${checks('railOK','发收货单位已在 95306 注册且名称一致（模拟）',p.railOK)}</fieldset>
        <fieldset id="partyCheck">${checks('authorized','示例贸易公司参与签订，已核对供货煤矿绑定或授权关系（模拟）',p.authorized)}</fieldset>
      </fieldset>
      <label>上架后有效时长<select name="hours">${[1,4,24,48].map(x=>`<option value="${x}" ${x===(p.hours||24)?'selected':''}>${x} 小时</option>`).join('')}</select></label>
      ${note('提交后由模拟平台审核，通过后手动确认上架。')}
      <button class="redbtn block" type="submit">${p.id?'重新提交审核':'提交审核'}</button>
    </section></form>`
  }
  function refreshForm() {
    const f=by('pubForm').elements, sale=f.dir.value==='销售',mode=f.mode.value,partial=mode==='竞价'&&f.whole.value==='非整体'
    const show=(k,on)=>{by(k).hidden=by(k).disabled=!on}
    show('bidOptions',mode==='竞价')
    show('minOptions',partial)
    show('termOptions',mode==='中长期')
    show('railCheck',mode==='中长期'&&f.transport.value==='铁路')
    show('partyCheck',mode==='中长期'&&f.parties.value==='三方合同')
    const opts=sale?buyers:sellers
    if(!opts.includes(f.counterparty.value))f.counterparty.innerHTML=option(opts,opts[0])
    const isTerm=mode==='中长期'
    f.tons.setCustomValidity('')
    if(partial && +f.minimum.value>=+f.tons.value && +f.tons.value>0) f.tons.setCustomValidity('总量须高于最小回应量')
    if(isTerm && +f.quota.value>0 && +f.tons.value>+f.quota.value) f.tons.setCustomValidity('签订量不能超过公示量')
    by('pubMine').hidden=!sale
    by('pubLocation').textContent=sale?'提货地点':'收货地点'
    by('pubForm').querySelector('[data-heading=price]').textContent=priceName({mode})+'（元/吨）'
    by('pubForm').querySelector('[data-heading=heat]').textContent=(sale?'热值':'最低热值')+'（大卡）'
    by('pubForm').querySelector('[data-heading=sulfur]').textContent=(sale?'硫分':'最高硫分')+'（%）'
    by('pubHint').textContent={
      挂牌:'按固定价格整单摘牌，不接受场内询价。',
      竞价:(sale?'买方从起始价向上竞价。':'供方从起始价向下竞价。')+(partial?'可按允许的数量出价。':'须按整单报价。'),
      询价:'每个参与方只能报价一次，提交后无法修改。参考价不代表成交价。',
      中长期:'先协商年度供需条款，再向指定企业发出签约邀约。审核上架后由受邀方确认。'
    }[mode]
  }
  function fill() {
    const f=by('pubForm').elements, sale=f.dir.value==='销售'
    const sample=market.practice.rows.find(x=>x.id==='DEMO-004')
    for(const [key,v] of Object.entries({
      brand:f.mode.value==='中长期'?'年度电煤供应':sale?'动力煤现货':'电厂补库动力煤',minimum:100,quota:10000,coal:'动力煤',kind:'原煤',heat:4200,sulfur:0.8,
      tons:500,price:sale?392:400,hours:24,mid:sample.mid,address:sale?sample.address:'巴图塔站（模拟）',
    })) f[key].value=v
    refreshForm()
  }
  function submit(e) {
    e.preventDefault()
    const form=e.currentTarget, data=Object.fromEntries(new FormData(form))
    for(const k of ['tons','price','heat','sulfur','hours'])data[k]=Number(data[k])
    if(data.mode==='竞价'&&data.whole==='非整体')data.minimum=Number(data.minimum)
    if(data.mode==='中长期'){
      data.year=Number(data.year)
      data.quota=Number(data.quota)
      for(const k of ['onList','railOK','authorized'])data[k]=data[k]==='on'
    }
    if(find(arg))data.id=arg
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
      已摘牌:'对方已整单摘牌，模拟合同已生成。',
      已确认邀约:'受邀企业已确认，模拟中长期合同已生成。'
    }
    let action
    if(p.contract) action=goBtn('查看模拟合同','contract/'+p.contract,'redbtn block')
    else if(shown)action=button('在'+p.dir+'市场查看','pubMarket',p.id,'redbtn block')+goBtn('直接查看交易详情','detail/'+p.id,'assistlink')
    else if(reject)action=goBtn('修改后重新提交','publish/'+p.id,'redbtn block')
    else if(phase===1)action=button('模拟平台审核','pubReview',p.id,'redbtn block')
    else action=button('确认上架','pubList',p.id,'redbtn block')
    return `<section class="pubCard pubProgress">${step('<strong>'+tag(p)+'申请</strong>',pill(p))}
      <ol>${['提交申请',reject?'审核退回':'平台审核','上架展示'].map((x,i)=>`<li class="${i<phase?'done':''}"><span>${i<phase?icon('check',14):i+1}</span>${x}</li>`).join('')}</ol>
      ${note(p.status==='已上架'&&status(rowBy(p.id))==='已到期'?'本次发布已到期，不能继续回应。':next[p.status])}</section>
      <section class="pubCard">${step('<strong>'+esc(p.brand)+'</strong>','<small>'+p.id+'</small>')}
      ${Desk.pair('交易商',esc(p.company))}${Desk.pair('标的',p.coal+' · '+p.kind+' · Q'+p.heat)}
      ${Desk.pair(p.dir==='销售'?'硫分':'最高硫分',p.sulfur+'%')}
      ${Desk.pair('数量',num(p.tons)+' 吨')}${Desk.pair(priceName(p),num(p.price,2)+' 元/吨')}
      ${p.dir==='销售'?Desk.pair('供货煤矿',esc(p.mine)):''}${Desk.pair('交货地点',esc(p.address))}
      ${terms(p)}${Desk.pair('有效时长','上架后 '+p.hours+' 小时')}${Desk.pair('提交时间',bj(p.submitted))}
      ${p.reviewed?Desk.pair(reject?'退回时间':'审核通过',bj(p.reviewed)):''}
      ${shown?Desk.pair('上架时间',bj(p.listed)):''}
      ${p.bids?Desk.pair('演练出价',p.bids+' 次 · 最新 '+num(p.lastBid,2)+' 元/吨 · '+num(p.lastTons)+' 吨'):''}
      ${action}</section>${step(goBtn('查看我的发布','postings','assistlink'),goBtn('再发一笔','publish','assistlink'))}`
  }


  function review(id) {
    const p=find(id)
    modal('模拟平台审核',`<form id="pubReview" class="fields">
      ${Desk.pair('交易方式',tag(p))}${Desk.pair('商品',esc(p.brand))}${Desk.pair('煤质',p.coal+' · Q'+p.heat+' · 硫分 '+p.sulfur+'%')}
      ${Desk.pair('数量与价格',num(p.tons)+' 吨 · '+num(p.price,2)+' 元/吨')}
      ${terms(p)}${Desk.pair('交货地点',esc(p.address))}${Desk.pair('交易时长',p.hours+' 小时')}
      <label class="agree"><input type="checkbox" required name="checked">已核对交易商、商品、报价及交货条件</label>
      ${p.mode==='中长期'?checks('termsChecked','已核对受邀企业、公示量及适用的铁路和授权条件'):''}
      <button type="submit" class="redbtn block">审核通过</button>
      ${button('退回修改','pubReject',p.id,'softbtn block')}
    </form>`)
    by('pubReview').onsubmit=e=>{
      e.preventDefault()
      Desk.change('publishReview',{id,pass:true,checked:e.target.elements.checked.checked,termsChecked:!!e.target.elements.termsChecked?.checked},()=>render())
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
    tradeMode=p.mode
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
    if(!Desk.state.company)body=`<section class="pubCard"><strong>认证后发布供需</strong>${note('选择一家示例企业，即可提交销售货源或采购需求。仅在本次演练中有效。')}${goBtn('去认证','proof/'+(page==='publish'?(pref(arg)?arg:'publish'):'postings'),'redbtn block')}</section>`
    else if(page==='postings')body=list()
    else if(page==='publish' && (!arg||pref(arg)||p?.status==='已退回'))body=form(p||pref(arg)||{})
    else if(p)body=show(p)
    else body=list()
    c.innerHTML=`<div class="publishWrap">${body}</div>`
    if(by('pubForm')) {
      refreshForm()
      by('pubForm').onchange=refreshForm
      by('pubForm').oninput=refreshForm
      by('pubForm').onsubmit=submit
    }
    return true
  }
  function responseLabel(r) {
    if(r.mode==='中长期')return '模拟受邀方确认'
    return '模拟'+(r.dir==='销售'?'买方':'供方')+({挂牌:'摘牌',竞价:'出价',询价:'一次报价'})[r.mode]
  }
  function detail(r) {
    let action=''
    if(r.contract)action=goBtn('查看模拟合同','contract/'+r.contract,'redbtn block')
    else if(r.mode==='询价'&&r.lastBid!=null)action=note('本场已报价，不能修改或重复提交。')
    else if(['挂牌中','交易中'].includes(status(r)))action=button(responseLabel(r),'pubRespond',r.id,'redbtn block')
    return (r.mode==='中长期'?terms({...r,transport:r.ship==='铁路运输'?'铁路':'公路'}):'')+
      (r.lastBid?Desk.pair('最新模拟报价',num(r.lastBid,2)+' 元/吨 · '+num(r.lastTons)+' 吨'):'')+action+
      goBtn('查看发布进度','publication/'+r.id,'assistlink')
  }
  function respond(id) {
    const r=rowBy(id)
    if(!r?.published)return
    if (!Desk.state.company) return go('proof/postings')
    if(r.mode==='询价'&&r.lastBid!=null)return pop('本场询价已报价')
    const sale=r.dir==='销售',fixed=r.mode==='挂牌',long=r.mode==='中长期',partial=r.mode==='竞价'&&r.detail.isWholeBar==='0'
    const locked=fixed||long
    const asking=locked?r.price:(r.lastBid==null?r.price:+(r.lastBid+(sale?0.01:-0.01)).toFixed(2))
    const hint={
      挂牌:'按挂牌原价整单摘牌，生成模拟合同。',
      竞价:'按起始价'+(sale?'向上':'向下')+'竞价。仅记录本次模拟报价，不判定最终成交。',
      询价:'本场仅能报价一次，提交后不可更改，不自动成交。',
      中长期:'按已协商的条款确认定向邀约，之后进入合同签署。'
    }[r.mode]
    modal(responseLabel(r),`<form id="pubRespond" class="fields">
      ${Desk.pair('发布企业',r.firm)}
      ${long?terms(find(id)):Desk.pair('模拟对方',sale?'示例购煤方':'示例供煤方')}
      ${partial?numeric('tons','回应量（'+num(r.detail.respdVolMin)+' 至 '+num(r.tons)+' 吨）',r.lastTons||r.tons,r.detail.respdVolMin,r.tons):Desk.pair('整单数量',num(r.tons)+' 吨')}
      ${locked?Desk.pair(priceName(r),num(r.price,2)+' 元/吨'):numeric('price','本次报价（元/吨）',asking,0.01,99999,true)}
      ${note(hint)}
      ${checks('confirmed',long?'已切换至受邀企业，确认本次模拟邀约条款':'已切换为模拟对手方，并核对交易条件')}
      <button type="submit" class="redbtn block">${long?'确认邀约并生成模拟合同':fixed?'确认摘牌并生成合同':'提交模拟报价'}</button></form>`)
    by('pubRespond').onsubmit=e=>{
      e.preventDefault()
      const f=e.target.elements
      Desk.change('publishRespond',{id,tons:partial?+f.tons.value:r.tons,price:locked?r.price:+f.price.value,confirm:f.confirmed.checked,counterparty:r.counterparty},()=>{
        if(locked)go('contract/'+find(id).contract)
        else {render();pop('模拟报价已保存')}
      })
    }
  }
  const actions={pubFill:fill,pubReview:review,pubReject:reject,pubMarket:marketView,pubRespond:respond,
    pubList:id=>Desk.change('publishList',{id},()=>{render();pop('已在演练市场上架')})}
  return {entry,actions,draw,detail,respond}
})()
