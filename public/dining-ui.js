'use strict'
// Shared by Node and the browser. Zero is only used when explicitly entered.
function worth(cost,rating,cap){
 if(cost==null&&!rating)return null
 const quality=rating?Math.max(0,Math.min(1,(rating-3)/2))*45:0
 const price=cost==null?0:55/(1+cost/(cap||100))
 return Math.round(quality+price)
}
function manualCost(price,hours){
 return Math.round(price*(hours?hours/2:1)*100)/100
}
if(typeof module!=='undefined')module.exports={worth,manualCost}
