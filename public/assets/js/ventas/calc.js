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
 units:p=>p.qty+Object.values(p.moves||{}).reduce((a,m)=>a+(m.void||m.q<0&&m.k!=='fix'?0:m.q),0),
};
if(typeof module!=='undefined')module.exports=C;
