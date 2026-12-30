const stationLabel=name=>name.endsWith('站')?name:name+'站'
const planner = (() => {
 const {stations,routes} = METRO
 const nodes = [], at = {}
 const edge = (a,b,t,transfer=false) => {
   a.edges.push({to:b,t,transfer})
   b.edges.push({to:a,t,transfer})
 }
 // One node per pattern and station. Branch-to-branch trips must include a change.
 for (const [line,names,weights] of routes){
   const ring = names[0]===names.at(-1)
   let first,previous
   names.forEach((name,i)=>{
     const n=ring && i===names.length-1 ? first :
       {name,i,line,names,ring,edges:[],id:nodes.length}
     if(n!==first){
       nodes.push(n)
       for(const other of at[name]||[]){
         const penalty = other.line===line?5:
           ['南京西路','上海火车站','虹口足球场','娄山关路','宜山路'].includes(name)?10:7
         edge(n,other,penalty,true)
       }
       ;(at[name]??=[]).push(n)
     }
     if(!i)first=n
     else edge(previous,n,weights[i-1])
     previous=n
   })
 }
 const origins = campuses.map(([name,station,walk,aliases,x,y])=>({name,station,walk,aliases,xy:[x,y],campus:true}))
 for(const [station,[x,y,pinyin]] of Object.entries(stations)){
   origins.push({name:stationLabel(station)+'附近',station,walk:6,aliases:pinyin+' '+[...new Set(at[station].map(n=>n.line))].join(' '),xy:[x,y]})
 }
 const cache = new Map()
 function tree(station){
   if(cache.has(station))return cache.get(station)
   const cost=nodes.map(()=>Infinity), prev=[], queue=new Set(at[station])
   for(const n of queue)cost[n.id]=0
   while(queue.size){
     let u
     for(const v of queue)if(!u || cost[v.id]<cost[u.id])u=v
     queue.delete(u)
     for(const {to,t,transfer} of u.edges){
       const value=cost[u.id]+t
       if(value>=cost[to.id])continue
       cost[to.id]=value
       prev[to.id]={from:u,t,transfer}
       queue.add(to)
     }
   }
   const result={cost,prev}
   if(cache.size>=16)cache.delete(cache.keys().next().value)
   cache.set(station,result)
   return result
 }
 function path(station,dest){
   const {cost,prev}=tree(station)
   let n=at[dest].reduce((a,b)=>cost[a.id]<=cost[b.id]?a:b)
   if(!Number.isFinite(cost[n.id]))throw Error('未连通 '+station+' '+dest)
   const segments=[]
   while(prev[n.id]){
     const {from,t,transfer}=prev[n.id]
     if(transfer)segments.unshift({kind:'transfer',time:t,station:n.name})
     else if(segments[0]?.kind==='ride'){
       const part=segments[0]
       part.stops.unshift(from.name)
       part.time+=t
     }else {
       const forward=from.ring ? (from.i+1)%(from.names.length-1)===n.i : n.i>from.i
       segments.unshift({kind:'ride',line:n.line,time:t,stops:[from.name,n.name],
         direction:n.ring?n.name:forward?n.names.at(-1):n.names[0]})
     }
     n=from
   }
   return segments
 }
 function trip(person,place,departure){
   const {origin,mode,access,minutes}=person
   if(mode==='taxi'){
     const [x,y]=origin.xy, [stop,walk]=place.entries[0]
     const [u,v]=stations[stop]
     const km=Math.hypot((x-u)*95.3,(y-v)*111.2)
     const distance=Math.max(.5,km*1.32+(origin.campus?0:0.25)+walk*.045)
     const peak=departure>=450 && departure<570 || departure>=1020 && departure<1140
     const speed=peak?21:30
     const drive=Math.round(distance/speed*60)
     return {mode,total:5+drive+2,drive,peak,distance:distance.toFixed(1),transfers:0}
   }
   const trips=place.entries.map(([end,walk])=>{
     const parts=path(origin.station,end)
     const wait=parts.length?5:0
     const transfers=parts.filter(p=>p.kind==='transfer').length
     const total=Math.round(minutes+wait+walk+parts.reduce((s,p)=>s+p.time,0))
     return {mode,total,parts,end,walk,wait,access,minutes,transfers}
   })
   return trips.sort((a,b)=>a.total-b.total||a.transfers-b.transfers)[0]
 }
 function rank(people,departure,filter='全部',sort='综合推荐'){
   const list=places.filter(p=>filter==='全部'||p.tag.includes(filter)).map(place=>{
     const trips=people.map(p=>trip(p,place,departure))
     const [a,b]=trips.map(t=>t.total)
     const gap=Math.abs(a-b), max=Math.max(a,b)
     const score=max+gap*1.6+trips.reduce((s,t)=>s+t.transfers,0)*1.5
     return {place,trips,gap,max,score}
   })
   return list.sort((a,b)=>(sort==='时间差最小'?a.gap-b.gap:sort==='更快碰面'?a.max-b.max:0)||a.score-b.score||a.gap-b.gap||a.place.id-b.place.id)
 }
 const approach=(o,access)=>access==='步行'?o.walk:Math.ceil(.34*o.walk)+2
 const initial=()=>origins.slice(0,2).map(origin=>({origin,mode:'metro',access:'步行',minutes:origin.walk}))
 const clock=value=>(value>=1440?'次日 ':'')+String(Math.floor(value/60)%24).padStart(2,'0')+':'+String(value%60).padStart(2,'0')
 return {origins,initial,approach,rank,clock,path,at}
})()
