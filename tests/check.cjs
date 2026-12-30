const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
process.chdir(require('node:path').join(__dirname,'../public/offline'))
const {planner:p,places,METRO}=vm.runInNewContext(['metro','places','planner'].map(f=>fs.readFileSync(f+'.js','utf8')).join('\n')+';({planner,places,METRO})')
const people=p.initial()
const list=p.rank(people,1080)
for(const {place,trips,gap,score} of list.slice(0,8))console.log(place.name,score,gap,...trips.map(t=>[t.total,...t.parts.map(k=>k.line||k.station)]))
for(const o of p.origins)assert.ok(p.at[o.station],o.name)
for(const place of places)for(const [s] of place.entries)assert.ok(p.at[s],s)
assert.equal(p.path('宜山路','上海体育馆')[0].stops.length,2)
assert.equal(p.path('紫藤路','上海动物园').length,3)
assert.equal(p.clock(1475),'次日 00:35')
assert.equal(p.rank([...people].reverse(),1080)[0].place,list[0].place)
assert.equal(p.rank([people[0],people[0]],1080)[0].gap,0)
assert.ok(p.rank(people,1080,'美式').every(x=>x.place.tag.includes('美式')))
for(const origin of p.origins){
 const a={...people[0],origin,minutes:origin.walk}
 const b={...people[1],mode:'taxi'}
 const ranked=p.rank([a,b],1080,'全部','时间差最小')
 ranked.forEach(({trips:[m,t],gap},i)=>{
  assert.ok(m.total>0 && t.total>0 && Number.isFinite(gap))
  if(i)assert.ok(gap>=ranked[i-1].gap)
  let current=origin.station
  for(const part of m.parts){
   if(part.kind==='ride'){
    assert.equal(part.stops[0],current)
    current=part.stops.at(-1)
   }else assert.equal(part.station,current)
  }
  assert.equal(m.end,current)
 })
}
console.log('OK',Object.keys(METRO.stations).length,p.origins.length,places.length)
assert.equal(list[0].place.name,'来福士广场')
assert.equal(list[0].trips[0].total,49)
assert.equal(list[0].trips[1].total,49)
const bike={...people[0],access:'骑行',minutes:p.approach(people[0].origin,'骑行')}
const car={...people[1],mode:'taxi'}
const mixed=p.rank([bike,car],1080,'美式')[0]
assert.equal(mixed.place.name,'上海新天地')
assert.equal(mixed.gap,3)
assert.equal(mixed.trips[0].total,47)
assert.equal(mixed.trips[1].total,44)
assert.ok(p.rank([bike,car],900,'美式').find(r=>r.place===mixed.place).trips[1].total<44)
for(const a of [people[0],bike,{...people[0],mode:'taxi'}]){
 for(const b of [people[1],{...people[1],access:'骑行',minutes:7},car]){
  const fast=p.rank([a,b],1080,'全部','更快碰面')
  assert.ok(fast.every((v,i)=>i===0||v.max>=fast[i-1].max))
  assert.ok(fast.every(r=>r.gap===Math.abs(r.trips[0].total-r.trips[1].total)))
 }
}
const file=fs.readFileSync('../../碰个面.html','utf8').replace(/\r\n/g,'\n')
for(const script of file.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(script[1])
for(const source of ['metro.js','places.js','planner.js','ui.js','art.js','../style.css','../shared.js'])assert.ok(file.includes(fs.readFileSync(source,'utf8').replace(/\r\n/g,'\n').trim()))
console.log('OK defaults, mixed, rush hour, modes, portable file')
