'use strict'
// These are query hints only. Never turn a name into a result without a
// matching same-city POI, the requested shop(s), and two viable journeys.
const hints={
 '310000':{
  '购物商场':['来福士广场','静安大悦城','环贸iapm','美罗城','环球港','北外滩来福士','正大广场','世纪汇广场','合生汇'],
  '特色街区':['南京路步行街','上海新天地','田子坊'],
  '美食街':['吴江路美食街','云南南路美食街'],
  '公园':['世纪公园','共青森林公园','中山公园','静安公园','复兴公园']
 },
 '110000':{'购物商场':['朝阳大悦城','西红门荟聚','北京apm','三里屯太古里'],'公园':['北海公园','朝阳公园']},
 '330100':{'购物商场':['杭州中心','湖滨银泰in77']},
 '440100':{'购物商场':['天河城','正佳广场','天环广场']},
 '440300':{'购物商场':['深圳万象城','壹方城','万象天地']},
 '510100':{'购物商场':['成都太古里','成都IFS']},
 '320100':{'购物商场':['德基广场','南京新百']}
}
const clean=name=>name.normalize('NFKC').replace(/[\s·-]/g,'').toLowerCase()
const matches=(name,hint)=>clean(name).includes(clean(hint))
function names(city,tag){return hints[city]?.[tag]||[]}

// Independent signals, not a visitor count or a claim about live footfall.
function evidence(p,prefs){
 const labels=[]
 let points=0
 function add(n,s){points+=n;labels.push(s)}
 const small=/口袋公园|袖珍公园|社区公园|街心公园|街角公园|社区商业|邻里中心|邻里广场/.test(p.name)
 if(names(p.city,p.tag).some(h=>matches(p.name,h)))add(40,'城市地标候选')
 else if(p.mall&&p.keyName)add(30,'品牌商场')
 if(p.cityRank<=5)add(32,'同城搜索前 5')
 else if(p.cityRank<=15)add(18,'同城搜索前 15')
 if(p.areaRank<=5)add(12,'周边综合排序前 5')
 if(p.mall){
  if(prefs.large&&p.center&&p.hasIndoor)add(16,'购物中心有室内地图')
  if(prefs.large&&p.density>=5)add(12,'场内餐饮集中')
  if(p.knownLink)add(8,'有车站连通资料')
 }else if(p.tag==='公园'&&/国家森林公园|森林公园|湿地公园|郊野公园/.test(p.name))add(18,'森林或湿地等公园')
 if(p.rating>=4.5)add(18,'地图评分 '+p.rating)
 else if(p.rating>=4)add(8,'地图评分 '+p.rating)
 if(small)points=Math.min(10,points)
 if(p.open===false)points=Math.min(10,points)
 return {points:Math.min(points,100),labels:labels.slice(0,3)}
}

// Keep room for well-known destinations before the expensive shop/route calls.
// Fill remaining places by proximity and balance. No mandatory minimum score.
function shortlist(list,limit,slots,rank){
 const sorted=list.slice().sort((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name))
 const featured=sorted.filter(p=>p.popularity?.points>=30).sort((a,b)=>
  (rank(a)-a.popularity.points*.09)-(rank(b)-b.popularity.points*.09)).slice(0,slots)
 return [...new Set([...featured,...sorted])].slice(0,limit)
}
module.exports={names,matches,evidence,shortlist}
