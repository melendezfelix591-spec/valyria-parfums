// Reglas de cuentas: sin DOM, para poder probarlas aparte.
const C={
 pad:n=>String(n).padStart(2,'0'),
 iso:d=>d.getFullYear()+'-'+C.pad(d.getMonth()+1)+'-'+C.pad(d.getDate()),
 today:()=>C.iso(new Date()),
 utc:s=>{const[a,b,c]=s.split('-').map(Number);return Date.UTC(a,b-1,c)},
 add:(s,n)=>new Date(C.utc(s)+n*864e5).toISOString().slice(0,10),
 diff:(a,b)=>Math.round((C.utc(a)-C.utc(b))/864e5),
 r2:n=>Math.round((n+Number.EPSILON)*100)/100,
 // Lee "1.234,56", "1234.56" o "31.273". Con ref (tasa) un punto dudoso se resuelve por cercanía.
 num(s,ref){
  s=String(s??'').replace(/[^\d.,]/g,'');if(!/\d/.test(s))return NaN;
  const c=s.lastIndexOf(','),d=s.lastIndexOf('.');
  if(c>=0&&d>=0)return c>d?+s.replace(/\./g,'').replace(',','.'):+s.replace(/,/g,'');
  if(c>=0)return s.split(',').length>2?+s.replace(/,/g,''):+s.replace(',','.');
  if(d<0)return +s;
  if(s.split('.').length>2)return +s.replace(/\./g,'');
  if(s.length-d-1===3&&!/^0?\./.test(s)){const t=+s.replace('.',''),u=+s;if(ref)return Math.abs(Math.log(t/ref))<Math.abs(Math.log(u/ref))?t:u;return t}
  return +s},
 // Parte de la deuda que cubre un pago. Bs va contra el precio BCV; Binance y divisas contra el precio en divisas.
 frac:(p,T)=>p.m==='bs'?p.amt/p.rate/T.bcv:p.amt/T.usd,
 amount:(m,f,T,rate)=>C.r2(m==='bs'?T.bcv*f*rate:T.usd*f),
 total:items=>items.reduce((t,i)=>({usd:t.usd+i.usd*i.qty,bcv:t.bcv+i.bcv*i.qty,cost:t.cost+(i.cost||0)*i.qty,qty:t.qty+i.qty}),{usd:0,bcv:0,cost:0,qty:0}),
 sale(s,today){
  const T=C.total(s.items),pays=Object.entries(s.payments||{}).map(([id,p])=>({...p,id})).filter(p=>!p.void).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:(a.at||0)-(b.at||0));
  let f=0;for(const p of pays){p.f=C.frac(p,T);p.usd=p.f*T.usd;f+=p.f}
  let bal=T.usd*(1-f);const over=bal<-.02?-bal:0;if(bal<.02)bal=0;
  const n=s.credit?s.n:1,first=s.credit?s.first:s.date,every=s.every||15,done=!bal;
  const k=done?n:Math.min(n-1,Math.floor(f*n+.002)),next=done?null:C.add(first,k*every),late=done?0:C.diff(today,next);
  let due=0;for(let i=0;i<n;i++)if(C.add(first,i*every)<today)due++;
  return{T,pays,f,paid:f*T.usd,bal,balBcv:bal/T.usd*T.bcv,over,n,k,next,late,done,overdue:done?0:Math.max(0,(due/n-f)*T.usd),nextF:done?0:(k+1)/n-f,profit:T.usd-T.cost}},
 stock:(p,sold)=>p.qty+Object.values(p.moves||{}).reduce((a,m)=>a+(m.void?0:m.q),0)-(sold||0),
 // Un producto puede venir de varios lotes, cada uno con su costo. Lo que no dice lote es del lote con que se creó.
 base:p=>p.lot||'dic',
 lots(p,sold,order){ // sold: {lote: unidades vendidas}; order: lotes del más viejo al más nuevo
  const L={},b=C.base(p),g=k=>L[k]??={bought:0,cost:0,left:0};
  const add=(k,q,c)=>{const l=g(k);l.bought+=q;l.cost+=q*(c||0);l.left+=q};add(b,p.qty||0,p.cost);
  for(const m of Object.values(p.moves||{}))if(!m.void){if(m.k==='out')g(m.lot||b).left+=m.q;else add(m.lot||b,m.q,m.cost??p.cost)}
  for(const k in sold||{})g(k).left-=sold[k];
  const ks=order.filter(k=>L[k]).concat(Object.keys(L).filter(k=>!order.includes(k)));
  for(const k of ks)L[k].unit=L[k].bought>0?L[k].cost/L[k].bought:p.cost||0;
  // Si a un lote le faltan unidades (se borró una entrada, por ejemplo), salen de los otros.
  for(const k of ks)for(const o of ks)if(L[k].left<0&&L[o].left>0){const n=Math.min(-L[k].left,L[o].left);L[k].left+=n;L[o].left-=n}
  return ks.map(k=>({lot:k,...L[k]}))},
 // Reparte n unidades empezando por el lote más viejo
 take(lots,n){const r=[];for(const l of lots){const q=Math.min(n,Math.max(0,l.left));if(q){r.push({lot:l.lot,qty:q,cost:C.r2(l.unit*100)/100});n-=q}}return r},
 units:p=>p.qty+Object.values(p.moves||{}).reduce((a,m)=>a+(m.void||m.q<0&&m.k!=='fix'?0:m.q),0),
};
if(typeof module!=='undefined')module.exports=C;
