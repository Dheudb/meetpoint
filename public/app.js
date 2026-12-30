'use strict'
const esc=s=>String(s??'').replace(/[&<>"']/g,v=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[v]))
const clock=ms=>new Date(ms).toLocaleTimeString('zh-CN',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
const eta=(ms,s)=>((ms+28800000)%86400000+s*60000>=86400000?'次日 ':'')+clock(ms+s*60000)
const gap=trips=>{const d=Math.round(Math.abs(trips[0].seconds-trips[1].seconds)/60);return d?'预计相差约 '+d+' 分钟':'预计相差不到 1 分钟'}
const minutes=t=>Math.max(1,Math.round(t.seconds/60))
let city={id:'310000',name:'上海市'},cities=[]
const defaults=()=>(city.id==='310000'?['复旦大学邯郸校区','华东理工大学徐汇校区']:['','']).map(query=>({query,point:null,mode:'metro',access:'步行',last:'自动',walkLimit:0}))
let sample=false,saved
let people=defaults(),activity='吃饭',config={ready:false},session=null,active=null,shown=[]
const popular=['上海市','北京市','广州市','深圳市','杭州市','南京市','成都市','武汉市','重庆市','西安市','苏州市','长沙市']
function selectCity(next){
 modal.close()
 if(next.id===city.id)return
 city=next
 $('#cityLabel').textContent=city.name
 people=people.map(p=>({...p,point:null,query:''}))
 renderPeople()
 invalidate()
 notice('已切换到'+city.name+'，请重新选择两人的地址')
}
$('#chooseCity').onclick=async()=>{
 if(sample)return notice('示例使用固定的上海地址，请先退出示例再切换城市')
 if(!config.national){
  show('全国同城版','<p>当前服务仅支持上海。请打开<a href="http://127.0.0.1:8373/">全国同城版</a>，或双击新版「启动实时版.cmd」。</p>')
  return
 }
 show('选择见面城市',`<label class="search">${icon('search')}<input id="cityQuery" placeholder="搜索城市、县级市或省份" aria-label="搜索城市、县级市或省份" autocomplete="off"></label>
 <p class="hint">两人和见面点须在同一城市，可跨区县。切换城市会清空已选地址。</p>
 <div id="popular"></div><div id="cityList" class="choices">正在加载…</div>`)
 const input=$('#cityQuery'),list=$('#cityList'),hot=$('#popular')
 input.focus()
 try{
  if(!cities.length){
   const r=await fetch('/cities.json')
   if(!r.ok)throw Error()
   cities=await r.json()
  }
 }catch{list.textContent='城市列表加载失败，请检查本机服务。';return}
 if(!list.isConnected)return
 const choose=e=>{
  const id=e.target.closest('[data-city]')?.dataset.city
  if(id)selectCity(cities.find(c=>c.id===id))
 }
 hot.innerHTML=popular.map(name=>cities.find(c=>c.name===name)).filter(Boolean).map(c=>`<button data-city="${c.id}">${esc(c.name.replace(/市$/,''))}</button>`).join('')
 list.onclick=hot.onclick=choose
 input.oninput=()=>{
  const q=input.value.trim()
  hot.hidden=!!q
  const matches=cities.filter(c=>[c.name,c.province,...(c.aliases||[])].some(v=>v.includes(q)))
  matches.sort((a,b)=>Number(b.name.startsWith(q))-Number(a.name.startsWith(q)))
  list.innerHTML=matches.map(c=>{
   const alias=q&&c.aliases?.find(a=>a!==c.name&&a.includes(q))
   return `<button data-city="${c.id}"><span>${esc(c.name)}${alias?'（含'+esc(alias)+'）':''}</span><small>${esc(c.province)}</small>${c.id===city.id?icon('check'):''}</button>`
  }).join('')||'<p>未找到城市，请输入所在的地级市名称。</p>'
  list.scrollTop=0
 }
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)list.querySelector('button')?.click()}
 input.oninput()
}
async function post(name,body={},signal){
 const response=await fetch('/api/'+name,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal})
 const data=await response.json()
 if(!response.ok)throw Error(data.error||'地图服务没有返回结果。')
 return data
}
function errorText(e){return e instanceof TypeError?'无法连接本机服务，请检查「启动实时版.cmd」窗口是否正常运行。':e.message}
function status(text='',error=false){
 $('#status').className=error?'error':''
 $('#status').textContent=text
}
function settings(){
 show('高德地图设置',`<p>${config.ready?'已设置 Key，可在这里更换。':'首次使用需要高德 Web 服务 Key。'}</p>
 <p class="hint">在<a href="https://console.amap.com/dev/key/app" target="_blank" rel="noopener noreferrer">高德开放平台</a>创建应用并添加「Web 服务」类型的 Key。请确认已开通地点搜索、地理编码与路径规划。</p>
 <form><label>Web 服务 Key<input type="password" id="secret" required maxlength="100" autocomplete="off" placeholder="仅保存在本次本机服务的内存中"></label>
 <p class="hint">验证时将向高德查询一次“人民广场”。关闭本机服务后，此处输入的 Key 自动清除。长期使用可在项目的 .env 文件中配置。</p>
 <div id="reason" role="alert"></div><button class="primary">验证并连接</button></form>
 ${config.temporary?'<button id="remove">清除临时 Key</button>':''}`)
 const form=$('#content form')
 form.onsubmit=async e=>{
  e.preventDefault()
  const button=form.querySelector('button')
  button.disabled=true
  button.textContent='验证中…'
  try{
   await post('connect',{key:$('#secret').value})
   config={...config,ready:true,temporary:true}
   if(form.isConnected)modal.close()
   if(sample)toggleSample()
   invalidate()
   notice('已连接高德，请确认出发地')
  }catch(err){
   if(form.isConnected)$('#reason').textContent=errorText(err)
  }finally{button.disabled=false;button.textContent='验证并连接'}
 }
 if($('#remove'))$('#remove').onclick=async()=>{
  try{config={...config,...await post('remove'),temporary:false};modal.close();invalidate()}catch(err){$('#reason').textContent=errorText(err)}
 }
}
$('#settings').onclick=settings
function renderPeople(){
 $('#people').innerHTML=people.map((p,i)=>{
  const button=(k,v,ic,name)=>`<button data-k="${k}" data-v="${v}" aria-pressed="${p[k]===v}">${ic?icon(ic):''}${name}</button>`
  return `<section class="person-block p${i}" data-i="${i}">
   <h3>${badge(i)}${who(i)}的出发地</h3>
   <div class="field ${p.point?'confirmed':''}">${icon('pin')}<input value="${esc(p.query)}" ${sample?'readonly':''} maxlength="80" autocomplete="off" placeholder="输入小区、学校或门牌号" aria-label="${who(i)}的出发地">
    <button data-search="${i}" aria-label="搜索${who(i)}的出发地">${sample?'示例':icon('search')+'搜索'}</button></div>
   <div class="selected">${p.point?'已选 · '+esc(p.point.address||p.point.name):'仅搜索'+esc(city.name)+'内的地址'}</div>
   <div class="option"><span>出行方式</span>${button('mode','metro','metro','地铁')}${button('mode','taxi','taxi','打车')}</div>
   ${p.mode==='metro'?`<div class="option"><span>到地铁站</span>${button('access','步行','walk','步行')}${button('access','骑行','bike','骑行')}</div>
   <div class="option last"><span>下地铁后</span>${['自动','直达','步行','骑行'].map(v=>button('last',v,'',v)).join('')}</div>
   ${p.last==='骑行'?'':`<label class="limit">末段步行上限<select aria-label="${who(i)}的末段步行上限">${[0,300,500,800,1000,1500].map(n=>`<option value="${n}" ${p.walkLimit===n?'selected':''}>${n?n+' 米':'不限'}</option>`).join('')}</select></label>`}`:'<p class="adjust">含等车 5 分钟、下车步行 2 分钟预留</p>'}
  </section>`
 }).join('')
}
$('#people').onchange=e=>{
 if(e.target.tagName!=='SELECT')return
 people[+e.target.closest('section').dataset.i].walkLimit=+e.target.value
 invalidate()
}
$('#people').oninput=e=>{
 if(e.target.tagName==='SELECT')return
 const section=e.target.closest('section'),p=people[+section.dataset.i]
 p.query=e.target.value
 p.point=null
 section.querySelector('.field').classList.remove('confirmed')
 section.querySelector('.selected').textContent='点击搜索确认位置'
 invalidate()
}
$('#people').onkeydown=e=>{
 if(e.target.tagName==='INPUT'&&e.key==='Enter'&&!e.isComposing)find(+e.target.closest('section').dataset.i)
}
$('#people').onclick=e=>{
 const btn=e.target.closest('button')
 if(!btn)return
 const i=+btn.closest('section').dataset.i
 if(btn.dataset.search!==undefined)return find(i)
 if(btn.dataset.v==='直达'&&!allowDirect()){notice('直达仅适用于商场，可选自动并限制步行距离');return}
 if(people[i][btn.dataset.k]===btn.dataset.v)return
 people[i][btn.dataset.k]=btn.dataset.v
 renderPeople()
 invalidate()
}
async function find(i,continuing=false){
 if(sample)return notice('示例使用固定出发地，请先退出示例再搜索')
 if(!config.ready)return settings()
 const p=people[i]
 if(p.query.trim().length<2){
  notice('请输入至少两个字的同城地址')
  document.querySelectorAll('.field input')[i].focus()
  return
 }
 show('确认'+who(i)+'的出发地','<div id="matches"><p>正在向高德查询地址…</p></div>')
 const root=$('#matches')
 try{
  const requestedCity=city.id
  const {items}=await post('search',{query:p.query,city:requestedCity})
  if(!modal.open||!root.isConnected)return
  if(requestedCity!==city.id||items.some(o=>config.national&&o.city!==requestedCity)){root.textContent='地址与所选城市不一致，请重新搜索。';return}
  if(!items.length){root.textContent='在'+city.name+'没有匹配地址。请确认两人在同一城市，或补充区名、街道和门牌号。';return}
  root.innerHTML='<p class="hint">请核对位置，尤其是同名小区和不同校门。</p><div class="choices">'+items.map((o,index)=>`<button data-id="${index}">${icon('pin')}<span>${esc(o.name)}<small>${o.address?esc(o.address)+' · ':''}${esc(o.location)}</small></span></button>`).join('')+'</div>'
  root.onclick=e=>{
   const b=e.target.closest('[data-id]')
   if(!b)return
   p.point=items[+b.dataset.id]
   p.query=p.point.name
   modal.close()
   renderPeople()
   invalidate()
   if(continuing)run()
  }
 }catch(err){root.textContent=errorText(err)}
}
// Amap may return ordinary daytime journey times even after the last train.
function serviceCaution(ms,travelers){
 if(!travelers.some(p=>p.mode==='metro'))return ''
 const h=new Date(ms+8*3600000).getUTCHours()
 if(h<5)return '凌晨地铁可能已停运。仅比较常规用时，不含等待首班车的时间。现在出发建议改选打车。'
 return h<6||h>=22?'当前接近首末班车时段，未核实班次，请确认能否乘车和换乘。':''
}
function referenceOnly(){
 return !!serviceCaution(session.time,people)&&new Date(session.time+8*3600000).getUTCHours()<5
}
function arrival(t){
 return t.mode==='metro'&&referenceOnly()?'常规用时':eta(session.time,minutes(t))+' 到'
}

