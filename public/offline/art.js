// Original miniature city scenes. Decorative illustrations, not venue photographs.
function postcard(p){
 const {id,art}=p
 const uid='v'+id
 const times=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
 const palette=[['#88caf7','#fff6dc','#4976a1','#abcce1','#f49055'],['#a3b8ea','#ffdcbe','#66567e','#b9accd','#fd9a60'],['#81c8dc','#fff4cf','#34708a','#acdbdc','#fa7452'],['#f5aaaa','#ffebb8','#815369','#e8a890','#dd5131']][id%4]
 const [sky,cloud,dark,glass,accent]=palette
 const old=['brick','lane','temple'].includes(art)
 const roof=art==='temple'
 const wheel=art==='wheel'
 const tower=art==='tower'||art==='globe'
 const tree=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})">
 <path d="M0 3l-1-40m2 23 12-19M0-18l-15-14" stroke="#52453b" stroke-width="3"/>
 ${times(19,i=>`<circle cx="${Math.sin(i*4)*((i%5)+1)*4}" cy="${-26-(i*7%23)}" r="${7+i%6}" fill="${['#28564f','#437767','#78a554','#a5be57','#549772'][i%5]}"/>`)}
 </g>`
 const shop=(x,y,w,h,c)=>`<g transform="translate(${x} ${y})">
 <rect width="${w}" height="${h}" fill="${c}"/>
 <rect width="${w}" height="5" fill="#fff1cf"/>
 ${times(3,i=>`<g transform="translate(${7+i*(w-9)/3} 12)"><path d="M-2 22V1Q5-6 12 1V22Z" fill="#ffebc8"/><path d="M0 20V2Q5-3 10 2V20Z" fill="#354856"/><path stroke="#b59a74" d="M5 2v18m-5-12h10"/></g>`)}
 <rect y="39" width="${w}" height="39" fill="#493e41"/>
 ${times(4,i=>`<rect x="${5+i*(w-7)/4}" y="51" width="${(w-16)/4}" height="19" fill="#f4b966"/>`)}
 <path d="M-3 47l3-10h${w}l4 10Z" fill="${roof?'#344647':'#c44931'}"/>
 <path d="M-3 47h${w+7}" stroke="#ffdfa0" stroke-width="4" stroke-dasharray="5 5"/>
 <path d="M-5 0l8-6h${w-6}l8 6Z" fill="#3f464d"/>
 ${roof?`<path d="M-10-10Q7-4 19-21h${w-38}Q${w-7}-4 ${w+10}-10L${w} 0H0Z" fill="#29404a"/>`:''}</g>`
 const main=old?`<g transform="skewY(-6)">${shop(6,66,61,81,'#cc8659')}${shop(65,61,77,86,'#ab5741')}${shop(139,77,61,76,'#dea76c')}</g>
 <path d="M0 42q94 56 190-5" fill="none" stroke="#534347"/>
 ${times(11,i=>`<circle cx="${i*18}" cy="${46+Math.sin(i/10*Math.PI)*25-i*.5}" r="${art==='lane'?4:2}" fill="${art==='lane'?'#fe593d':'#ffe59c'}"/>`)}`:
 `<g transform="translate(${tower?96:26} 0)">
 <path d="M0 97V17l37-9 21 11v78" fill="${dark}"/>
 <path d="M0 97V17l37-9v89" fill="${glass}"/>
 ${times(12,i=>`<path d="M${i*3} ${18-i*.7}V93" stroke="${dark}" stroke-width="1.6"/>`)}
 ${times(7,i=>`<path d="M0 ${20+i*8}l37-8 19 10" fill="none" stroke="#fff" opacity=".45"/>`)}</g>
 ${wheel?`<g transform="translate(120 55)"><circle r="40" fill="none" stroke="#fff9eb" stroke-width="3"/>
 ${times(18,i=>`<g transform="rotate(${i*20})"><path d="M0 0v40" stroke="#fff5d4"/><circle cy="40" r="3.5" fill="#ee765e"/></g>`)}</g>`:''}
 <path d="M10 132V79l104-29 63 29v53" fill="${dark}"/>
 <path d="M10 130V79l104-29v80" fill="${glass}"/>
 ${times(4,i=>`<path d="M9 ${79+13*i}L114 ${50+i*17}l64 ${29-4*i}" fill="none" stroke="#fff3df" stroke-width="4"/>`)}
 ${times(18,i=>`<path d="M${i*6+10} ${80-i*1.66}V128" stroke="${dark}" opacity=".55" stroke-width="2"/>`)}
 <path d="M12 124v-15l102-11 63 11v15" fill="#314956"/>
 ${times(16,i=>`<path d="M${i*10+16} 125v-${12+i%8}" stroke="${i%3?'#ffdb93':accent}" stroke-width="7"/>`)}
 <path d="M28 100V82l69-16v24Z" fill="${accent}"/>
 <text transform="translate(62 89) skewY(-12)" text-anchor="middle" fill="white" font-weight="bold" font-family="Arial" font-size="8" letter-spacing=".7">${id===0?'RAFFLES CITY':wheel?'JOY CITY':art==='city'?'CITY WALK':'SHOPPING'}</text>
 ${art==='globe'?'<circle cx="110" cy="85" r="31" fill="#8dbee4" stroke="white" stroke-width="2"/><ellipse cx="110" cy="85" rx="19" ry="31" fill="none" stroke="white"/><ellipse cx="110" cy="85" ry="17" rx="31" fill="none" stroke="white"/>':''}`
 return `<svg viewBox="0 0 180 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
 <defs><linearGradient id="${uid}" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".7" stop-color="${cloud}"/></linearGradient></defs>
 <rect width="180" height="150" fill="url(#${uid})"/><circle cx="${id%2?96:59}" cy="41" r="19" fill="#fff7d0"/>
 <path fill="#fff" opacity=".8" d="M0 45q3-10 17-8 18-21 36 2 18-1 20 6M119 32q1-5 13-5 17-20 32-3 12-3 16 8"/>
 ${times(10,i=>`<rect x="${i*20-10}" y="${46+(i*13+id*3)%30}" width="23" height="70" fill="${dark}" opacity=".32"/>`)}
 <rect y="115" width="180" height="35" fill="#e9ceae"/>${main}
 <path d="M0 142l180-12v20H0" fill="#a99b94"/><path d="M0 146l180-12" stroke="#fff1d0" stroke-width="2" stroke-dasharray="29 10"/>
 ${tree(12,132,1.55)}${tree(165,128,1.15)}${tree(180,134,1.9)}
 ${times(6,i=>`<g transform="translate(${31+i*22} ${127+i%3*4}) scale(${.6+i%3*.15})"><circle cy="-15" r="3" fill="#473940"/><path d="M-2-7l-2 9m5-9 3 9" stroke="#343940" stroke-width="2"/><rect x="-4" y="-12" width="8" height="9" rx="2" fill="${['#f67736','#fff1db','#254488'][i%3]}"/></g>`)}
 </svg>`
}
