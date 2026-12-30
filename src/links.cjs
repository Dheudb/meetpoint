'use strict'
// Only match a documented station–mall pair, or explicit route/POI evidence.
const sources=[
 'https://www.meet-in-shanghai.net/cn/news/shop-without-leaving-the-subway-an-excellent-summer-escape-in-shanghai-434071/',
 'https://xinwen.bjd.com.cn/content/s672bf761e4b0a29cf60e53bb.html',
 'https://www.visitbeijing.com.cn/article/47QlyPy5QEN',
 'https://hznews.hangzhou.com.cn/chengshi/content/2024-04/02/content_8709948.htm',
 'https://gzw.gz.gov.cn/qy/qydt/content/post_9188848.html'
]
const links={
 '310000':[
  ['人民广场',/来福士广场|人民广场来福士/,'15号口',0],
  ['曲阜路',/静安大悦城|上海大悦城/,'站内通道',0],
  ['南京西路',/兴业太古汇/,'6号口',0],
  ['中山公园',/长宁来福士|龙之梦购物/,'商场连通口',0],
  ['金沙江路',/环球港/,'2号口至B2',0],
  ['静安寺',/静安嘉里中心|CP静安/i,'商场连通口',0],
  ['龙柏新村',/爱琴海购物公园/,'3号口',0],
  ['东方体育中心',/前滩太古里/,'连接廊道',0],
  ['徐家汇',/美罗城|港汇恒隆|新六百/,'商场连通口',0]
 ],
 '110000':[
  ['金鱼胡同',/北京apm|银泰in88|王府中心/i,'商场地下通道',1],
  ['青年路',/朝阳大悦城/,'B口至B1',2],
  ['西红门',/荟聚/,'商场连通口',2],
  ['海淀黄庄',/欧美汇/,'地下连通口',2]
 ],
 '330100':[['武林广场',/杭州中心/,'A口至B2',3]],
 '440100':[['体育西路',/天环/,'B口',4]]
}
function documented(place,station){
 return (links[place.city]||[]).find(([name,re])=>(!station||station.replace(/站$/,'')===name)&&re.test(place.name))
}
function proof(place,station,exit,last){
 if(place.tag!=='购物商场')return null
 const record=documented(place,station)
 if(record)return {reason:record[2],source:sources[record[3]]}
 const raw=place.name.replace(/[(（].*$/,'').toLowerCase()
 if(raw.length>=3&&String(exit).toLowerCase().includes(raw)&&/商场通道|直通|直连|直達|直达|连通口/.test(exit))
  return {reason:exit}
 const s=station.replace(/站$/,'')
 const addr=place.address||''
 const idx=addr.lastIndexOf(s+'站')
 if(idx>=0 && /^(?:地铁)?(?:[A-Za-z0-9一二三四五六七八九十号出口、\s-]{0,12})(?:站内直达|直通商场|直连商场|地下直通|站内直通|无缝直连)/.test(addr.slice(idx+s.length+1)))
  return {reason:'地图地址注明站内连通'}
 if(last.length&&last.every(w=>w.steps?.length&&w.steps.every(x=>['5','8','9','12'].includes(String(x.walk_type))))&&
    last.some(w=>w.steps.some(x=>String(x.walk_type)==='12'&&raw.length>=3&&String(x.instruction).toLowerCase().includes(raw))))
  return {reason:'地图引导经站内通道进入商场'}
 return null
}
module.exports={proof,documented}
