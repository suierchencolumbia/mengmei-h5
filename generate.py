"""Offline, deterministic demo fixtures. Supply YYYY-MM-DD to move the demo day."""
import json, sys, math
from pathlib import Path
from datetime import date, timedelta
today=date.fromisoformat(sys.argv[1] if len(sys.argv)>1 else '2026-12-17')
def stamp(delta,clock="08:00:00"):
    return f"{today+timedelta(days=delta)} {clock}"
def save(name,data):
    Path(__file__).with_name(name).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
mines=[('M2236','敬老院煤矿','伊金霍洛旗'),('M0353','塔拉壕煤矿','东胜区'),('M3036','长滩露天煤矿','准格尔旗'),('M3132','陶忽图煤矿','乌审旗'),('M4929','兴旺露天矿','达拉特旗'),('M0435','转龙湾煤矿','伊金霍洛旗'),('M1103','泊江海子煤矿','东胜区'),('M0355','唐家会煤矿','准格尔旗')]
base='https://nmgctc.com.cn/'
links={k:base+p for k,p in {'official':'','longterm':'page/longterm','transport':'page/list/transport','transportBid':'page/bidinfo/transport','transportInquiry':'page/inqyinfo/transport','chemical':'page/list/chemical','chemicalBid':'page/bidinfo/chemical','chemicalInquiry':'page/inqyinfo/chemical','index':'priceIndexInfo','listing':'page/list/coal','bid':'page/bidinfo/coal','inquiry':'page/inqyinfo/coal','rules':'category/1560324216878936069','risk':'category/1263139109355008012','faq':'category/1263141396525756477','notice':'category/1263141673043636275'}.items()}
coals=[('动力煤','混煤','供暖混煤'),('化工煤','块煤','筛选块煤'),('炼焦煤','精煤','洗精煤'),('动力煤','原煤','电厂用煤')]
rows=[]
for direction in ('销售','采购'):
    for variant,mode in enumerate(['挂牌','竞价','竞价','询价']):
        for offset,(a,b) in enumerate([(-3,7),(-2,12),(-1,4),(0,9),(3,8),(-13,-7),(-6,-1)]):
            i=len(rows)
            j=(offset+3*variant+int(direction=='采购')*2)%len(mines)
            mid,name,county=mines[j]
            coal,kind,brand=coals[(i+variant)%4]
            start,end=stamp(a),stamp(b,'20:00:00')
            status='待开始' if a>0 else ('已撤牌' if offset==6 and mode=='挂牌' else '已结束') if b<0 else ('挂牌中' if mode=='挂牌' else '交易中')
            tons=(6+(i*11)%50)*100
            q=4200+(i*3%8)*200
            price=round((q-4000)*.052+331.29+i*1.5+(320 if coal=='炼焦煤' else 0),2)
            whole=variant==1
            detail=dict(isWholeBar=str(int(whole)),barMode='99' if mode=='询价' else '0',quoteTims='1' if mode=='询价' else '0',respdVolMin=tons if whole else 100,respdVolMax=tons,priceChgMin=1,delivGoodsEndDay=20,checkGoodsEndDay=3,paymentEndDay=5,paymentCheckEndDay=1,lastSettlEndDay=30,invoEndDay=5,invoConfmEndDay=3,fees=[dict(label='演练手续费',value='0 元/吨')])
            source=dict(mercUnit='吨',minTrdVol=100,isWholeOrder='0',listgEffDate=end,settlMode='1',payMode='0',cancPrsnLimit='2',isPermTalk='1',pricType='0',delivMode='1',enrlStartDateTime=stamp(a-2),enrlEndDateTime=stamp(a-1,'21:00:00'))
            rows.append(dict(id=f'DEMO-{i+1:03}',batch=f'EX{variant+1}-{i+1:03}',mode=mode,dir=direction,firm=f'演示{direction}方 {chr(65+j)}',mine=name+'（模拟）',mid=mid,coal=coal,kind=kind,brand=brand,q=str(q),s=f'{.35+i%5*.16:.2f}',a=str(8+i%9),w=str(9+i%6),v=str(18+i%10),trade='坑口交货',ship='汽车运输',pay='预付款',address=county+' · 模拟装车点',tons=tons,price=None if mode=='询价' and offset==3 else price,priceLabel={'挂牌':'模拟挂牌价','竞价':'模拟起始价','询价':'模拟限价'}[mode],start=start,end=end,status=status,url=links[{'挂牌':'listing','竞价':'bid','询价':'inquiry'}[mode]],extra={'粒度范围':'0–50 mm','数据性质':'虚构示例，不代表矿方报价'},detail=detail,source=source))
def feedItem(row,category,delta):
    return dict(category=category,title=f"【模拟】{row['firm']} · {row['brand']}{row['mode']}{'预告' if category=='交易预告' else '复盘'}",date=stamp(delta),url='./#detail/'+row['id'])
deals=[feedItem(row,'成交公告',-idx-1) for idx,row in enumerate([r for r in rows if r['status']=='已结束'][:5])]
mock='示例数据，仅供功能演示'
snapshot=stamp(0,'10:00')
save('market.json',dict(note=mock,snapshot=snapshot,rows=rows,news=deals))
news=[feedItem(row,'交易预告',-idx) for idx,row in enumerate([r for r in rows if r['status']=='待开始'][:5])]
for idx,(category,title,dest) in enumerate([('平台公告','如何区分示例价格和真实报价','about'),('平台公告','添加收货地并查看路线','map'),('平台公告','如何查看本机演练记录','records'),('平台公告','试算运费和到货价','cost'),('中心新闻','体验新版移动交易大厅','trade'),('行业资讯','了解普通驾车路线的适用范围','about'),('市场研究','体验价格趋势图，比较不同周期','index'),('政策法规','前往交易服务查看平台规则入口','services')]):
    news.append(dict(category=category,title='【演示】'+title,date=stamp(-idx),url='./#'+dest))
indices=[]
for k,name in enumerate(['混煤','块煤','原煤','东部褐煤','西部焦煤','短途运价','中途运价','长途运价']):
    baseValue=[506,506,506,353,989,.79,.53,.31][k]
    points=[]
    for i in range(140):
        v=round(baseValue*(1+.04*math.sin(i/6+max(2,k))+.013*math.cos(i/2)+.0006*i),3 if k>4 else 2)
        prev=points[-1]['value'] if i else v
        points.append(dict(issue=i+1,date=str(today-timedelta(days=(139-i)*7)),previous=prev,value=v,change=round((v-prev)*100/prev,2)))
    items=[dict(group=name+(' · 运价示例' if k>4 else ' · 价格示例'),name=(name+' · '+('线路' if k>4 else '样品')+str(i+1)),city='模拟分项',value=round(v*(.94+i*.06),3 if k>4 else 2),change=points[-1-i]['change']) for i in range(3)]
    indices.append(dict(name=name+'（模拟）',unit='元/吨公里' if k>4 else '元/吨',url=links['index'],points=points,items=items))
save('feed.json',dict(note=mock,snapshot=snapshot,indices=indices,news=news,links=links))
