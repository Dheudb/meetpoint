'use strict'
const {documented}=require('./links.cjs')
const text=x=>typeof x==='string'?x.trim():''
const num=x=>Number.isFinite(+x)&&+x>0?+x:null
const arr=x=>Array.isArray(x)?x:[]
const norm=s=>text(s).normalize('NFKC').toLowerCase().replace(/[\s·•.、（）()\-&+／/【】]/gu,'')
const compact=s=>norm(s).replace(/吃到饱|畅吃|放题|任吃|无限量|无限续|畅享自助/g,'自助').replace(/烤涮|涮烤|烤肉涮锅|烧烤火锅|火锅烧烤|烤肉火锅|火锅烤肉|烤肉和火锅|火锅和烤肉|烤肉加火锅|火锅加烤肉|烤肉火锅一体/g,'烤肉火锅').replace(/自助餐|自助式/g,'自助')
function words(s){
 return [...new Set(text(s).normalize('NFKC').replace(/(?:我想吃|想吃|都可以|都行|最好是|我们想吃)/g,'').split(/[,，、;；|/\n]|或者|或是|还是|也行|或/).map(x=>x.trim()).filter(Boolean))]
}
function options(raw,ErrorClass=Error){
 if(!raw||typeof raw!=='object')throw new ErrorClass('请设置用餐偏好。')
 const inputs=[text(raw.a),text(raw.b)]
 const tastes=inputs.map(words)
 if(inputs.some(v=>v.length>64)||tastes.some(a=>a.length>4))throw new ErrorClass('每人最多填 4 个口味或店名，多个选项用逗号分隔。')
 const mode=raw.mode||'mall'
 const activity=text(raw.activity),meal=!activity
 const maxTime=Number(raw.maxTime||0),gap=Number(raw.gap||0)
 if(![0,20,30,45,60,90,120].includes(maxTime)||![0,5,10,15,20,30].includes(gap))throw new ErrorClass('请检查行程上限。')
 if(activity.length>32||activity&&!norm(activity))throw new ErrorClass('请输入有效活动或场馆名，最多 32 字。')
 if(!['mall','same','any'].includes(mode))throw new ErrorClass('请重新选择匹配方式。')
 const cap=Number(raw.budget||0),rating=Number(raw.rating||0)
 if(!Number.isInteger(cap)||cap<0||cap>3000||![0,3.5,4,4.5].includes(rating))throw new ErrorClass('请检查人均预算和最低评分。')
 const omit=words(raw.avoid)
 if(omit.length>6||text(raw.avoid).length>64)throw new ErrorClass('排除词最多填 6 个，每个用逗号隔开。')
 return {activity,meal,maxTime,gap,tastes,mode,cap,rating,omit,strict:!!raw.strict,nearby:!!raw.nearby,open:!!raw.open,large:raw.large!==false,active:tastes.flat().length>0}
}
const families=[
 [/自助/,/自助/],[/烤肉/,/烤肉|烤牛肉|韩烤|烧肉|烤五花肉|烤羊肉|烤牛舌|烤肉放题/],
 [/火锅/,/火锅|涮锅|涮羊肉|涮肉|打边炉|锅物|寿喜锅|海底捞|呷哺呷哺|湊湊|捞王|小肥羊|小龙坎|巴奴|蜀大侠|大龙燚|凑凑/],
 [/烧烤/,/烧烤|烤串|烤肉|烤羊肉|烤牛肉|串烧|撸串/],
 [/日料|日本料理/,/日料|日本料理|寿司|日式|刺身|寿喜烧|居酒屋|拉面专门店/],
 [/韩餐|韩国料理/,/韩国料理|韩式|韩国菜|韩餐|韩料|韩烤/],
 [/川菜/,/川菜|四川菜|川味|川渝菜|渝菜/],[/湘菜/,/湘菜|湖南菜|湘味/],[/粤菜/,/粤菜|广东菜|广式|茶楼|顺德菜/],
 [/西餐/,/西餐|牛排|意大利菜|法国菜|美式|披萨|汉堡|西式/],[/披萨|比萨/,/披萨|比萨|pizza/],
 [/甜品|甜点/,/甜品|甜点|甜食|冰淇淋|蛋糕/],[/素食|素菜/,/素食|素菜|素斋|蔬食|素宴/],
 [/烤鱼/,/烤鱼/],[/海鲜/,/海鲜|海产|海味/],[/咖啡/,/咖啡|coffee/],[/牛排/,/牛排|牛扒|steak/],
 [/奶茶/,/奶茶|茶饮|鲜奶茶/],[/汉堡/,/汉堡|burger/]
]
function match(term,source){
 const q=compact(term).replace(/(?:一体|二合一|两吃)$/,'')
 if(!q)return false
 const s=compact(source.replace(/自助(?:点餐|结账|买单|收银|取号|下单|取餐|调料|小料|饮料)/g,''))
 if(s.includes(q))return true
 let rest=q
 for(const [pattern,proof] of families){
  if(!pattern.test(rest))continue
  if(!proof.test(s))return false
  rest=rest.replace(pattern,'')
 }
 rest=rest.replace(/^(?:和|加|及|的|跟)+$/,'')
 return !rest||s.includes(rest)
}
function seeds(prefs){
 const keys=[]
 for(const group of prefs.tastes){
  for(const query of group){
   const q=compact(query)
   let term=text(query)
   if(q.includes('自助'))term='自助'
   else if(q.includes('烤肉')&&q.includes('火锅'))term='烤肉'
   if(term&&!keys.includes(term))keys.push(term)
  }
 }
 return keys
}
function isBrandName(name){
 return /万达广场|大悦城|万象城|万象汇|龙湖.*天街|来福士|印象城|太古里|太古汇|银泰城|环球港|恒隆广场|华润置地广场|吾悦广场|凯德[Mm][Aa][Ll][Ll]|合生汇|SKP|荟聚|正佳广场|万象天地|龙之梦|壹方城|天河城|大融城|大宁国际|ifc|iapm|环贸|美罗城|百联|大仟里|COCO Park|领展广场|宝龙城|宝龙广场|世纪汇|德基广场|银泰百货|新天地|星光天地|环宇城|大上海时代广场|国金中心|天环广场|凯德广场|杉杉奥特莱斯|龙湖天街|大卫城|日月光中心|银泰in77|瑞虹天地|世茂广场|大洋百货|万科广场|万科里|爱琴海购物公园|龙华会|长泰广场|正大广场|嘉里中心|大悦汇|吾悦中心|金鹰国际|王府井百货|新世界城|IFS商场|华润万象|大丸百货/i.test(name)
}
function venue(raw,obj,tag){
 if(!obj||/停业|歇业|已关闭|暂停营业|停车场|停车库|停车楼|停车区|公寓楼/.test(obj.name))return null
 const types=text(raw.typecode)
 const isMall=tag==='购物商场'
 if(!isMall&&/^(?:15|02|12|19)/.test(types))return null
 if(isMall&&(/(?:入口|出口|地库|停车场|停车库|写字楼|办公楼|专卖店|服务台|洗手间|便利店|直梯|号门|大门|地铁站|客服中心|超市|批发市场|服装市场|家具城|建材城|家居城|汽配城|电脑城|数码城|眼镜城|五金城|小商品市场|农贸市场|菜市场)(?:[（(].*[）)])?$/.test(obj.name)|| (types&&!/(?:^|\|)06010/.test(types))))return null
 const container=raw.indoor||{}
 const v={...obj,tag,id:text(raw.id),building:text(container.cpid),hasIndoor:container.indoor_map=='1',mall:isMall,center:types.startsWith('060101'),keyName:isMall&&isBrandName(obj.name)}
 v.knownLink=!!documented(v)
 v.scale=isMall?Number(v.center)+Number(v.hasIndoor)+Number(v.keyName)*2:0
 return v
}
function relation(m,p,dist){
 if(!m.mall)return {kind:'附近',reason:'距街区参考点约 '+Math.round(dist*1000)+' 米'}
 const ids=[m.id,m.building].filter(Boolean)
 const pParent=text(p.parent),building=text(p.indoor?.cpid)
 if(pParent&&ids.includes(pParent))return {kind:'场内',reason:'高德标注为商场子地点'}
 if(building&&ids.includes(building))return {kind:'场内',reason:'高德室内建筑编号一致'}
 const full=norm(m.name.split(/[(（]/)[0])
 const addr=norm(text(p.address).split(/附近|对面|旁边/)[0])
 const branch=norm(p.name)
 // Never treat a ring around the mall as proof that a restaurant is in it.
 if(dist<=.48&&full.length>=3&&!/(对面|附近|旁边|隔壁|向[东西南北]|[东西南北]侧|外街|斜对)/.test(text(p.address))&&
  !(building&&m.building&&m.building!==building)&&!(pParent&&m.id&&!ids.includes(pParent))&&
  !/^(购物中心|购物广场|商业广场|百货商场)$/.test(full)&&
  ((addr.includes(full)&&/楼|[bfl]\d|\d[f层区]|铺|室|商场内|座|柜|商铺/.test(addr))||branch.includes(full+'店'))){
   return {kind:'场内',reason:'门店地址或分店名含商场名'}
 }
 return {kind:'附近',reason:'距商场参考点约 '+Math.round(dist*1000)+' 米，未确认在场内'}
}
function openAt(hours,ms){
 if(!hours)return null
 if(/24小时|全天营业|00:00[-~至]24:00/.test(hours))return true
 const t=new Date(ms+28800000),now=t.getUTCHours()*60+t.getUTCMinutes()
 let known=false
 for(const m of hours.matchAll(/(\d{1,2}):(\d{2})\s*(?:-|~|至|–)\s*(?:次日)?(\d{1,2}):(\d{2})/g)){
  const a=+m[1]*60+ +m[2],b=+m[3]*60+ +m[4]
  if(a===b||a>=1440||b>1440)continue
  known=true
  if(a<b?now>=a&&now<b:now>=a||now<b)return true
 }
 return known?false:null
}
function restaurant(raw,obj,m,prefs,dist,now){
 if(!obj||dist>(m.mall ? .59 : .65)||!text(raw.typecode).split('|').some(t=>t.startsWith('05'))||/暂停营业|已停业|已关闭|已歇业/.test(obj.name))return null
 const b=raw.business||{}, indoor=raw.indoor||{}
 const source=[obj.name,raw.type,raw.atag,b.tag,b.keytag,b.rectag].map(text).join(' ')
 if(prefs.omit.some(q=>norm(source).includes(norm(q))))return null
 const matched=prefs.tastes.map(group=>group.filter(q=>match(q,source)))
 if(prefs.active&&!matched.flat().length)return null
 if(prefs.mode==='same'&&!matched.every((a,i)=>a.length||!prefs.tastes[i].length))return null
 const cost=num(b.cost),rating=num(b.rating)
 if(prefs.cap&&(cost?cost>prefs.cap:prefs.strict))return null
 if(prefs.rating&&(!rating||rating<prefs.rating))return null
 const membership=relation(m,raw,dist)
 if(m.mall&&membership.kind==='附近'&&!prefs.nearby)return null
 const hours=text(b.opentime_today),open=openAt(hours,now)
 if(prefs.open&&open!==true)return null
 const floor=text(indoor.truefloor)||text(obj.address.match(/(?:[BbFf]\d{1,2}|\d{1,2}[层楼Ff])(?!\d)/)?.[0])
 const shared=matched.every((a,i)=>a.length||!prefs.tastes[i].length)
 const value=worth(cost,rating,prefs.cap)
 const score=(membership.kind==='场内'?60:0)+(shared?50:0)+(open===true?5:open===false?-15:0)+value/8+(rating||3.5)*3+(prefs.cap&&cost?6:0)-dist*4
 return {...obj,...membership,phone:text(b.tel).split(';')[0],id:text(raw.id),floor,hours,open,rating,cost,value,matched,shared,score,category:text(raw.type).split(';').filter(Boolean).at(-1)||'餐饮'}
}
function combine(stores,prefs){
 const sorted=stores.slice().sort((a,b)=>b.score-a.score)
 const covered=prefs.tastes.every((group,i)=>!group.length||sorted.some(s=>s.matched[i].length))
 if(!sorted.length||(!covered&&prefs.mode!=='any'))return null
 const first=sorted.filter(s=>s.shared)
 if(prefs.mode==='same'&&!first.length)return null
 const group=first.length?[first[0]]:[]
 for(let i=0;i<2;i++){
  if(!prefs.tastes[i].length||group.some(s=>s.matched[i].length))continue
  const found=sorted.find(s=>s.matched[i].length)
  if(found)group.push(found)
 }
 const choices=[...new Set([...group,...sorted])].slice(0,8)
 return {shops:choices,common:!!first.length,covered,inside:sorted.filter(s=>s.kind==='场内').length}
}
async function collect(api,city,place,prefs,{point,distance},time){
 const targets=seeds(prefs)
 const base={region:city.id,city_limit:'true',location:place.location,radius:place.mall?580:640,types:'050000',page_size:25,sortrule:'weight',show_fields:'business,indoor'}
 const raw=new Map()
 async function query(keyword){
  const r=await api('v5/place/around',{...base,...(keyword?{keywords:keyword}:{})})
  for(const p of arr(r.pois)){
   const obj=point(p,city)
   if(!obj)continue
   const key=text(p.id)||obj.name+obj.location
   if(!raw.has(key))raw.set(key,{p,obj,d:distance(place.location,obj.location)})
  }
 }
 const wanted=targets.length?targets:['']
 for(const kw of wanted)await query(kw)
 const process=()=>combine([...raw.values()].map(({p,obj,d})=>restaurant(p,obj,place,prefs,d,time)).filter(Boolean),prefs)
 let fit=process()
 if(!fit&&targets.length){
  if(targets.includes('自助')&&prefs.tastes.flat().some(t=>/烤肉|火锅/.test(compact(t)))){
   const extra=!targets.includes('烤肉')&&prefs.tastes.flat().some(t=>compact(t).includes('烤肉'))?'烤肉':'火锅'
   if(!targets.includes(extra))await query(extra)
  }
  await query('')
  fit=process()
 }
 if(!fit)return null
 const density=[...raw.values()].filter(({p,d})=>/^05/.test(text(p.typecode))&&d<=.59&&relation(place,p,d).kind==='场内').length
 const scale=place.scale+(density>=5?2:density>=2?1:0)
 const why=[place.center?'购物中心分类':'',place.hasIndoor?'有室内地图':'',density?'查到 '+density+' 家场内餐饮':''].filter(Boolean)
 return {...place,...fit,density,scale,why,large:place.mall&&scale>=3}
}
function bonus(m,prefs){
 if(!prefs)return 0
 if(!prefs.meal)return (m.large&&prefs.large?420:0)+(m.open===true?90:m.open===false?-360:0)+(m.value??0)*2
 return (prefs.large&&m.mall?240+Math.min(5,m.scale)*75:0)+
  (prefs.active&&m.common?300:0)+(m.covered?100:0)+Math.min(m.inside,4)*30+
  (m.shops[0].kind==='场内'?120:0)+(m.shops[0].open===false?-180:0)
}
const {worth}=require('../public/dining-ui.js')
const activities=[
 [/^(?:去|逛)?公园(?:散步)?$/, '公园', /公园|城市绿地|湿地园/,/工业园|产业园|停车场|游乐园|购物公园|公园路|公园店|公园站|公园小区|公园城|公园里|公园广场/],
 [/^(?:打)?(?:台球|桌球|斯诺克|撞球)(?:厅|馆|室)?$/, '台球',/台球|桌球|斯诺克|撞球|台毬|台波/,/器材|用品|维修|销售|培训学校/],
 [/^(?:看)?电影(?:院)?$/, '电影院',/电影院|影城|影院|影都|影厅/],
 [/^(?:喝)?咖啡(?:店|馆)?$/, '咖啡',/咖啡|coffee|星巴克|瑞幸/],
 [/^(?:打)?羽毛球(?:馆|场)?$/, '羽毛球馆',/羽毛球/,/用品|专卖/],
 [/^(?:唱歌|唱k|ktv)$/i,'KTV',/ktv|量贩歌|歌厅|卡拉ok/i],
 [/^(?:玩)?桌游(?:店|馆|吧)?$/, '桌游',/桌游|桌面游戏/],
 [/^博物馆$/, '博物馆',/博物馆|博物院/],
 [/^展览|^看展$/, '美术馆',/美术馆|展览馆|艺术中心/],
 [/^书店$/, '书店',/书店|书局|书城|书屋/],
 [/^密室(?:逃脱)?$/, '密室逃脱',/密室/],
 [/^保龄球$/, '保龄球',/保龄球/]
]
function activitySpec(input){
 const q=input.replace(/^(?:我想去|想去|想要|想)/,'').trim()||input
 const record=activities.find(([re])=>re.test(q))
 if(record)return {keyword:record[1],include:record[2],exclude:record[3]}
 return {keyword:q}
}
function activityPlace(raw,obj,prefs,now){
 if(!obj)return null
 const spec=activitySpec(prefs.activity),b=raw.business||{}
 const src=[obj.name,raw.type,raw.atag,b.alias,b.tag].map(text).join(' ')
 if(/停车场|出入口|售票处|卫生间|停车库|已关闭|已停业|暂停营业|歇业|公交车站|地铁站|公交站|(?:门|入口|出口|检票口|接待处|服务台)$/.test(obj.name)||
 /^(?:15|12|17|19|02)/.test(text(raw.typecode))||spec.exclude?.test(obj.name))return null
 if(spec.include?!spec.include.test(src):!norm(src).includes(norm(spec.keyword)))return null
 if(spec.keyword==='公园'&&raw.typecode&&!/^(?:11|08)/.test(raw.typecode)&&!/公园$/.test(obj.name))return null
 if(prefs.omit.some(w=>norm(src).includes(norm(w))))return null
 const hours=text(b.opentime_today),open=openAt(hours,now)
 const cost=num(b.cost),rating=num(b.rating)
 if(prefs.cap&&(cost?cost>prefs.cap:prefs.strict)||prefs.rating&&(!rating||rating<prefs.rating)||prefs.open&&open!==true)return null
 const category=text(raw.type).split(';').filter(Boolean).at(-1)
 const why=[category||spec.keyword,open===true?'当前在营业时段':open===false?'当前在营业时段外':'',prefs.cap&&cost?'人均在预算内':''].filter(Boolean)
 return {...obj,id:text(raw.id),tag:spec.keyword,why,scale:0,hours,open,cost,rating,value:worth(cost,rating,prefs.cap),phone:text(b.tel).split(';')[0],floor:text(raw.indoor?.truefloor)}
}
module.exports={activityPlace,activitySpec,worth,options,venue,match,relation,restaurant,combine,collect,bonus,seeds,openAt}
