const {clock,approach,origins}=planner
let people=planner.initial(),departure=1080,filter='全部',limit=6,results=[],saved=new Set()
try{saved=new Set(JSON.parse(localStorage.getItem('meet-sh-favorites')||'[]').filter(n=>places.some(p=>p.name===n)))}catch{}
const tripName=t=>t.mode==='taxi'?'打车':t.parts.length?'地铁':t.access
function renderPeople(){
 $('#people').innerHTML=people.map(({origin,mode,access,minutes},i)=>{
  const choice=(field,val,ico,title,selected)=>`<button data-set="${field}" data-value="${val}" aria-pressed="${selected===val}">${icon(ico)}${title}</button>`
  return `<section class="person-block p${i}" data-index="${i}">
    <h3>${badge(i)}${i?'朋友的出发地':'我的出发地'}</h3>
    <button class="origin" data-set="origin" aria-label="更换${who(i)}的出发地，当前${origin.name}">${icon('pin')}<strong>${origin.name}</strong>${icon('edit')}</button>
    <div class="option"><span>出行方式</span>${choice('mode','metro','metro','地铁',mode)}${choice('mode','taxi','taxi','打车',mode)}</div>
    ${mode==='metro'?`<div class="option"><span>前往地铁站</span>${choice('access','步行','walk','步行',access)}${choice('access','骑行','bike','骑行',access)}</div>
     <button class="adjust" data-set="minutes">到${stationLabel(origin.station)}约 <b>${minutes} 分钟</b>${icon('edit')}</button>`:
     '<p class="adjust">预计等车 5 分钟，按出发时段估算车速</p>'}
   </section>`
 }).join('')
}
$('#people').onclick=e=>{
 const btn=e.target.closest('button')
 if(!btn)return
 const i=+btn.closest('section').dataset.index, person=people[i],{set,value}=btn.dataset
 if(set==='origin')return pickOrigin(i)
 if(set==='minutes')return adjust(i)
 if(set==='access' && person.access!==value)person.minutes=approach(person.origin,value)
 person[set]=value
 update()
}
function pickOrigin(i){
 show('选择'+who(i)+'的出发地',`<label class="search">${icon('search')}<input id="query" placeholder="搜索上海高校、地铁站或线路" autocomplete="off" aria-label="搜索上海高校、地铁站或线路"></label>
 <p class="hint">没有找到具体地址？选附近地铁站，再修改到站时间。</p><div class="choices"></div>`)
 const q=$('#query')
 function search(){
  const clean=x=>x.toLowerCase().replace(/[\s（）()·]/g,'')
  const key=clean(q.value).replace(/地铁站$|站附近$|站$/,'')
  const score=o=>o.station===key?0:clean(o.name).startsWith(key)?1:2
  const list=origins.filter(o=>/^\d+号线$/.test(key)?planner.at[o.station].some(n=>n.line===key):clean(o.name+o.aliases+o.station).includes(key)).sort((a,b)=>score(a)-score(b))
  $('.choices').innerHTML=list.map(o=>`<button data-o="${origins.indexOf(o)}">${icon(o.campus?'pin':'metro')}<span>${o.name}<small>${o.campus?stationLabel(o.station)+' · ':''}${[...new Set(planner.at[o.station].map(n=>n.line))].join(' / ')}</small></span>${o===people[i].origin?icon('check'):''}</button>`).join('')||'<p>没有匹配项，请试试附近站名或校名简称。</p>'
  $('.choices').scrollTop=0
 }
 q.oninput=search
 q.onkeydown=e=>{if(!e.isComposing && e.key==='Enter')$('.choices button')?.click()}
 $('.choices').onclick=e=>{
  const btn=e.target.closest('button')
  if(!btn)return
  const person=people[i]
  person.origin=origins[+btn.dataset.o]
  person.minutes=approach(person.origin,person.access)
  modal.close()
  update()
 }
 search()
 q.focus()
}
function adjust(i){
 const p=people[i]
 show('调整到站时间',`<form><p>${p.origin.name} → ${stationLabel(p.origin.station)}</p>
 <label class="duration">${p.access}用时 <input type="number" min="0" max="240" required step="1" value="${p.minutes}"> 分钟</label>
 <p class="hint">从实际出发位置算到地铁入口，${p.access==='骑行'?'含取车和停车时间，':''}无需包含进站候车时间。</p>
 <button class="primary">保存并更新</button></form>`)
 $('form').onsubmit=e=>{e.preventDefault();p.minutes=+$('.duration input').value;modal.close();update()}
 $('.duration input').select()
}
const gapText=g=>g===0?'预计同时到达':'预计相差 '+g+' 分钟'
const heart=p=>`<button class="heart" data-save="${p.id}" aria-label="${saved.has(p.name)?'取消收藏':'收藏'}${p.name}" aria-pressed="${saved.has(p.name)}">${icon('heart')}</button>`
function card(r,index){
 const {place:p,trips,gap}=r
 return `<article data-detail="${p.id}">
  <div class="art">${postcard(p)}${index===0?'<span>'+icon('star')+'首选</span>':''}</div>
  <div class="summary"><div class="title"><h3>${p.name}</h3><span>${p.tag.split(' ')[0]}</span></div>
   <p class="location">${icon('pin')}${p.district}${p.district==='浦东'?'新区':'区'} · ${stationLabel(p.entries[0][0])}</p>
   <div class="times">${trips.map((t,i)=>`<div>${badge(i)}<b>${t.total}</b> 分钟 <small>${clock(departure+t.total)} 到</small></div>`).join('')}</div>
  </div>
  ${heart(p)}
  <div class="action"><span class="gap ${gap>5?'late':''}">${icon('clock')}${gapText(gap)}</span>
  <button class="detail" aria-label="查看${p.name}路线">查看路线 ${icon('arrow')}</button></div>
 </article>`
}
function renderResults(){
 const sorting=$('#sort').value
 results=planner.rank(people,departure,filter,sorting)
 $('#filters').innerHTML=['全部','商场','美食街','街区','美式'].map((s,i)=>`<button data-filter="${s}" aria-pressed="${s===filter}">${['全部','购物商场','美食街','特色街区','美式餐饮'][i]}</button>`).join('')
 $('#count').textContent=results.length+' 个地点'
 $('#cards').innerHTML=results.slice(0,limit).map(card).join('')
 const warning=$('#warning')
 const night=people.some(p=>p.mode==='metro')&&(departure<360 || departure+results[0].max>=1320)
 warning.hidden=!night
 warning.textContent='行程可能接近首末班车时间，请核实当日运营时间，或改选打车。'
 $('#more').hidden=results.length<=limit
 $('#more').innerHTML='查看更多地点'+icon('down')
 $('#num').textContent=saved.size?' ('+saved.size+')':''
}
function update(){limit=6; renderPeople();renderResults()}
$('#filters').onclick=e=>{if(e.target.dataset.filter){filter=e.target.dataset.filter;limit=6;renderResults()}}
$('#more').onclick=()=>{limit+=6;renderResults()}
$('#sort').onchange=()=>{limit=6;renderResults()}
$('#depart').onchange=e=>{
 if(!e.target.value){e.target.value=clock(departure);return}
 departure=e.target.valueAsNumber/60000
 limit=6
 renderResults()
}
$('#reset').onclick=()=>{
 people=planner.initial()
 departure=1080
 $('#depart').value='18:00'
 $('#sort').selectedIndex=0
 filter='全部'
 update()
 notice('已恢复默认设置')
}
$('#best').onclick=()=>details(results[0])
$('#saved').onclick=showSaved
function showSaved(){
 const list=planner.rank(people,departure).filter(r=>saved.has(r.place.name))
 show('我的收藏',`<div id="favorites">${list.map(({place:p,gap})=>`<div class="row"><button data-detail="${p.id}"><b>${p.name}</b><small>${gapText(gap)}</small></button>${heart(p)}</div>`).join('')||'<p>还没有收藏。点击地点旁的爱心，就可以把它留在这里。</p>'}</div>`)
}
document.addEventListener('click',e=>{
 const like=e.target.closest('[data-save]')
 if(like){
  const p=places[+like.dataset.save]
  if(saved.has(p.name))saved.delete(p.name)
  else saved.add(p.name)
  try{localStorage.setItem('meet-sh-favorites',JSON.stringify([...saved]))}catch{notice('收藏仅在本次打开时有效')}
  renderResults()
  if(modal.open && $('#favorites'))showSaved()
  return
 }
 const a=e.target.closest('[data-detail]')
 if(a)details(planner.rank(people,departure).find(r=>r.place.id===+a.dataset.detail))
})
function steps(t,i){
 if(t.mode==='taxi')return ['等车约 5 分钟',`打车约 ${t.drive} 分钟（${t.peak?'高峰':'平峰'}估算，约 ${t.distance} 公里）`,'下车后步行约 2 分钟']
 const text=[`${t.access} ${t.minutes} 分钟到${stationLabel(people[i].origin.station)}`]
 if(t.wait)text.push('进站、候车约 '+t.wait+' 分钟')
 for(const k of t.parts){
  if(k.kind==='transfer')text.push(stationLabel(k.station)+'换乘及候车约 '+k.time+' 分钟')
  else text.push(`${k.line}（往${k.direction}方向）乘 ${k.stops.length-1} 站到${stationLabel(k.stops.at(-1))}，约 ${k.time} 分钟`)
 }
 text.push(`从${stationLabel(t.end)}步行约 ${t.walk} 分钟到约定地点`)
 return text
}
function details({place:p,trips,gap}){
 const eta=t=>clock(departure+t.total)
 const plan=[p.name+' · '+p.address,clock(departure)+' 一起出发，'+gapText(gap)]
 const legs=trips.map((t,i)=>{
  const text=steps(t,i)
  plan.push('AB'[i]+' '+people[i].origin.name+'，约 '+t.total+' 分钟，预计 '+eta(t)+' 到达\n'+text.join(' → '))
  return `<section class="leg p${i}"><h3>${badge(i)}${people[i].origin.name}</h3>
  <strong>${tripName(t)} · ${t.total} 分钟，预计 ${eta(t)} 到达</strong>
  <ol>${text.map(s=>'<li>'+s+'</li>').join('')}</ol></section>`
 }).join('')
 const warning=trips.some(t=>t.mode==='metro' && (departure<360||departure+t.total>=1320))
 const note=warning?'请先核实首末班车，当前时段可能停运。':'均为离线估算，实际用时以当天导航为准。'
 plan.push(note)
 show(p.name,`<p class="address">${icon('pin')}${p.address}</p><p class="hint">${p.tip}</p>
 <div class="highlight">${clock(departure)} 一起出发 · ${gapText(gap)}${gap?'，'+(trips[0].total<trips[1].total?'A':'B')+' 先到':''}</div>
 ${legs}<p class="hint">${note}</p>
 <button class="primary" id="copy">${icon('copy')}复制约饭计划</button>`)
 $('#copy').onclick=async()=>{
  const text=plan.join('\n\n')
  try{
   await navigator.clipboard.writeText(text)
   $('#copy').textContent='已复制，可以发给朋友了'
  }catch{
   const box=document.createElement('textarea')
   box.value=text
   $('#copy').replaceWith(box)
   box.select()
  }
 }
}
$('#help').onclick=()=>show('使用说明',`<div class="help">
 <h3>怎么选出发地？</h3><p>点击出发地，搜索 ${campuses.length} 个校区或 ${Object.keys(METRO.stations).length} 个地铁站。站点附近默认步行 6 分钟，可点铅笔修改。打车按校区或地铁站附近估算。</p>
 <h3>怎么选见面地点？</h3><p>两人同时出门，分别选择地铁或打车。系统从 ${places.length} 个地点中比较，综合推荐会兼顾到达时间差、较慢一方的用时和换乘次数。只想少等人，选“时间差最小”。</p>
 <h3>时间有多准？</h3><p>地铁按站序、首末班时刻推算站间用时，加上到站、候车、换乘和末段步行。打车按距离和早晚高峰估算。到达时间按分钟取整，同一分钟到达不保证实际同步。</p>
 <p>数据来自高德上海地铁站点和上海地铁公开时刻资料。未接入实时路况、首末班校验或营业信息。请在出行前用地图核实。地点配图为示意插画。</p></div>`)
update()


$('#online').onclick=()=>{
 if(location.origin==='http://127.0.0.1:8373'||location.origin==='http://127.0.0.1:8371')return location.assign('/')
 show('打开实时规划','<p>请在项目文件夹中双击「启动实时版.cmd」。实时版会在本机打开，支持全国同城地址搜索与当前路线查询。</p><p class="hint">首次使用需在「地图设置」填入高德 Web 服务 Key。此单文件仍可用于离线估算。</p>')
}
