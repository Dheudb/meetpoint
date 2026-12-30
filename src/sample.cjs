'use strict'
// Opt-in UI walkthrough, fixed fictional points and routes, no network access.
const a='121.500000,31.290000',b='121.430000,31.140000'
const malls=['121.473000,31.220000','121.480000,31.210000','121.460000,31.210000']
const cities={'310000':['310101','021'],'110000':['110101','010']}
function poi(name,location=malls[0],code='060101',city='310000'){
 const [adcode,citycode]=cities[city]||[city,'021']
 return {name:'模拟 · '+name,location,address:'示例路18号',adcode,citycode,typecode:code}
}
function rail(i,seconds){
 const line=(name,from,to)=>({buslines:[{name,type:'地铁线路',departure_stop:{name:from},arrival_stop:{name:to,location:'121.474000,31.221000'}}]})
 return {cost:{duration:seconds},segments:[
  {walking:{duration:'300',distance:'400',destination:'121.501000,31.289900'},bus:line('地铁1号线','大学路','中心广场')},
  {walking:{duration:'120',distance:'170'},bus:line('地铁2号线','中心广场',i?'公园路':'人民广场'),exit:{name:'5号口',location:'121.474000,31.220000'}},
  {bus:{buslines:[]},walking:{duration:i?700:260,distance:i?900:350,origin:'121.475000,31.220000'}}
 ]}
}
function mock({bike=true}={}){
 const calls=[]
 const api=async(path,x)=>{
  calls.push([path,x])
  const k=x.keywords||''
  if(path==='v5/place/text'&&x.show_fields)return {pois:[]}
  if(path==='v5/place/text')return {pois:[poi(k,/华东|梅陇/.test(k)?b:a,'14',x.region)]}
  if(path==='v3/geocode/geo')return {geocodes:[]}
  if(path==='v5/place/around'){
   const i=malls.indexOf(x.location)
   if(x.types==='050000')return {pois:['自助烤肉火锅','潮汕牛肉火锅','韩式烤肉','食堂日料','附近火锅'].map((name,j)=>({
    ...poi(name,x.location,'050100',x.region),type:'餐饮;餐厅',parent:j===4?'other':'m'+i,id:'s'+i+j,
    indoor:{truefloor:'L'+(j+1)},business:{rating:j===0?'4.7':'4.2',cost:[98,66,78,69,40][j]+i*10,opentime_today:'10:00-22:00'}
   }))}
   if(x.types?.startsWith('06'))return {pois:malls.map((l,j)=>({...poi(['来福士广场','万象城','邻里百货'][j],l,j===2?'060102':'060101',x.region),id:'m'+j,indoor:{indoor_map:j===2?'0':'1'}}))}
   if(k==='桌球')return {pois:[]}
   const list=malls.map((l,j)=>({...poi(['星河','花溪','月光'][j]+k,l,'公园'===k?'110101':'080000',x.region),business:{cost:j===2?'':j===1?'28':'55',rating:j===2?'':'4.6',opentime_today:'08:30-次日02:00'},navi:k==='公园'?{entr_location:'121.47'+(j+1)+'100,31.219000'}:{}}))
   return {pois:[...list,poi(k+'停车场'),{...poi(k),adcode:'320101'}]}
  }
  const i=Math.max(0,malls.indexOf(x.destination))
  const seconds=[1800,2160,2480][i]+(x.origin===a?0:[120,360,-480][i])
  if(path.endsWith('integrated'))return {route:{transits:[rail(i,seconds)]}}
  if(path.endsWith('bicycling'))return {route:{paths:bike?[{distance:770,cost:{duration:165}}]:[]}}
  if(path.endsWith('driving'))return {route:{paths:[{distance:8800,cost:{duration:seconds-520},steps:[{road_name:'示例大道',tmcs:[{tmc_distance:7110,tmc_status:'畅通'},{tmc_distance:550,tmc_status:'缓行'}]}]}]}}
  throw Error(path)
 }
 api.calls=calls
 return api
}
const setup=(dining={},travel={})=>({city:'310000',filter:dining.activity?'活动':'购物商场',people:[a,b].map(location=>({city:'310000',location,citycode:'021',mode:'metro',access:'步行',last:'自动',...travel})),dining})

async function example(body,planner){
 const input=setup(body.dining)
 if(!body.people||body.people.length!==2)throw new planner.PublicError('请设置两人行程。')
 input.people=input.people.map((p,i)=>{
  const {mode,last,access,walkLimit}=body.people[i]||{}
  return {...p,mode,last,access,walkLimit}
 })
 input.filter=body.filter
 const data=await planner.plan(mock(),input)
 return {...data,sample:true}
}
module.exports={example,setup,mock}
