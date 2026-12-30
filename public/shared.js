const $=selector=>document.querySelector(selector)
const icons={
 pin:'<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.7"/>',
 heart:'<path d="M12 21S2 15 2 8.7A5.5 5.5 0 0 1 12 5.5a5.5 5.5 0 0 1 10 3.2C22 15 12 21 12 21Z"/>',
 info:'<circle cx="12" cy="12" r="9.5"/><path d="M12 11v5m0-9v.4"/>',
 sliders:'<path d="M3 6h4m4 0h10M3 12h11m4 0h3M3 18h4m4 0h10"/><circle cx="9" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="9" cy="18" r="2"/>',
 reset:'<path d="M3 4v6h6M3.5 10a9 9 0 1 1 1 7"/>',
 edit:'<path d="M4 16 17 3l4 4L8 20l-5 1Z M14 6l4 4"/>',
 clock:'<circle cx="12" cy="12" r="9.5"/><path d="M12 6v6l4 2"/>',
 metro:'<rect x="5" y="2" width="14" height="17" rx="4"/><path d="M5 11h14M5 6h14M9 15h.2m5.6 0h.2M8 19l-2 3m10-3 2 3"/>',
 taxi:'<path d="m3 11 3-6h12l3 6M2 13q0-2 2-2h16q2 0 2 2v5H2ZM5 18v2m14-2v2M6 14.5h1m10 0h1M2 9h2m16 0h2M10 2h4"/>',
 walk:'<circle cx="14" cy="4" r="1.7"/><path d="m6 13 1-4 5-2 4 5h3m-7-5-2 7 5 2 1 6m-6-8-2 5-4 2"/>',
 bike:'<circle cx="5.5" cy="16.5" r="4"/><circle cx="18.5" cy="16.5" r="4"/><path d="m5.5 16.5 4-8h6.5l-4 8H5.5M9 9l3 7M7 6h3m4-2h2l2.5 12.5"/>',
 sort:'<path d="M6 20V4L2 8m16-4v16l4-4"/>',
 down:'<path d="m6 9 6 6 6-6"/>',right:'<path d="m9 6 6 6-6 6"/>',
 arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',
 x:'<path d="m6 6 12 12M6 18 18 6"/>',
 route:'<circle cx="5" cy="17" r="3"/><circle cx="19" cy="6" r="3"/><path d="M8 17h9a3 3 0 1 0 0-6H7a2.5 2.5 0 0 1 0-5h9"/>',
 copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5v-1q0-2-2-2H4q-2 0-2 2v9q0 2 2 2h1"/>',
 search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
 check:'<path d="m4 12 5 5L20 6"/>',
 star:'<path d="m12 2 2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6Z" fill="currentColor"/>'
}
const icon=name=>`<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon))
const modal=$('#modal'), content=$('#content')
let timer
function notice(text){
 $('#toast').textContent=text
 $('#toast').hidden=false
 clearTimeout(timer)
 timer=setTimeout(()=>$('#toast').hidden=true,2200)
}
function show(title,html){
 $('#modal-title').textContent=title
 content.innerHTML=html
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
$('.close').onclick=()=>modal.close()
modal.onclick=e=>{if(e.target===modal)modal.close()}
const badge=i=>`<b class="person p${i}">${'AB'[i]}</b>`
const who=i=>i?'朋友':'我'