const meals=['烤肉','火锅','自助烤肉','自助火锅','自助烤肉火锅','日料','烤鱼','川菜','甜品','西餐']
const more=['电影院','咖啡馆','羽毛球馆','桌游','KTV','博物馆','看展','书店','密室逃脱','保龄球']
const themes={
 吃饭:['一起吃饭','<path d="M5 18h30q-2 13-15 13T5 18" fill="#ff935a"/><path d="M5 18h30M15 33h10M19 15l15-10M24 15l13-6M10 14c4-4-4-5 0-9m6 8c4-4-4-5 0-9"/>'],
 公园:['逛公园','<path d="M29 28c9 0 10-9 6-12C33 4 25 3 22 14c-6 8-1 14 7 14Z" fill="#9fd5ab"/><path d="M14 27C0 27 3 15 6 13 7 1 21 0 22 14c8 8-1 13-8 13Z" fill="#5cce9f"/><path d="M14 17v16m0-11 4-4m11 6v9M4 34h32"/>'],
 台球:['打台球','<circle cx="23" cy="22" r="13" fill="#6b93ee"/><circle cx="23" cy="22" r="8" fill="white"/><path d="M23 22c-5-1-2-6 0-4 3-1 4 3 0 4-6 1-3 6 0 4 4 1 5-3 0-4ZM3 26 18 4" />'],
 更多:['更多活动','<rect x="5" y="6" width="12" height="12" rx="3" fill="#ffce68"/><circle cx="29" cy="12" r="6" fill="#ffa781"/><circle cx="11" cy="29" r="6" fill="#81cfba"/><path d="M23 29h12m-6-6v12"/>']
}
const val=id=>$('#'+id).value.trim(),checked=id=>$('#'+id).checked
let taste='a',loadingTimer
const meal=()=>activity==='吃饭'
const what=()=>meal()?'':activity==='更多'?val('custom'):activity
const pool=()=>/台球|桌球|斯诺克|撞球/.test(what())
const allowDirect=()=>meal()&&['购物商场','全部'].includes(val('venue'))
function chips(root,list,selected){
 $(root).innerHTML=list.map(t=>`<button aria-pressed="${selected.includes(t)}">${t}</button>`).join('')
}
function splitTaste(){return val(taste).split(/[,，、;；|/\n]|或者|或/).map(x=>x.trim()).filter(Boolean)}
function quick(){
 $('#addTo').textContent='给 '+taste.toUpperCase()+' 添加'
 $('#tastes').dataset.current=taste
 chips('#flavors',meals,splitTaste())
}
$('#tastes').addEventListener('focusin',e=>{taste=e.target.id;quick()})
$('#flavors').onclick=e=>{
 const b=e.target.closest('button')
 if(!b)return
 const current=splitTaste(),term=b.textContent
 if(!current.includes(term)&&current.length>=4)return notice('每人最多选 4 种，点已选口味可取消')
 $('#'+taste).value=(current.includes(term)?current.filter(w=>w!==term):[...current,term]).join('，')
 quick();invalidate()
}
$('#sameTaste').onclick=()=>{
 if(!val(taste))return notice('先给 '+taste.toUpperCase()+' 选一个口味')
 $('#'+(taste==='a'?'b':'a')).value=val(taste)
 quick();invalidate()
}
function estimate(){
 const sum=+val('rate')*+val('hours')
 $('#estimate').textContent=val('rate')&&!$('#rate').checkValidity()?'请输入 1 到 5000 元之间的台费。':sum>0&&$('#rate').checkValidity()?'台费合计 ¥'+sum+'，两人平摊约 ¥'+(sum/2).toFixed(2)+'/人'+(+val('budget')&&sum/2>+val('budget')?'，超出人均预算':'')+'。仅作试算。':'填写台费后按两人平摊试算，不会当成场馆报价。'
}
function refreshActivity(){
 $('#activities').innerHTML=Object.entries(themes).map(([key,[label,d]])=>`<button data-type="${key}" aria-pressed="${key===activity}"><svg aria-hidden="true" viewBox="0 0 40 40" fill="none" stroke="#263f68" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${d}</svg>${label}</button>`).join('')
 $('#meal').hidden=!meal()
 $('#play').hidden=meal()
 $('#mallOpts').hidden=!allowDirect()
 $('#freeLabel').hidden=$('#suggestions').hidden=activity!=='更多'
 chips('#suggestions',more,[what()])
 $('#poolCalc').hidden=!pool()
 const park=what()==='公园'
 $('#playTitle').textContent=park?'约在同一个入口':pool()?'找一家两人都好到的球厅':'搜你们感兴趣的地方'
 $('#playTip').textContent=park?'有入口坐标时，两条路线都规划到同一入口。公园可能需要预约，未标价不代表免费。':pool()?'同时查台球和桌球。地图常缺少实时台费和空桌信息，出发前可从结果中查看联系电话。':'填写一种活动或具体店名。按同城地点名称和类别匹配，再比较两个人的路线。'
 if(!allowDirect()&&people.some(p=>p.last==='直达')){
  people.forEach(p=>{if(p.last==='直达')p.last='自动'})
  notice('仅商场能核对直连，接驳已切换为自动')
  renderPeople()
 }
 estimate()
}
$('#activities').onclick=e=>{
 const t=e.target.closest('[data-type]')?.dataset.type
 if(!t||activity===t)return
 activity=t;refreshActivity();invalidate()
}
$('#suggestions').onclick=e=>{
 const b=e.target.closest('button')
 if(!b)return
 $('#custom').value=b.textContent
 refreshActivity();invalidate()
}
function prefs(){
 return {activity:what(),a:meal()?val('a'):'',b:meal()?val('b'):'',mode:val('mode'),budget:val('budget'),rating:val('rating'),gap:val('gapLimit'),maxTime:val('maxTime'),avoid:val('avoid'),strict:checked('strict'),nearby:checked('nearby'),open:checked('open'),large:allowDirect()&&checked('large')}
}
function connection(){
 $('#lamp').classList.toggle('ok',!!config.ready)
 $('#connect').textContent=config.ready?'高德已连接':'地图设置'
 $('#example').textContent=sample?'退出示例':'试用示例'
 $('#note').textContent=sample?'示例使用模拟数据，不调用高德服务':config.ready?'提交后向高德发送地点、坐标与搜索词，使用接口配额':'首次搜索需要高德 Web 服务 Key，点击上方「地图设置」连接'
}
function invalidate(){
 active?.abort();active=null;session=null;shown=[]
 clearInterval(loadingTimer)
 $('#cards').replaceChildren();$('#results').hidden=true
 $('#count').textContent=''
 $('#toStart').textContent=city.name.replace(/市$/,'')+' · 出发地'
 $('#plan').innerHTML=icon('search')+(sample?'示例 · ':'')+(meal()?(allowDirect()?'找商场和餐厅':'找街区和餐厅'):'找合适的见面地点')
 $('#lastHint').textContent=!people.some(p=>p.mode==='metro')?'':people.some(p=>p.mode==='metro'&&p.last==='直达')?'仅保留有车站直连依据的商场，仍需步行到店。':'自动会在长距离出站时比较骑行。'+(allowDirect()?'直达只看车站连通的商场。':'步行上限只约束下地铁后的路程。')
 document.querySelectorAll('[data-v="直达"]').forEach(b=>{b.disabled=!allowDirect();b.title=allowDirect()?'仅保留有直连依据的商场':'仅商场支持直达筛选'})
 const n=['maxTime','gapLimit','rating'].filter(id=>+val(id)).length+Number(!!val('avoid'))+Number(checked('open'))+Number(checked('strict'))
 $('#advanced').textContent=n?'已选 '+n+' 项':'时间差、评分、营业时间'
 connection();status()
}
$('#prefs').oninput=e=>{
 const id=e.target.id
 if(id==='order'||e.target.matches('select'))return
 if(id==='rate'){estimate();return}
 if(id==='custom')refreshActivity()
 if(id==='a'||id==='b'){taste=id;quick()}
 estimate();invalidate()
}
$('#prefs').onchange=e=>{
 if(!e.target.matches('select'))return
 if(e.target.id==='order')return sortBy(val('order'))
 if(e.target.id==='hours'){
  estimate()
  if(session&&pool())renderResults()
  return
 }
 refreshActivity();invalidate()
}
function report(){
 if(!session)return
 const old=Date.now()-session.time>=300000
 const missed=Object.entries(session.skipped).map(([s,n])=>s+' '+n+' 处').join('，')
 const title=(session.sample?'模拟数据 · ':'')+clock(session.time)+' 查询 · 初选 '+session.checked+' 处，核对 '+session.routed+' 处双人路线。'
 const caution=serviceCaution(session.time,people)
 status((old?'已超过 5 分钟，请重新查询路况。':'')+caution+title+(missed?' 排除原因包括 '+missed+'。':'')+(val('sort')==='热门优先'?' 热门参考同城搜索排名、地标和场馆信息，未统计实时客流。':'')+(val('sort')==='性价比优先'?' 按参考人均和评分综合比较，缺失项不加分。均缺失时按行程和匹配度排序。':''),old||!!caution)
}
setInterval(report,30000)
async function run(){
 if(!$('#budget').reportValidity())return
 if(meal()&&['a','b'].some(id=>val(id).split(/[,，、;；|/]|或者|或/).filter(Boolean).length>4))return notice('每人最多填 4 个口味或店名')
 if(activity==='更多'&&!what()){notice('请填写或选择一个活动');$('#custom').focus();return}
 if(!sample&&!config.ready)return settings()
 const pending=people.findIndex(p=>!p.point)
 if(pending!==-1)return find(pending,true)
 invalidate()
 const ctl=active=new AbortController()
 $('#plan').textContent='取消查询'
 $('#results').hidden=false
 $('#cards').innerHTML=`<div class="intro"><div class="loader"></div><h3>正在找${meal()?'用餐地点':esc(what())}，核对两人的路线…</h3><p>会分别检查接驳和行程，条件较多时可能需要几十秒。<span id="elapsed"></span></p><button class="detail" id="cancel">取消查询</button></div>`
 $('#cancel').onclick=invalidate
 const start=Date.now()
 loadingTimer=setInterval(()=>{$('#elapsed').textContent=' 已用 '+Math.round((Date.now()-start)/1000)+' 秒'},1000)
 $('#results').scrollIntoView({block:'nearest'})
 try{
  const payload={city:city.id,people:people.map(({mode,access,last,walkLimit,point})=>({mode,access,last,walkLimit,location:point.location,ref:point.ref})),filter:meal()?val('venue'):'活动',dining:prefs()}
  const result=await post(sample?'sample':'plan',payload,ctl.signal)
  if(ctl.signal.aborted)return
  if(result.city!==city.id)throw Error('城市已切换，请重新查询。')
  session=result
  renderResults()
 }catch(err){
  if(ctl.signal.aborted)return
  status(errorText(err),true)
  $('#cards').innerHTML='<div class="intro"><h3>这次没能完成查询</h3><p>已保留出发地和筛选条件。请检查上方提示后重试。</p><button class="detail" id="retry">重新查询</button></div>'
  $('#retry').onclick=run
 }finally{
  if(active===ctl){
   clearInterval(loadingTimer);active=null
   $('#plan').innerHTML=icon('reset')+(sample?'重新查看示例':'重新查询')
   $('#results').scrollIntoView({block:'start'})
  }
 }
}
$('#plan').onclick=()=>active?invalidate():run()
function reset(){
 people=defaults();if(sample)samplePoints();activity='吃饭';taste='a'
 document.querySelectorAll('#prefs input').forEach(el=>{el.value=el.defaultValue;el.checked=el.defaultChecked})
 document.querySelectorAll('#prefs select,#sort').forEach(el=>el.selectedIndex=0)
 $('#hours').value='2';$('#moreOpts').open=false
 renderPeople();quick();refreshActivity();invalidate()
}
function samplePoints(){
 people.forEach((p,i)=>p.point={name:p.query,address:'上海市 · 示例出发地 '+('AB'[i])})
}
function toggleSample(){
 sample=!sample
 if(sample){
  saved={city,people}
  city={id:'310000',name:'上海市'}
  people=defaults().map((p,i)=>({...saved.people[i],...{query:p.query}}))
  samplePoints()
 }else{
  city=saved.city
  people=saved.people
  saved=null
 }
 $('#cityLabel').textContent=city.name
 $('#demoBar').hidden=!sample
 renderPeople();refreshActivity();invalidate()
}
$('#example').onclick=$('#leaveDemo').onclick=toggleSample
$('#toStart').onclick=()=>$('aside').scrollIntoView({block:'start'})
$('#reset').onclick=reset

