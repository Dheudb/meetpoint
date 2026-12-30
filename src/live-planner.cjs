'use strict'
const {setTimeout:delay}=require('node:timers/promises')
const dining=require('./dining.cjs')
const links=require('./links.cjs')
const popular=require('./popularity.cjs')
const array=v=>Array.isArray(v)?v:[]
const txt=v=>typeof v==='string'?v.trim():''
const number=v=>(typeof v==='number'||txt(v))&&Number.isFinite(+v)?+v:NaN
const duration=o=>number(o?.cost?.duration??o?.duration)
const coord=s=>txt(s).split(',').map(number)
const location=s=>{
 const p=coord(s)
 if(p.length!==2 || !(p[0]>72 && p[0]<137 && p[1]>2 && p[1]<55))return ''
 return p.map(n=>n.toFixed(6)).join(',')
}
const distance=(a,b)=>{
 const [x,y]=coord(a),[u,v]=coord(b)
 return Math.hypot((x-u)*111.2*Math.cos((y+v)*Math.PI/360),(y-v)*111.2)
}
const km=m=>m>=1000?(m/1000).toFixed(1)+' 公里':Math.round(m)+' 米'
const mins=s=>Math.max(1,Math.round(s/60))+' 分钟'
class PublicError extends Error{
 constructor(message,code='invalid'){super(message);this.code=code}
}
function check(data){
 if(String(data?.status)==='1')return data
 const code=/^\d{5}$/.test(data?.infocode)?String(data.infocode):''
 const cause=({
  '10001':'密钥无效，请填写高德 Web 服务 Key。','10002':'当前 Key 无权调用该接口，请检查服务权限。',
  '10003':'今日高德调用量已达上限。','10004':'高德请求频率超限，请稍后重试。',
  '10005':'本机出口 IP 未获授权，请检查 Key 的 IP 白名单。','10007':'请检查高德签名设置。','10009':'请使用 Web 服务类型的 Key。',
  '10021':'高德请求频率超限，请稍后重试。','10044':'高德调用配额不足。'
 })[code]||'高德未能处理请求，请检查服务权限或稍后再试。'
 throw new PublicError(cause+(code?'（'+code+'）':''),code||'upstream')
}
function makeApi(key,signal,throttle,request=fetch){
 return async function api(path,params){
  signal.throwIfAborted()
  const url=new URL('https://restapi.amap.com/'+path)
  url.search=new URLSearchParams({...params,key})
  for(let attempt=0;attempt<2;attempt++){
   await throttle(signal)
   signal.throwIfAborted()
   try{
    const reply=await request(url,{redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(9000)])})
    if(!reply.ok)throw new PublicError('高德服务暂不可用，请稍后重试。','network')
    return check(await reply.json())
   }catch(e){
    signal.throwIfAborted()
    if(!attempt && ['10004','10021'].includes(e.code)){await delay(1100,null,{signal});continue}
    if(e instanceof PublicError)throw e
    throw new PublicError('地图服务连接失败，请检查网络后重试。','network')
   }
  }
 }
}
const cities=new Map(require('../data/cities.json').map(c=>[c.id,c]))
function cityFor(id){
 const c=cities.get(id)
 if(!c)throw new PublicError('请先选择一个支持的城市。')
 return c
}
function inCity(adcode,c){
 const code=String(adcode)
 const length=c.id.endsWith('0000')?2:c.id.endsWith('00')?4:6
 return /^\d{6}$/.test(code)&&code.startsWith(c.id.slice(0,length))
}
function area(c){return {region:c.id,city_limit:'true'}}
function phone(v){
 const s=String(v??'').trim()
 return /^\d{2,5}$/.test(s)?(s.startsWith('0')?s:'0'+s):''
}
function point(p,c){
 const xy=location(p.location)
 const name=txt(p.name)||txt(p.formatted_address)
 if(!xy||!name||!inCity(p.adcode,c))return null
 return {name,location:xy,city:c.id,citycode:phone(p.citycode),address:[...new Set([c.name,txt(p.adname)||txt(p.district),txt(p.address)].filter(Boolean))].join(' ')}
}
async function search(api,query,cityId){
 const c=cityFor(cityId)
 const q=txt(query)
 if(q.length<2||q.length>80)throw new PublicError('请输入 2 到 80 个字的同城地址或地名。')
 const results=await Promise.allSettled([
  api('v5/place/text',{...area(c),keywords:q,page_size:10}).then(d=>array(d.pois).map(p=>point(p,c))),
  api('v3/geocode/geo',{address:q,city:c.id}).then(d=>array(d.geocodes)
   .filter(p=>!['国家','省','市','区县','乡镇','乡镇村级别的开发区'].includes(p.level))
   .map(p=>point(p,c)))
 ])
 const all=results.flatMap(r=>r.value||[]).filter(Boolean)
 if(!all.length && results.some(r=>r.status==='rejected'))throw results.find(r=>r.reason).reason
 return all.filter((p,i)=>all.findIndex(o=>o.name===p.name&&o.location===p.location)===i)
}
const types={
 '购物商场':{types:'060101|060102|060100'},'美食街':{keywords:'美食街'},
 '特色街区':{keywords:'步行街'},'美式餐饮':{keywords:'美式餐厅'}
}
function validate(input){
 if(!Array.isArray(input?.people)||input.people.length!==2)throw new PublicError('请设置两位出发人。')
 const city=cityFor(input.city)
 const people=input.people.map(p=>{
  const origin=location(p?.location)
  if(p?.city!==city.id)throw new PublicError('两位出发人必须在同一座城市，请重新选择出发地。')
  if(!origin||!['taxi','metro'].includes(p.mode)||!['步行','骑行'].includes(p.access))throw new PublicError('请重新选择出发地和出行方式。')
  const last=p.last||'步行',walkLimit=Number(p.walkLimit||0)
  if(!['自动','直达','步行','骑行'].includes(last)||![0,300,500,800,1000,1500].includes(walkLimit))throw new PublicError('请检查下地铁后的接驳方式和步行上限。')
  return {origin,mode:p.mode,access:p.access,last,walkLimit,citycode:phone(p.citycode)}
 })
 const filter=input.filter
 if(filter!=='活动'&&filter!=='全部'&&!Object.hasOwn(types,filter))throw new PublicError('请选择地点类型。')
 const prefs=input.dining?dining.options(input.dining,PublicError):null
 if((filter==='活动')!==!!prefs?.activity)throw new PublicError('请填写活动或场馆名。')
 if(people.some(p=>p.mode==='metro'&&p.last==='直达')&&!['全部','购物商场'].includes(filter))throw new PublicError('仅直达需要选择购物商场。其他活动可选自动并限制步行距离。')
 return {people,filter,city,prefs}
}
async function candidates(api,people,filter,city,prefs){
 const [a,b]=people.map(p=>p.origin)
 const span=distance(a,b)
 const center=coord(a).map((v,i)=>((v+coord(b)[i])/2).toFixed(6)).join(',')
 const direct=people.some(p=>p.mode==='metro'&&p.last==='直达')
 const tags=direct?['购物商场']:filter==='全部'?(prefs?['购物商场','美食街','特色街区']:Object.keys(types)):[filter]
 // Interleave categories so dense clusters of one kind do not take all route slots.
 const options=await Promise.all(tags.map(async tag=>{
  const spec=tag==='活动'?dining.activitySpec(prefs.activity):null
  const params={...area(city),location:center,sortrule:'weight',page_size:25,...(spec?{keywords:spec.keyword}:types[tag]),...(prefs?{show_fields:'indoor,business,navi'}:{})}
  const found=new Map()
  const category=spec?.keyword||tag
  function merge(rows,source,hint){
   for(const [i,p] of rows.entries()){
    const obj=point(p,city)
    if(!obj)continue
    if(hint&&!popular.matches(obj.name,hint))continue
    if(source==='cityRank'||hint){
     // A citywide hit must still be within reach of this particular pair.
     if(distance(center,obj.location)>Math.min(35,Math.max(5.5,span*.65)))continue
    }
    const v=spec?dining.activityPlace(p,obj,prefs,Date.now()):prefs?dining.venue(p,obj,tag):obj
    if(!v)continue
    const id=v.id||v.name+v.location
    const existing=found.get(id)
    const item=existing||{...v,tag:category}
    if(source)item[source]=Math.min(item[source]||Infinity,i+1)
    const entry=location(p.navi?.entr_location)
    if(spec&&entry&&distance(entry,v.location)<3)item.target=entry
    found.set(id,item)
   }
  }
  for(const radius of new Set([Math.round(Math.min(24000,Math.max(3000,span*530))),35000])){
   const data=await api('v5/place/around',{...params,radius})
   const rows=array(data.pois)
   merge(rows,'areaRank')
   if(category==='台球'){
    const more=await api('v5/place/around',{...params,radius,keywords:'桌球'})
    merge(array(more.pois),'areaRank')
   }
   if((tag==='购物商场'||spec)&&prefs&&rows.length>=20){
    const extra=await api('v5/place/around',{...params,radius,sortrule:'distance'})
    merge(array(extra.pois))
   }
   if(found.size>=3&&(!direct||[...found.values()].some(v=>v.knownLink)))break
  }
  if(prefs){
   const searchCity=async(key,size)=>array((await api('v5/place/text',{
    ...area(city),keywords:key,page_size:size,show_fields:params.show_fields,
    ...(tag==='购物商场'?types[tag]:{})
   })).pois)
   const keyword=params.keywords||'购物中心'
   merge(await searchCity(keyword,25),'cityRank')
   // A targeted search is never counted as organic city search position.
   const missing=popular.names(city.id,category).filter(h=>![...found.values()].some(v=>popular.matches(v.name,h)))
   for(const hint of missing.slice(0,2))merge(await searchCity(hint,5),null,hint)
  }
  const list=[...found.values()].map(p=>{
   if(prefs)p.popularity=popular.evidence(p,prefs)
   const x=distance(a,p.location),y=distance(b,p.location)
   const benefit=spec?(p.value||0)*.025:prefs?.large?p.scale*.85:0
   return {...p,tag:p.tag||tag,priority:Math.max(x,y)+Math.abs(x-y)*.7-benefit-(p.knownLink?(direct?40:1):0)}
  })
  return popular.shortlist(list,50,prefs?5:0,p=>p.priority)
 }))
 const picks=[],cap=prefs?12:8
 for(let i=0;i<50;i++)for(const list of options){
  const count=prefs?.large&&list[0]?.mall?3:1
  for(let n=0;n<count&&list.length;){
   const p=list.shift()
   if(picks.some(o=>(o.name===p.name&&distance(o.location,p.location)<.2)||(!prefs?.activity&&distance(o.location,p.location)<.08)))continue
   picks.push(p);n++
   if(picks.length===cap)return picks
  }
 }
 return picks
}
function traffic(path){
 const rows=array(path.steps).flatMap(s=>array(s.tmcs))
 let known=0,slow=0,blocked=0
 for(const r of rows){
  const d=number(r.tmc_distance??r.distance)
  const status=txt(r.tmc_status)||txt(r.status)
  if(!(d>0)||!['畅通','缓行','拥堵','严重拥堵'].includes(status))continue
  known+=d
  if(status==='缓行')slow+=d
  if(status.includes('拥堵'))blocked+=d
 }
 if(!known)return null
 const notes=[slow?'缓行 '+km(slow):'',blocked?'拥堵 '+km(blocked):''].filter(Boolean)
 return {known,slow,blocked,label:'已获取 '+km(known)+' 路况，'+(notes.join('、')||'有数据路段畅通')}
}
function roads(path){
 return [...new Set(array(path.steps).map(s=>txt(s.road_name)||txt(s.road)).filter(Boolean))].slice(0,7).join(' → ')
}
async function taxi(api,origin,destination){
 const data=await api('v5/direction/driving',{origin,destination,strategy:45,show_fields:'cost,tmcs'})
 const routes=array(data.route?.paths).filter(p=>duration(p)>0 && number(p.distance)>0)
 const best=routes.map(p=>({p,tmc:traffic(p)})).filter(r=>r.tmc).sort((a,b)=>duration(a.p)-duration(b.p))[0]
 if(!best)return {missing:routes.length?'未返回有效路况':'无可用驾车路线'}
 const {p,tmc}=best
 const steps=['预留 5 分钟等车','乘车 '+km(+p.distance)+'，高德预计 '+mins(duration(p)),roads(p),tmc.label,'预留 2 分钟下车步行'].filter(Boolean)
 return {mode:'taxi',seconds:duration(p)+420,transfers:0,walkMeters:null,steps,traffic:tmc}
}
const occupied=x=>!!x && typeof x==='object' && Object.keys(x).length>0
function metroOption(t){
 if(!(duration(t)>0))return null
 const lines=[],steps=[],walks=[]
 let entrance='',exit={}
 for(const s of array(t.segments)){
  if(occupied(s.railway)||occupied(s.taxi))return null
  const walk=s.walking
  if(occupied(walk)){
   const secs=duration(walk),d=number(walk.distance)
   if(!lines.length)entrance=location(s.entrance?.location)||location(walk.destination)||entrance
   const w={after:lines.length,raw:walk,secs,d,label:'步行'+(d>0?' '+km(d):'')+(secs>0?'，约 '+mins(secs):'')}
   walks.push(w)
   if(d>0||secs>0)steps.push(w)
  }
  const buses=array(s.bus?.buslines)
  if(buses.length){
   const rail=buses.find(l=>/地铁|轨道交通|轻轨|单轨|浦江线|港铁/.test(txt(l.type)+txt(l.name))&&!/接驳|公交|巴士|磁浮/.test(txt(l.name)))
   if(!rail||!txt(rail.name)||!txt(rail.departure_stop?.name)||!txt(rail.arrival_stop?.name))return null
   if(!lines.length)entrance=location(s.entrance?.location)||entrance||location(rail.departure_stop.location)
   lines.push(rail)
   steps.push({label:rail.departure_stop.name+' 乘 '+rail.name+' → '+rail.arrival_stop.name})
   exit={}
  }else if(occupied(s.bus)&&!Array.isArray(s.bus?.buslines))return null
  if(occupied(s.exit))exit=s.exit
 }
 if(!lines.length)return null
 const first=walks.filter(w=>!w.after),tail=walks.filter(w=>w.after===lines.length)
 const sum=(list,k)=>list.length&&list.every(w=>w[k]>=0)?list.reduce((n,w)=>n+w[k],0):null
 const stop=lines.at(-1).arrival_stop
 return {lines,steps,walks,seconds:duration(t),entrance,accessTime:sum(first,'secs'),station:stop.name,
  exit:txt(exit.name),from:location(exit.location)||location(tail[0]?.raw.origin)||location(stop.location),
  tail:tail.map(w=>w.raw),meters:sum(tail,'d'),time:sum(tail,'secs')}
}
async function cycle(api,bikes,origin,destination){
 if(!origin||!destination||origin===destination)return null
 const key=origin+'>'+destination
 if(!bikes.has(key))bikes.set(key,api('v5/direction/bicycling',{origin,destination,show_fields:'cost'}))
 const res=await bikes.get(key)
 const path=array(res.route?.paths).find(p=>duration(p)>0&&number(p.distance)>0)
 if(!path)return null
 return {seconds:duration(path)+120,meters:+path.distance,label:'骑行 '+km(+path.distance)+'，含取还车约 '+mins(duration(path)+120),roads:roads(path)}
}
async function metro(api,person,place,bikes){
 const {origin,access,last,walkLimit}=person,destination=place.target||place.location
 const data=await api('v5/direction/transit/integrated',{origin,destination,city1:person.citycode,city2:person.citycode,strategy:7,show_fields:'cost',AlternativeRoute:6})
 const options=array(data.route?.transits).map(metroOption).filter(Boolean).sort((a,b)=>a.seconds-b.seconds)
 const choices=[]
 let missing='无纯地铁方案'
 for(const o of options){
  const proof=links.proof(place,o.station,o.exit,o.tail)
  if(last==='直达'&&!proof){if(missing==='无纯地铁方案')missing='未查到车站直连依据';continue}
  const over=walkLimit&&(o.meters==null||o.meters>walkLimit)
  const optional=last==='自动'&&(over||(!proof&&o.meters>600))
  if(over&&!optional&&last!=='骑行'){missing='超出末段步行上限或距离未知';continue}
  let seconds=o.seconds,first=null,end=null
  if(access==='骑行'){
   if(o.accessTime>0&&o.accessTime<seconds)first=await cycle(api,bikes,origin,o.entrance)
   if(!first){missing='缺少到站骑行路线';continue}
   seconds+=first.seconds-o.accessTime
  }
  if(last==='骑行'||optional){
   if(o.time>0&&o.time+ (first?o.accessTime:0)<o.seconds)end=await cycle(api,bikes,o.from,destination)
   if(!end&&(last==='骑行'||over)){missing='缺少出站骑行路线';continue}
   if(end&&optional&&!over&&end.seconds>=o.time)end=null
   if(end)seconds+=end.seconds-o.time
  }
  const mode=end?'骑行':proof?'直达':'步行'
  const label=end?end.label:(proof?'车站直连 · '+proof.reason+'，':'')+(o.meters==null?'末段距离待确认':'步行 '+km(o.meters))+(o.time>0?'，约 '+mins(o.time):'')
  const final={station:o.station,exit:o.exit,mode,label,meters:end?end.meters:o.meters,seconds:end?end.seconds:o.time,...(!end&&proof||{})}
  const steps=[first?'前往 '+o.lines[0].departure_stop.name+' · '+first.label:'',first?.roads,
   ...o.steps.filter(s=>!(first&&s.after===0)&&s.after!==o.lines.length).map(s=>s.label),
   o.station+((end||!proof)&&o.exit?' '+o.exit:'')+' · '+label,end?.roads,
   !end&&proof?'直连信息供选出口参考，步行距离和时间按地图原方案计算，请核对通道开放情况。':''].filter(Boolean)
  const onFoot=o.walks.filter(w=>!(first&&!w.after)&&!(end&&w.after===o.lines.length))
  const walkMeters=onFoot.every(w=>w.d>=0)&&(end||o.meters!=null)?onFoot.reduce((sum,w)=>sum+w.d,0):null
  choices.push({walkMeters,mode:'metro',access,last:final,seconds,transfers:o.lines.length-1,steps})
  if(choices.length>=(access==='骑行'||last==='骑行'||last==='自动'?3:1))break
 }
 return choices.sort((a,b)=>a.seconds-b.seconds)[0]||{missing}
}
async function plan(api,input){
 const {people,filter,city,prefs}=validate(input)
 const time=Date.now(),picks=await candidates(api,people,filter,city,prefs)
 const skipped={},results=[],bikes=new Map()
 const omit=reason=>skipped[reason]=(skipped[reason]||0)+1
 let matched=[]
 if(prefs&&prefs.meal){
  const queue=picks.slice()
  async function checkShops(){
   while(queue.length){
    const p=queue.shift()
    const fit=await dining.collect(api,city,p,prefs,{point,distance},time)
    if(fit){fit.popularity=popular.evidence(fit,prefs);matched.push(fit)}
    else omit('餐饮或归属条件不符')
   }
  }
  await Promise.all([checkShops(),checkShops()])
 }else matched=picks
 const rank=p=>p.priority-(prefs?dining.bonus(p,prefs)/240:0)
 const queue=popular.shortlist(matched,8,prefs?3:0,rank)
 const routed=queue.length
 if(routed&&people.some(p=>p.mode==='metro')){
  let code=[...people,...picks].find(p=>p.citycode)?.citycode
  if(!code){
   const d=await api('v3/config/district',{keywords:city.id,subdistrict:0})
   code=phone(array(d.districts).find(r=>String(r.adcode)===city.id)?.citycode)
  }
  if(!code)throw new PublicError('此城市缺少地铁规划所需的城市编码，请改选打车。')
  people.forEach(p=>p.citycode=code)
 }
 async function worker(){
  while(queue.length){
   const p=queue.shift()
   const trips=await Promise.all(people.map(o=>o.mode==='taxi'?taxi(api,o.origin,p.target||p.location):metro(api,o,p,bikes)))
   const missing=trips.findIndex(t=>t.missing)
   if(missing>=0){omit('AB'[missing]+' · '+trips[missing].missing);continue}
   const [a,b]=trips.map(t=>t.seconds)
   const max=Math.max(a,b),gap=Math.abs(a-b)
   if(prefs?.maxTime&&max>prefs.maxTime*60){omit('超过单人路程上限');continue}
   if(prefs?.gap&&gap>prefs.gap*60){omit('超过到达时间差上限');continue}
   const score=max+1.6*gap+90*(trips[0].transfers+trips[1].transfers)-dining.bonus(p,prefs)-trips.filter(t=>t.last?.mode==='直达').length*60
   // Max 12 minutes of ranking credit. Never alter the durations or hard limits.
   const hotScore=score-(p.popularity?.points||0)*7.2
   results.push({place:p,trips,score,hotScore,max,gap})
  }
 }
 await Promise.all([worker(),worker()])
 return {city:city.id,time,checked:picks.length,routed,matched:matched.length,skipped,results:results.sort((a,b)=>a.hotScore-b.hotScore||a.place.name.localeCompare(b.place.name))}
}
module.exports={makeApi,check,search,plan,PublicError,traffic,metroOption,validate,inCity,cityFor}
