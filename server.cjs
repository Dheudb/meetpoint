'use strict'
const http=require('node:http')
const fs=require('node:fs')
const path=require('node:path')
const {setTimeout:delay}=require('node:timers/promises')
const {makeApi,PublicError}=require('./src/live-planner.cjs')
function planner(){
 if(process.argv.includes('--dev')){
  for(const file of ['./src/live-planner.cjs','./src/dining.cjs','./src/links.cjs','./src/popularity.cjs']){
   try{delete require.cache[require.resolve(file)]}catch{}
  }
 }
 return require('./src/live-planner.cjs')
}
const host='127.0.0.1'
const port=8373
const {randomUUID}=require('node:crypto')
const assets=new Map([
 ...['index.html','app.js','dining-ui.js','style.css','shared.js','live.css','dining.css','logo.svg','skyline.svg',
     'offline/index.html','offline/metro.js','offline/places.js','offline/planner.js','offline/art.js','offline/ui.js']
    .map(name=>['/'+name,'public/'+name]),
 ['/','public/index.html'],['/dining.html','public/index.html'],['/live.html','public/index.html'],
 ['/cities.json','data/cities.json']
])
const mimes={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json'}
function configuredKey(){
 let raw=''
 try{raw=fs.readFileSync(path.join(__dirname,'.env'),'utf8')}catch{}
 return (process.env.AMAP_WEB_KEY||raw.match(/^\s*AMAP_WEB_KEY\s*=\s*["']?([\w-]+)/m)?.[1]||'').trim()
}
function createServer({readKey=configuredKey,apiFactory=makeApi}={}){
 let temporary='',next=0,busy=false
 // Only server-verified place selections may be used for routing. Never trust
 // coordinates or a reported city from the browser alone.
 const selections=new Map()
 const remember=item=>{
  const ref=randomUUID()
  selections.set(ref,{location:item.location,city:item.city,citycode:item.citycode,until:Date.now()+3600000})
  if(selections.size>512)selections.delete(selections.keys().next().value)
  return {...item,ref}
 }
 const prune=setInterval(()=>{for(const [ref,item] of selections)if(item.until<Date.now())selections.delete(ref)},60000)
 prune.unref()
 const throttle=async signal=>{
  const start=Math.max(Date.now(),next)
  next=start+345
  await delay(start-Date.now(),null,{signal})
 }
 const server=http.createServer(async(req,res)=>{
  const current=planner()
  const ctl=new AbortController()
  const local=host+':'+res.socket.localPort
  const signal=AbortSignal.any([ctl.signal,AbortSignal.timeout(90000)])
  res.once('close',()=>ctl.abort())
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Content-Security-Policy',"default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; object-src 'none'")
  function json(status,data){
   if(!res.writableEnded && !res.destroyed){
    res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'})
    res.end(JSON.stringify(data))
   }
  }
  try{
   if(req.headers.host!==local)return json(403,{error:'请使用本机启动地址。'})
   if(req.method==='GET'){
    const file=assets.get(req.url)
    if(!file)return json(404,{error:'没有找到该页面。'})
    const content=fs.readFileSync(path.join(__dirname,file))
    res.writeHead(200,{'Content-Type':mimes[path.extname(file)]+'; charset=utf-8'})
    return res.end(content)
   }
   if(req.method!=='POST'||req.headers.origin!=='http://'+local||req.headers['content-type']!=='application/json')return json(403,{error:'请从本机页面发起请求。'})
   const pieces=[]
   let length=0
   for await(const chunk of req){
    length+=chunk.length
    if(length>4096)return json(413,{error:'请求过长。'})
    pieces.push(chunk)
   }
   let body
   try{body=JSON.parse(Buffer.concat(pieces))}catch{return json(400,{error:'输入格式错误。'})}
   const key=temporary||readKey()
   if(req.url==='/api/status')return json(200,{ready:!!key,temporary:!!temporary,national:true,dining:true})
   if(req.url==='/api/remove'){temporary='';return json(200,{ready:!!readKey()})}
   if(req.url==='/api/connect'){
    const value=String(body?.key||'').trim()
    if(!/^[a-zA-Z0-9_-]{16,100}$/.test(value))throw new PublicError('请检查 Web 服务 Key 格式。')
    const api=apiFactory(value,signal,throttle)
    await api('v5/place/text',{keywords:'人民广场',region:'310000',city_limit:'true',page_size:1})
    temporary=value
    return json(200,{ready:true})
   }
   if(req.url==='/api/sample')return json(200,await require('./src/sample.cjs').example(body,current))
   if(!key)return json(428,{error:'需要配置高德 Web 服务 Key，请点击「地图设置」。'})
   const api=apiFactory(key,signal,throttle)
   if(req.url==='/api/search')return json(200,{items:(await current.search(api,body?.query,body?.city)).map(remember)})
   if(req.url==='/api/plan'){
    if(busy)return json(409,{error:'正在查询，请稍候再试。'})
    if(!Array.isArray(body?.people)||body.people.length!==2)throw new PublicError('请先选择两人的出发地。')
    const people=body.people.map(p=>{
     const item=selections.get(p?.ref)
     if(!item||item.until<Date.now())throw new PublicError('地点未确认或已过期，请重新搜索并确认出发地。')
     if(p.location&&item.location!==p.location)throw new PublicError('位置已变更，请重新确认。')
     return {...item,mode:p.mode,access:p.access,last:p.last,walkLimit:p.walkLimit}
    })
    busy=true
    try{return json(200,await current.plan(api,{people,filter:body.filter,city:body.city,dining:body.dining}))}finally{busy=false}
   }
   return json(404,{error:'接口不存在。'})
  }catch(e){
   json(400,{error:signal.aborted?'查询超时，请稍后重试。':e instanceof PublicError||e instanceof current.PublicError?e.message:'查询未完成，请检查输入后重试。'})
  }finally{ctl.abort()}
 })
 server.once('close',()=>clearInterval(prune))
 return server
}
function openPage(address){
 const child=require('node:child_process').spawn('explorer.exe',[address],{windowsHide:true,stdio:'ignore'})
 child.on('error',()=>console.log('Open '+address+' in your browser.'))
}
if(require.main===module){
 const server=createServer()
 server.on('error',e=>{
  if(e.code==='EADDRINUSE'&&process.argv.includes('--open')){
   const addr='http://'+host+':'+port
   fetch(addr+'/api/status',{method:'POST',headers:{origin:addr,'Content-Type':'application/json'},body:'{}',redirect:'error',signal:AbortSignal.timeout(3000)})
    .then(r=>r.json()).then(data=>{
     if(!data.dining)throw Error()
     openPage(addr+'/')
    }).catch(()=>{console.error('Port is busy. Close the old program before restarting.');process.exitCode=1})
   return
  }
  console.error(e.code==='EADDRINUSE'?'Service already running? Open http://127.0.0.1:8373/':'Unable to start local service.')
  process.exitCode=1
 })
 server.listen(port,host,()=>{
  const address='http://'+host+':'+port+'/'
  console.log('Meet  '+address+'   Ctrl+C to stop')
  if(process.argv.includes('--open')&&process.platform==='win32'){
   openPage(address)
  }
 })
}
module.exports={createServer,configuredKey}
