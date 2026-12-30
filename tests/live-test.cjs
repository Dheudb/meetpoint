// Offline fixtures only, never imported by the production server.
'use strict'
const assert=require('node:assert/strict')
const {once}=require('node:events')
const {createServer}=require('../server.cjs')
const {plan,search,makeApi,metroOption,inCity,cityFor}=require('../src/live-planner.cjs')
const start='121.500000,31.290000',other='121.430000,31.140000'
const poi=(name,location)=>({name,location,address:'测试路1号',adcode:'310101',adname:'黄浦区',citycode:'021'})
const locations=['121.470000,31.220000','121.480000,31.210000','121.460000,31.210000']
const fixtures=locations.map((l,i)=>poi('模拟地点'+(i+1),l))
const rail={cost:{duration:'1800'},segments:[
 {walking:{duration:'540',distance:'650',destination:'121.499000,31.295000'},bus:{buslines:[{type:'地铁线路',name:'测试地铁18号线',departure_stop:{name:'甲站',location:'121.499000,31.295000'},arrival_stop:{name:'乙站'}}]}},
 {bus:{buslines:[]},walking:{duration:'200',distance:'260'}}
]}
const setup=(mode='taxi',access='步行')=>({city:'310000',filter:'全部',people:[start,other].map(location=>({location,mode,access,city:'310000',citycode:'021'}))})
function mock({jam=false,unknown=false}={}){
 const calls=[]
 const api=async(path,args)=>{
  calls.push([path,args])
  if(args.region==='110000'&&path.startsWith('v5/place/')){
   return {pois:[{name:'北京模拟地点',location:'116.395000,39.910000',adcode:'110101',citycode:'010',adname:'东城区'},
    {name:'北京另一地点',location:'116.365000,39.980000',adcode:'110108',citycode:'010',adname:'海淀区'},
    {name:'相邻城市',location:'117.190000,39.100000',adcode:'120101',citycode:'022'}]}
  }
  if(path==='v5/place/text')return {pois:[poi('模拟 · '+args.keywords,/华东|梅陇/.test(args.keywords)?other:start),{...poi('非上海',start),adcode:320000}]}
  if(path==='v3/geocode/geo')return {geocodes:[{level:'门牌号',formatted_address:'上海市测试路1号',adcode:'310101',location:start},{level:'市',formatted_address:'上海市',adcode:'310000',location:other}]}
  if(path==='v5/place/around')return {pois:fixtures}
  if(path==='v5/direction/driving'){
   const index=locations.indexOf(args.destination)
   const blocked=jam && index===0 && args.origin===start
   return {route:{paths:[{distance:'8400',cost:{duration:String(blocked?4100:[1300,1500,1900][index])},steps:[{road_name:'模拟道路',tmcs:[{tmc_distance:'3900',tmc_status:unknown?'未知':blocked?'拥堵':'畅通'}]}]}]}}
  }
  if(path==='v5/direction/transit/integrated')return {route:{transits:[rail]}}
  if(path==='v5/direction/bicycling')return {route:{paths:[{distance:850,cost:{duration:'210'},steps:[{road_name:'骑行测试路'}]}]}}
  throw Error('Unexpected interface '+path)
 }
 api.calls=calls
 return api
}
async function verify(){
 const api=mock()
 assert.equal((await search(api,'测试路1号','310000')).length,2)
 await assert.rejects(search(api,' ','310000'),/请输入/)
 assert.ok(inCity('500230',cityFor('500000')))
 assert.ok(inCity('320583',cityFor('320500')))
 assert.ok(!inCity('320100',cityFor('320500')))
 assert.ok(!inCity('429005',cityFor('429004')))
 assert.ok(!inCity('440100',cityFor('440300')))
 assert.ok(inCity('650102',cityFor('650100')))
 assert.ok(inCity('540102',cityFor('540100')))
 const north=mock()
 const beijing=await search(north,'学校','110000')
 assert.equal(beijing.length,2)
 assert.ok(beijing.every(p=>p.city==='110000'))
 const bj=await plan(north,{city:'110000',filter:'购物商场',people:beijing.map(p=>({...p,access:'步行',mode:'metro'}))})
 assert.equal(bj.checked,2)
 assert.ok(bj.results.every(r=>r.place.city==='110000'))
 assert.ok(north.calls.filter(([k])=>k.endsWith('integrated')).every(([,a])=>a.city1==='010'&&a.city2==='010'))
 assert.ok(north.calls.filter(([k])=>k.startsWith('v5/place/')).every(([,a])=>a.region==='110000'&&a.city_limit==='true'))
 await assert.rejects(plan(north,{...setup(),people:[beijing[0],setup().people[1]]}),/同一座城市/)
 const initial=await plan(api,setup())
 assert.equal(initial.results[0].place.name,'模拟地点1')
 assert.equal(initial.results[0].trips[0].seconds,1720)
 assert.equal(initial.checked,3)
 assert.equal(api.calls.filter(([k])=>k.endsWith('driving')).length,6)
 assert.ok(api.calls.filter(([k])=>k.endsWith('driving')).every(([,v])=>v.strategy===45&&v.show_fields.includes('tmcs')))
 const busy=await plan(mock({jam:true}),setup())
 assert.equal(busy.results[0].place.name,'模拟地点2')
 assert.equal(busy.results[2].trips[0].traffic.blocked,3900)
 assert.equal((await plan(mock({unknown:true}),setup())).results.length,0)
 const mix=setup('metro','骑行')
 mix.people[1].mode='taxi'
 const live=await plan(api,mix)
 assert.equal(live.results[0].trips[0].seconds,1800-540+210+120)
 assert.equal(api.calls.filter(([k])=>k.endsWith('bicycling')).length,1)
 assert.ok(!live.results[0].trips[0].steps.join('').includes('650 米'))
 assert.equal((await plan(mock(),setup('metro'))).results[0].trips[0].seconds,1800)
 assert.equal(metroOption({duration:200,segments:[{bus:{buslines:[{name:'公交车',type:'普通公交'}]}}]}),null)
 await assert.rejects(plan(api,{people:[]}),/两位/)
 const controller=new AbortController()
 const fakeKey='TEST-EXAMPLE-12345678'
 const rejected=makeApi(fakeKey,controller.signal,async()=>{},async()=>({ok:true,json:async()=>({status:'0',infocode:'10001',info:fakeKey})}))
 await assert.rejects(rejected('v5/place/text',{}),e=>e.message.includes('10001')&&!e.message.includes(fakeKey))
 const server=createServer({readKey:()=>'',apiFactory:()=>mock()})
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 try{
  const base='http://127.0.0.1:'+server.address().port
  const send=(name,obj={},origin=base)=>fetch(base+'/api/'+name,{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(obj)})
  for(const file of ['/.env','/server.cjs','/live-test.cjs'])assert.equal((await fetch(base+file)).status,404)
  assert.equal((await send('plan',mix)).status,428)
  assert.equal((await send('connect',{key:fakeKey},'https://example.org')).status,403)
  assert.equal((await send('connect',{key:fakeKey})).status,200)
  const find=async(query,city)=>(await (await send('search',{query,city})).json()).items
  const a=await find('复旦大学','310000'),b=await find('华东理工','310000'),c=await find('北京大学','110000')
  assert.equal(a.length,2)
  assert.equal((await send('plan',mix)).status,400)
  mix.people[0].ref=a[0].ref
  mix.people[1].ref=c[0].ref
  assert.match((await (await send('plan',mix)).json()).error,/位置已变更/)
  mix.people[1].location=c[0].location
  assert.match((await (await send('plan',mix)).json()).error,/同一座城市/)
  mix.people[1].ref=b[0].ref
  mix.people[1].location=b[0].location
  assert.equal((await send('plan',{...mix,city:'110000'})).status,400)
  const data=await (await send('plan',mix)).json()
  assert.equal(data.results.length,3)
  assert.ok(!JSON.stringify(data).includes(fakeKey))
  await send('remove')
  assert.equal((await (await send('status')).json()).ready,false)
 }finally{server.close()}
 console.log('PASS: city filters, cross-city rejection, confirmed locations, search, route changes, traffic, exclusions, bike, metro, invalid input, API errors, loopback server and key isolation')
}
if(process.argv.includes('--preview')){
 const s=createServer({readKey:()=>'fixture',apiFactory:()=>mock({jam:true})})
 s.listen(8372,'127.0.0.1',()=>console.log('Fixtures only: 8372'))
 setTimeout(()=>s.close(),240000).unref()
}else verify().catch(e=>{console.error(e);process.exitCode=1})
