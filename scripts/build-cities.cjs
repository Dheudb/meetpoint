// Names and administrative codes derived from modood/Administrative-divisions-of-China.
const fs=require('node:fs')
const u='https://raw.githubusercontent.com/modood/Administrative-divisions-of-China/master/dist/'
async function build(){
 const [ps,cs,areas]=await Promise.all(['provinces','cities','areas'].map(async name=>{
  const r=await fetch(u+name+'.json')
  if(!r.ok)throw Error('City list download failed')
  return r.json()
 }))
 const cities=[]
 for(const province of ps){
  const {code,name}=province
  if(['11','12','31','50'].includes(code)){
   cities.push({id:code+'0000',name,province:name})
   continue
  }
  for(const city of cs.filter(c=>c.provinceCode===code)){
   if(city.code.endsWith('90')){
    for(const a of areas.filter(a=>a.cityCode===city.code))cities.push({id:a.code,name:a.name,province:name})
   }else{
    const aliases=areas.filter(a=>a.cityCode===city.code && a.name.endsWith('市')).map(a=>a.name)
    cities.push({id:city.code+'00',name:city.name,province:name,...(aliases.length?{aliases}:{})})
   }
  }
 }
 for(const [id,name] of [['810000','香港特别行政区'],['820000','澳门特别行政区']])cities.push({id,name,province:name})
 if(cities.length<360||new Set(cities.map(c=>c.id)).size!==cities.length)throw Error('Incomplete dataset')
 fs.writeFileSync(require('node:path').join(__dirname,'../data/cities.json'),JSON.stringify(cities,null,1))
 console.log(cities.length)
}
build()
