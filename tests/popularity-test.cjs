'use strict'
const assert=require('node:assert/strict')
const {plan}=require('../src/live-planner.cjs')
const {setup}=require('../src/sample.cjs')
const {evidence}=require('../src/popularity.cjs')
const {venue}=require('../src/dining.cjs')

const point=(name,location,id)=>({name,id,location,typecode:'060101',adcode:'310101',citycode:'021',address:'示例路1号'})
const nearby=Array.from({length:23},(_,i)=>point('街坊购物中心'+i, (121.452+i*.0012).toFixed(6)+',31.215000','s'+i))
const landmark={...point('上海环球港','121.418000,31.232000','big'),indoor:{indoor_map:'1'}}
const invalid={...point('北京万象城','121.460000,31.215000','out'),adcode:'110101'}
const far=point('太远的购物中心','121.900000,31.210000','far')
function fake({seconds=2100,price=88,targetOnly=false}={}){
 const calls=[]
 const api=async(path,args)=>{
  calls.push([path,args])
  if(path==='v5/place/text'){
   assert.equal(args.city_limit,'true')
   assert.equal(args.region,'310000')
   if(args.keywords==='购物中心')return {pois:targetOnly?[]:[landmark,invalid,far,landmark]}
   if(args.keywords==='来福士广场'&&targetOnly)return {pois:[{...landmark,name:'来福士广场'}]}
   return {pois:[]}
  }
  if(path==='v5/place/around'){
   if(args.types!=='050000')return {pois:nearby}
   const loc=args.location,m=[...nearby,landmark].find(x=>x.location===loc)
   assert.ok(m,'out-of-city or distant hit reached restaurant search')
   return {pois:[{...point('测试火锅',loc,'food'+m.id),typecode:'050000',parent:m.id,business:{cost:m.id==='big'?price:50}}]}
  }
  if(path.endsWith('/driving'))return {route:{paths:[{cost:{duration:args.destination===landmark.location?seconds:1500},distance:5000,steps:[{tmcs:[{tmc_distance:5000,tmc_status:'畅通'}]}]}]}}
  throw Error(path)
 }
 api.calls=calls
 return api
}
async function verify(){
 const req=setup({a:'火锅',budget:100},{mode:'taxi'})
 const api=fake()
 const r=await plan(api,req)
 assert.equal(r.checked,12)
 assert.equal(r.routed,8)
 assert.equal(r.results.length,8)
 assert.equal(r.results[0].place.id,'big')
 assert.equal(r.results[0].trips[0].seconds,2100+420)
 assert.ok(r.results[0].score>r.results[1].score,'plain ranking still prefers the closer option')
 assert.ok(r.results[0].place.popularity.labels.includes('同城搜索前 5'))
 assert.equal(r.results.filter(v=>v.place.id==='big').length,1)
 assert.equal(api.calls.filter(([k])=>k.endsWith('driving')).length,16)
 const targeted=await plan(fake({seconds:1650,targetOnly:true}),req)
 assert.equal(targeted.results[0].place.name,'来福士广场')
 assert.equal(targeted.results[0].place.cityRank,undefined)
 assert.ok(!(await plan(fake({price:120}),req)).results.some(v=>v.place.id==='big'))
 assert.ok(!(await plan(fake({seconds:2400}),setup({maxTime:45},{mode:'taxi'}))).results.some(v=>v.place.id==='big'))
 assert.notEqual((await plan(fake({seconds:3900}),req)).results[0].place.id,'big')
 const generic=venue(nearby[0],nearby[0],'购物商场')
 assert.equal(generic.keyName,false)
 assert.equal(venue(nearby[0],{...nearby[0],name:'五金城'},'购物商场'),null)
 const park={name:'森林公园',tag:'公园',city:'320500',cityRank:3}
 assert.ok(evidence(park,{}).points>evidence({...park,name:'街角口袋公园'},{}).points)
 const pool={name:'市中心台球馆',tag:'台球',city:'320500',rating:4.8,cityRank:4}
 assert.ok(evidence(pool,{}).points>evidence({...pool,rating:null,cityRank:undefined},{}).points)
 console.log('PASS: citywide discovery, reserved popular candidates, route tradeoff, distance, cost/time limits, parks and sports')
}
verify().catch(e=>{console.error(e);process.exitCode=1})