const pinUrl=p=>'https://uri.amap.com/marker?position='+(p.target||p.location)+'&name='+encodeURIComponent(p.name)+(p.target?'%20入口':'')
const mapLink=p=>sample?'<small>模拟地点</small>':`<a href="${esc(pinUrl(p))}" target="_blank" rel="noopener noreferrer">地图定位 ${icon('arrow')}</a>`
function info(p){
 const items=[p.manual,p.cost!=null?'约 ¥'+p.cost+'/人':'人均待确认',p.over?'超过预算':'',p.rating?p.rating+' 分':'评分未知',p.floor,p.hours?'今日 '+p.hours:'时段待确认',p.open===true?'当前营业时段内':p.open===false?'当前营业时段外':'']
 return items.filter(Boolean).join(' · ')
}
function selected(r){
 const p=r.place
 if(p.shops)return p.shops[r.chosen||0]
 if(r.quote==null)return p
 const hours=pool()?Number(val('hours')):null
 const cost=manualCost(r.quote,hours)
 const manual=hours?'自填台费 ¥'+r.quote+'/小时 × '+hours+' 小时，两人平摊':'自填人均'
 return {...p,manual,cost,value:worth(cost,p.rating,Number(val('budget'))),over:+val('budget')>0&&cost>+val('budget')}
}
function autoShop(r){
 if(!r.place.shops||r.pinned)return
 const stores=r.place.shops
 const choices=stores.map((s,i)=>({s,i})).filter(({s})=>s.shared===stores[0].shared&&s.kind===stores[0].kind)
 if(val('sort')==='人均更低')choices.sort((a,b)=>(a.s.cost??1e7)-(b.s.cost??1e7))
 if(val('sort')==='性价比优先')choices.sort((a,b)=>(b.s.value??-1)-(a.s.value??-1))
 r.chosen=choices[0].i
}
function quoteBox(r){
 const p=selected(r)
 return `<p>${esc(info(p))}</p>${p.phone?'<p>电话 '+esc(p.phone)+'</p>':''}
 ${pool()?'<p>台费与空桌请向球厅确认</p>':''}
 <details class="quote"><summary>${p.manual?'修改自填价格':pool()?'录入这家的台费，按 '+val('hours')+' 小时比价':'录入已知人均，参与比价'} ${icon('down')}</summary>
 <label>${pool()?'元 / 桌 / 小时':'元 / 人'}<input type="number" min="0" step="0.01" max="50000" value="${r.quote??''}" placeholder="留空恢复"></label>
 <button data-set class="detail">更新比价</button><p>只保留在本次结果。自填价格优先于地图参考价。</p></details>`
}
const walking=r=>r.trips.reduce((n,t)=>n+(t.mode==='metro'?(t.walkMeters??1e7):0),0)
function sortBy(v){
 $('#order').value=$('#sort').value=v
 if(session)renderResults()
}
$('#sort').onchange=()=>sortBy(val('sort'))
function compare(a,b){
 const left=selected(a),right=selected(b)
 switch(val('sort')){
  case '热门优先':return a.hotScore-b.hotScore
  case '性价比优先':return (right.value??-1)-(left.value??-1)
  case '人均更低':return (left.cost??1e7)-(right.cost??1e7)
  case '时间差最小':return a.gap-b.gap
  case '更快碰面':return a.max-b.max
  case '少走路':return walking(a)-walking(b)
  default:return 0
 }
}
function renderResults(){
 session.results.forEach(autoShop)
 shown=session.results.slice().sort((a,b)=>Number(!!selected(a).over)-Number(!!selected(b).over)||compare(a,b)||a.score-b.score)
 $('#count').textContent=shown.length+' 处'
 report()
 if(!shown.length){
  const tips=!session.checked?'该区域没有找到符合条件的地点。可以换个活动关键词，或检查最低评分、预算和营业时间。':!session.matched?'未匹配到符合条件的餐厅。试试把同店满足改成各有选择，或允许商场周边餐厅。':'检查上方排除原因。可放宽时间差和出站步行上限，或改用自动接驳、打车。'
  $('#cards').innerHTML=`<div class="intro"><h3>没有符合全部条件的地点</h3><p>${tips}</p><button class="detail" id="edit">调整条件 ${icon('arrow')}</button></div>`
  $('#edit').onclick=()=>$('#prefs').scrollIntoView()
  return
 }
 $('#cards').innerHTML=shown.map(({place:p,trips},i)=>{
  const match=!p.shops?'':!val('a')&&!val('b')?'可选餐厅':!p.covered?'满足部分偏好':p.common?'有店符合全部偏好':'各有选择'
  const why=[...(p.popularity?.labels||[]).slice(0,2),p.large?'大商场特征':null,...p.why.filter(x=>!['购物中心分类','有室内地图'].includes(x)),p.target?'以入口为终点':null,match].filter(Boolean)
  const caution=referenceOnly(),over=selected(shown[i]).over
  return `<article data-id="${i}">
   <div class="overview">
    <div class="row"><span class="number">${over?'超预算 · 保留供比较':i?'备选 '+(i+1):icon('star')+(caution?'用时参考':'首选')}</span>
     <span class="gap ${caution||Math.abs(minutes(trips[0])-minutes(trips[1]))>5?'late':''}">${icon('clock')}${caution?'常规用时差 '+Math.abs(minutes(trips[0])-minutes(trips[1]))+' 分钟':gap(trips)}</span></div>
    <h3>${esc(p.name)}</h3>
    <p class="location">${icon('pin')}${esc(p.address)}</p>
    <div class="why">${why.map(w=>'<span>'+esc(w)+'</span>').join('')}</div>
    <div class="journeys">${trips.map((t,j)=>`<section class="p${j}"><div>${badge(j)} <strong>${minutes(t)}</strong> 分钟 <small>${arrival(t)}</small></div>
     <p>${t.mode==='taxi'?'打车 · 含 7 分钟预留':t.access+'到站 · '+(t.transfers?'换乘 '+t.transfers+' 次':'无需换乘')}</p>
     <p>${esc(t.traffic?.label||t.last.station+' · '+t.last.label)}</p>${val('sort')==='少走路'&&t.mode==='metro'?'<p>全程步行 '+(t.walkMeters==null?'未知':t.walkMeters+' 米')+'</p>':''}</section>`).join('')}</div>
   </div>
   <div class="extras">${p.shops?shopList(p,shown[i]):quoteBox(shown[i])}</div>
   <div class="actions">${mapLink(p)}<button class="detail" data-route>双方路线与分享 ${icon('arrow')}</button></div>
  </article>`
 }).join('')
}
function shopList(p,r){
 const choice=r.chosen||0
 const list=p.shops.map((s,j)=>{
  const match=s.matched.map((v,k)=>v.length?'AB'[k]+' · '+v.join(' / '):'').filter(Boolean)
  return `<div class="store ${choice===j?'chosen':''}">
   <button data-shop="${j}" aria-pressed="${choice===j}"><span class="radio">${choice===j?icon('check'):''}</span>
   <span><b>${esc(s.name)}</b><small>${esc([s.kind,...match].join('  ·  '))}</small>
   <small>${esc(info(s))}</small></span></button>
   ${choice===j?`<p>${esc(s.reason)} · ${esc(s.address)} ${s.phone?' · '+esc(s.phone):''} ${mapLink(s)}</p>`:''}
  </div>`
 })
 return `<div class="row"><b>选一家写进计划</b><small>${p.shops.length} 家可选</small></div>`+list[choice]+(list.length>1?`<details><summary>换一家 · 查看另外 ${list.length-1} 家 ${icon('down')}</summary>${list.filter((s,j)=>j!==choice).join('')}</details>`:'')
}
$('#cards').onclick=e=>{
 const card=e.target.closest('article')
 if(!card)return
 const r=shown[+card.dataset.id]
 if(e.target.closest('[data-set]')){
  const input=card.querySelector('.quote input')
  if(!input.reportValidity())return
  r.quote=input.value===''?null:+input.value
  sortBy('性价比优先')
  document.querySelectorAll('article')[shown.indexOf(r)].scrollIntoView({block:'nearest'})
  notice('已按性价比重新排序')
  return
 }
 const btn=e.target.closest('[data-shop]')
 if(btn){
  r.chosen=+btn.dataset.shop;r.pinned=true
  if(['人均更低','性价比优先'].includes(val('sort'))){
   renderResults()
   document.querySelectorAll('article')[shown.indexOf(r)].scrollIntoView({block:'nearest'})
  }else card.querySelector('.extras').innerHTML=shopList(r.place,r)
  return
 }
 if(e.target.closest('[data-route]'))details(r)
}
function details(r){
 const {place:p,trips}=r,s=selected(r)
 const header=(sample?'模拟数据 · ':'')+serviceCaution(session.time,people)+(referenceOnly()?'':clock(session.time)+' 同时出发 · '+gap(trips))
 const meeting=(p.target?'入口 · ':'')+p.address
 const store=p.shops?s.name+' · '+s.kind+' · '+s.address+' '+(s.phone||''):s.phone||''
 const plan=[sample?'【模拟数据，仅供演示】':'',p.name+' '+meeting,sample?'':pinUrl(p),store,p.shops&&!sample?pinUrl(s):'',info(s),header].filter(Boolean)
 const legs=trips.map((t,i)=>{
  const summary=(t.mode==='metro'?t.access+'到站 + 地铁':'打车')+' · 约 '+minutes(t)+' 分钟'+(t.mode==='metro'&&referenceOnly()?'（常规用时）':'，预计 '+arrival(t)+'达')
  plan.push('AB'[i]+' '+people[i].point.name+'\n'+summary+'\n'+t.steps.join(' → '))
  return `<section class="leg p${i}"><h3>${badge(i)}${esc(people[i].point.name)}</h3><strong>${summary}</strong>
   <ol>${t.steps.map(x=>'<li>'+esc(x)+'</li>').join('')}</ol>
   ${t.last?.source?`<a target="_blank" rel="noopener noreferrer" href="${esc(t.last.source)}">查看车站连通依据</a>`:''}</section>`
 }).join('')
 const note='行程算到同一'+(p.shops?'商场或街区参考点，不含到店、找楼层或排队时间。':p.target?'入口。':'地点坐标。')+'路况、车次、营业时间和价格请出发前核对。'
 plan.push(note)
 show(p.name,`<p class="address">${icon('pin')}${esc(meeting)}</p><p class="hint">${esc(store)} ${esc(info(s))}</p><div class="highlight">${header}</div>${legs}
 <p class="hint">${note} 复制内容含双方出发地。</p><button class="primary" id="copy">${icon('copy')}复制见面计划</button>`)
 const copy=$('#copy')
 copy.onclick=async()=>{
  const value=plan.join('\n\n')
  try{await navigator.clipboard.writeText(value);copy.textContent='已复制'}
  catch{const box=document.createElement('textarea');box.value=value;copy.replaceWith(box);box.select()}
 }
}
$('#help').onclick=()=>show('怎么找到适合两人的地点',`<div class="help">
<h3>先选城市，再核对两个地址</h3><p>支持同城跨区县。搜索地点和规划会将关键词与坐标发给高德，消耗你的接口配额。修改条件不会自动查询。排序只比较本轮结果。</p>
<h3>口味和活动怎么选</h3><p>分别点 A、B 的输入框再点口味，也能手填。留空代表不限。选择「同一家店都满足」时，要求一家店同时符合两人的要求。「各有选择」可能需要二选一。商场默认只看有归属依据的店，街区按周边查找。大商场参考分类、名称、室内地图和查到的餐饮数量，未核实实际面积。</p>
<p>公园、台球和更多活动直接以场馆为目的地。预算只比较地点参考人均，不含交通。价格未知默认保留，台费试算单独计算。营业时间是查询时的参考信息，不能保证到达时仍营业。</p>
<h3>怎样比较路线和性价比</h3><p>从周边和全市搜索结果中预选至多 12 处，最多给 8 处算双人路线。热门优先会给城市地标、品牌商场、搜索靠前和评分较高的场馆加分，仍会考虑路程和时间差。切换综合推荐可去掉这项加分。综合推荐兼顾较长一方的用时、时间差、换乘和活动匹配程度。不保证覆盖全城。性价比按所选店或场馆的参考人均和评分比较，价格最多占 55 分，评分最多占 45 分，缺项不加分。都未知时按综合推荐排。</p>
<p>自动接驳在出站超过 600 米或超出步行上限时尝试骑行，取还车每段预留 2 分钟。直达需要车站与商场连通证据，室内仍需步行。打车预留等车 5 分钟和下车步行 2 分钟，有路况的路段可能只覆盖部分行程。地铁不监测实时车次，夜间要核实首末班。</p></div>`)
for(const [id,values] of [['maxTime',[20,30,45,60,90,120]],['gapLimit',[5,10,15,20,30]]]){
 $('#'+id).innerHTML='<option value="0">不限</option>'+values.map(n=>`<option value="${n}">${n} 分钟</option>`).join('')
}
$('#sort').innerHTML=$('#order').innerHTML
reset()
function refreshConfig(){
 post('status').then(c=>{config=c;connection()}).catch(e=>{$('#note').textContent=errorText(e)})
}
window.addEventListener('focus',refreshConfig)
refreshConfig()
