{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const nf=(n,a,b)=>new Intl.NumberFormat('de-DE',{minimumFractionDigits:a,maximumFractionDigits:b}).format(n);
const usd=n=>{n=C.r2(n)||0;return'$'+nf(n,Number.isInteger(n)?0:2,2)},bs=n=>'Bs '+nf(n||0,2,2),raw=n=>String(C.r2(n)).replace('.',',');
const fd=s=>s?s.split('-').reverse().join('/'):'',uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),has=(t,q)=>norm(q).split(/\s+/).every(w=>norm(t).includes(w));
const M={binance:'Binance (USDT)',divisas:'Divisas en efectivo',bs:'Bolívares (BCV)'},TABS=['hoy','vender','cuentas','inventario'];
const TY=['Diseñador','Árabe','Body mist','Vial / Mini'];
let noCat=false,db=null,prods={},sales=[],conf={},ready=0,acc=[],sold={},soldL={},cf='deben',it='Todos',day='',lim=60,dl=null,dlg=null,today=C.today();
const fresh=()=>({id:uid(),pid:uid(),items:[]});let draft=fresh();

/* ---------- datos ---------- */
const rate=()=>conf.rate||0,ratio=()=>conf.ratio||1.26,bcvOf=p=>p.bcv||(p.usd?C.r2(p.usd*ratio()):0);
const left=(id,cart)=>{const p=prods[id];return p?C.stock(p,sold[id])-(cart?(draft.items.filter(i=>i.id===id).reduce((a,i)=>a+i.qty,0)):0):0};
function derive(){today=C.today();sold={};soldL={};acc=sales.map(s=>({s,c:C.sale(s,today)}));for(const{s}of acc)if(!s.void)for(const i of s.items){sold[i.id]=(sold[i.id]||0)+i.qty;const l=soldL[i.id]??={},k=lotOf(i);l[k]=(l[k]||0)+i.qty}}
/* ---------- lotes ---------- */
const LOTS0={ant:{name:'Lote anterior',date:'2026-11-01'},dic:{name:'Lote de diciembre',date:'2026-12-01'}};
const lotMap=()=>{const m={...LOTS0};for(const k in conf.lots||{})m[k]={...m[k],...conf.lots[k]};return m};
const lotIds=()=>{const m=lotMap();return Object.keys(m).sort((a,b)=>m[a].date<m[b].date?-1:m[a].date>m[b].date?1:a<b?-1:1)},lotName=k=>lotMap()[k]?.name||'Otro lote';
const lotOf=i=>i.lot||(prods[i.id]?C.base(prods[i.id]):'dic'),lotsOf=id=>C.lots(prods[id],soldL[id],lotIds());
const lotOpts=v=>lotIds().reverse().map(k=>`<option value="${esc(k)}"${k===v?' selected':''}>${esc(lotName(k))}</option>`).join('');
// Junta las líneas del mismo perfume y precio que salieron de lotes distintos
const joined=items=>{const r=[];for(const i of items){const x=r.find(x=>x.id===i.id&&x.usd===i.usd);x?x.qty+=i.qty:r.push({...i})}return r};
function lotStats(){const S={};for(const k of lotIds())S[k]={bought:0,cost:0,left:0,stock:0,sold:0,rev:0,sc:0,paid:0,owe:0,items:[]};const g=k=>S[k]??={bought:0,cost:0,left:0,stock:0,sold:0,rev:0,sc:0,paid:0,owe:0,items:[]};
  for(const[id,p]of Object.entries(prods))if(!p.off||sold[id])for(const l of lotsOf(id)){const s=g(l.lot);s.bought+=l.bought;s.cost+=l.cost;if(!p.off&&l.left>0){s.left+=l.left;s.stock+=l.left*l.unit;s.items.push({name:p.name,left:l.left})}}
  for(const{s,c}of live())for(const i of s.items){const x=g(lotOf(i)),r=i.usd*i.qty;x.sold+=i.qty;x.rev+=r;x.sc+=(i.cost||0)*i.qty;x.paid+=r*c.f;x.owe+=c.T.usd?r*c.bal/c.T.usd:0}
  return S}
const live=()=>acc.filter(a=>!a.s.void);
const allPays=()=>live().flatMap(a=>a.c.pays.map(p=>({...p,s:a.s})));
const T0=$('toast');
// Un <dialog> modal bloquea lo que está fuera, así que el aviso se muda adentro mientras está abierto.
const setDlg=h=>{const d=$('dlg');d.innerHTML=h;d.append(T0)};
function toast(t,undo){const e=T0;($('dlg').open?$('dlg'):document.body).append(e);e.textContent=t;if(undo){const b=document.createElement('button');b.className='txt';b.textContent='Deshacer';b.onclick=()=>{e.hidden=true;undo()};e.append(b)}e.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>e.hidden=true,undo?9000:4000)}
async function save(fn,btn){
  if(!db||ready<3){toast('Todavía no hay conexión con tus datos. Espera un momento.');return false}
  if(btn)btn.disabled=true;const t=setTimeout(()=>toast('La conexión está lenta. Sigo guardando, no cierres la página.'),8000);
  try{await fn();return true}catch(e){toast(e?.code==='quota_exceeded'?'No queda espacio para guardar.':'No se pudo guardar. Revisa tu internet e inténtalo otra vez.');return false}
  finally{clearTimeout(t);if(btn)btn.disabled=false}}
const upSale=(id,d)=>db.doc('sales/'+id).update(d),upProd=(id,d)=>db.doc('catalog/main')[noCat?'set':'update']({items:{[id]:d}});

/* ---------- pagos: bloque reutilizado al vender y al cobrar ---------- */
const radios=(name,o,v)=>o.map(([k,t],i)=>`<label><input type="radio" name="${name}" id="${name}${i}" value="${k}"${k===v?' checked':''}>${t}</label>`).join('');
const payHTML=(x,title)=>`<div class="f"><fieldset class="seg"><legend>${title}</legend><div>${radios(x+'M',[['binance','Binance'],['divisas','Divisas'],['bs','Bolívares']],'divisas')}</div></fieldset>
<div class="g2"><label><span id="${x}L">Monto en $</span><input id="${x}A" inputmode="decimal" placeholder="0"></label><label id="${x}RB" hidden>Tasa BCV de ese día<input id="${x}R" inputmode="decimal"></label></div>
<div class="acts" id="${x}Q"></div><p class="hint" id="${x}H"></p><p class="warn" id="${x}W"></p><label>Referencia (opcional)<input id="${x}Ref" placeholder="N° de operación"></label></div>`;
const meth=x=>document.querySelector(`[name=${x}M]:checked`).value;
function readPay(x){const m=meth(x),amt=C.num($(x+'A').value);return{m,amt:amt||0,rate:m==='bs'?C.num($(x+'R').value,rate()||undefined)||0:null,ref:$(x+'Ref').value.trim(),bad:$(x+'A').value.trim()!==''&&isNaN(amt)}}
function payView(x,o){ // o: {T, rest, quick:[[texto, fraccion]], def, touched}
  const p=readPay(x),b=p.m==='bs';$(x+'RB').hidden=!b;$(x+'L').textContent=b?'Monto en Bs':'Monto en $';
  if(!o.touched){const v=o.def>0&&(!b||p.rate)?C.amount(p.m,o.def,o.T,p.rate):0;p.amt=v;$(x+'A').value=v?raw(v):''}
  $(x+'Q').innerHTML=o.quick.filter(q=>q[1]>=0&&(!b||p.rate)).map(q=>{const v=C.amount(p.m,q[1],o.T,p.rate);return`<button type="button" data-a="q" data-x="${x}" data-v="${raw(v)}">${q[0]}${q[1]?' · '+(b?bs(v):usd(v)):''}</button>`}).join('');
  const f=p.amt&&(!b||p.rate)&&o.T.usd?C.frac(p,o.T):0,rest=o.rest-f;
  $(x+'H').textContent=p.amt?(b?(p.rate?`${bs(p.amt)} a ${nf(p.rate,2,4)} son ${usd(p.amt/p.rate)} BCV. `:''):`Recibes ${usd(p.amt)}. `)+(rest*o.T.usd>.02?`Queda debiendo ${usd(rest*o.T.usd)} en divisas o ${usd(rest*o.T.bcv)} a BCV.`:'Queda todo pagado.'):'';
  $(x+'W').textContent=p.bad?'Ese monto no se entiende. Escribe solo números.':b&&!p.rate?'Falta la tasa BCV.':rest*o.T.usd<-.02?`Es más de lo que debe. Sobran ${usd(-rest*o.T.usd)}.`:b&&conf.rateDate!==today&&p.rate===rate()?`Esta tasa es del ${fd(conf.rateDate)}. Revisa que sea la de hoy.`:'';
  return{p,f,rest}}

/* ---------- Hoy ---------- */
function vHoy(){
  const L=live(),P=allPays(),sum=(a,f)=>a.reduce((t,x)=>t+f(x),0),tot=sum(P,p=>p.usd),mx=Math.max(1,...Object.keys(M).map(m=>sum(P.filter(p=>p.m===m),p=>p.usd)));
  const mrows=(PP,max)=>Object.entries(M).map(([m,t])=>{const q=PP.filter(p=>p.m===m),u=sum(q,p=>p.usd);return{t,n:q.length,got:m==='bs'?bs(sum(q,p=>p.amt)):usd(sum(q,p=>p.amt)),u,w:u/max*100}});
  $('hTot').textContent=usd(tot);
  $('hMeth').innerHTML=mrows(P,mx).map(r=>`<div><span>${r.t}</span><b class="num">${r.got}</b><div class="bar"><i style="width:${r.w}%"></i></div></div>`).join('')+'<small>El total está en $ divisas. Los bolívares se convierten con la tasa del día en que te pagaron.</small>';
  const inv=sum(Object.values(lotStats()),l=>l.cost);
  $('hK').innerHTML=[['Por cobrar',usd(sum(L,a=>a.c.bal))],['Vencido',usd(sum(L,a=>a.c.overdue)),L.some(a=>a.c.overdue>0)?'r':''],['Total vendido',usd(sum(L,a=>a.c.T.usd))],['Ganancia de lo vendido',usd(sum(L,a=>a.c.profit))],['Invertido en mercancía',usd(inv)],['Falta por recuperar',usd(Math.max(0,inv-tot))]].map(k=>`<div><span>${k[0]}</span><b class="num ${k[2]||''}">${k[1]}</b></div>`).join('');
  const due=L.filter(a=>!a.c.done).sort((a,b)=>a.c.next<b.c.next?-1:1);
  $('hDue').innerHTML=due.slice(0,30).map(accRow).join('')||`<li class="empty">${L.length?'Nadie te debe. Todo está cobrado.':'Cuando vendas a crédito, aquí verás a quién le toca pagar.'}</li>`;
  if(document.activeElement!==$('dayI'))$('dayI').value=day||today;
  const d=day||today,V=L.filter(a=>a.s.date===d),PD=P.filter(p=>p.date===d);
  $('hDay').innerHTML=`<div class="tot"><p><span>Vendido</span><b class="num">${usd(sum(V,a=>a.c.T.usd))} · ${sum(V,a=>a.c.T.qty)} und.</b></p>${mrows(PD,1).map(r=>`<p><span>${r.t}</span><span class="num">${r.got}</span></p>`).join('')}<p class="t"><span>Cobrado</span><span class="num">${usd(sum(PD,p=>p.usd))}</span></p></div><ul class="list" style="border:0">${PD.map(payRow).join('')}</ul>`}
const status=c=>c.done?'<span class="okc">Pagada</span>':c.late>0?`<span class="bad">Vencida hace ${c.late} ${c.late===1?'día':'días'}</span>`:c.late===0?'<b>Le toca hoy</b>':`Le toca el ${fd(c.next)}`;
const names=s=>joined(s.items).map(i=>(i.qty>1?i.qty+' × ':'')+i.name).join(', ');
const accRow=({s,c})=>`<li><button class="row" type="button" data-a="acc" data-id="${esc(s.id)}"><span class="m"><b>${esc(s.client||'Sin nombre')}</b> <span class="mut sm">N° ${esc(s.n0)}</span><br><span class="sm">${s.void?'Anulada':status(c)}${s.credit&&!c.done&&!s.void?` · cuota ${c.k+1} de ${c.n}`:''}</span></span><span class="r num"><b>${s.void||c.done?usd(c.T.usd):usd(c.bal)}</b><br><span class="sm mut">${s.void||c.done?'total':usd(c.balBcv)+' BCV'}</span></span></button>${s.void||c.done?'':`<button type="button" class="go" data-a="pay" data-id="${esc(s.id)}">Cobrar</button>`}</li>`;
const payRow=p=>`<li><button class="row" type="button" data-a="acc" data-id="${esc(p.s.id)}"><span class="m"><b>${esc(p.s.client||'Sin nombre')}</b> <span class="mut sm">N° ${esc(p.s.n0)}</span><br><span class="sm mut">${fd(p.date)} · ${M[p.m]||''}${p.ref?' · '+esc(p.ref):''}</span></span><span class="r num"><b>${p.m==='bs'?bs(p.amt):usd(p.amt)}</b>${p.m==='bs'?`<br><span class="sm mut">tasa ${nf(p.rate,2,4)}</span>`:''}</span></button></li>`;

/* ---------- Vender ---------- */
function vPick(){const q=$('vq').value,l=Object.entries(prods).filter(([,p])=>!p.off&&has(p.name+' '+p.type,q)).sort((a,b)=>(left(b[0])>0)-(left(a[0])>0)||a[1].name.localeCompare(b[1].name,'es'));
  $('vList').innerHTML=l.map(([id,p])=>{const n=left(id,1),c=draft.items.find(i=>i.id===id);return`<li><button class="row" type="button" data-a="add" data-id="${esc(id)}"${n<1?' disabled style="opacity:.5;cursor:default"':''}><span class="m"><b>${esc(p.name)}</b><br><span class="sm mut">${n<1?(c?'Ya no quedan más':'Agotado'):n===1?'Queda 1':'Quedan '+n}</span></span><span class="r num"><b>${p.usd?usd(p.usd):'Sin precio'}</b>${p.usd?`<br><span class="sm mut">${usd(bcvOf(p))} BCV</span>`:''}</span></button>${c?`<span class="q" aria-label="${c.qty} en la venta" style="background:var(--fill);color:#16130d">${c.qty}</span>`:''}</li>`}).join('')||'<li class="empty">No hay ningún producto con ese nombre.</li>'}
const nextN=()=>sales.reduce((m,s)=>Math.max(m,s.n0||0),0)+1;
function vCart(){const T=C.total(draft.items),n=T.qty;
  $('tTitle').textContent='Venta N° '+nextN();$('cartbar').hidden=!n||$('vender').classList.contains('pay');$('cartbar').textContent=`${n} ${n===1?'perfume':'perfumes'} · ${usd(T.usd)} · Continuar`;
  $('tItems').innerHTML=draft.items.map((i,k)=>`<li style="flex-wrap:wrap"><span class="m" style="flex-basis:180px"><b>${esc(i.name)}</b><br><button type="button" class="txt sm" style="padding:0" data-a="price" data-k="${k}"><span class="num">${i.usd?`${usd(i.usd)} · ${usd(i.bcv)} BCV`:'Ponle precio'}</span>${i.usd?' (cambiar)':''}</button></span><span class="step"><button type="button" data-a="dec" data-k="${k}" aria-label="Quitar uno">−</button><b>${i.qty}</b><button type="button" data-a="inc" data-k="${k}" aria-label="Agregar uno"${left(i.id,1)<1?' disabled':''}>+</button></span></li>`).join('')||'<li class="empty">Aún no has elegido ningún perfume.</li>';
  $('tTot').innerHTML=`<p class="t"><span>Total</span><span class="num">${usd(T.usd)}</span></p><p class="mut"><span>Si paga en bolívares</span><span class="num">${usd(T.bcv)} BCV${rate()?' = '+bs(T.bcv*rate()):''}</span></p>`;vPay()}
const isCred=()=>$('sCred').checked,sDate=()=>$('sDate').value||today;
function plan(){const credit=isCred(),every=+$('sEvery').value,n=+$('sN').value;return{credit,n:credit?n:1,every,first:$('sF0').checked?sDate():C.add(sDate(),every)}}
function vPay(){const T=C.total(draft.items),p=plan(),f0=$('sF0').checked;$('credBox').hidden=!p.credit;
  $('sPlan').textContent=T.usd?`${p.n} cuotas de ${usd(T.usd/p.n)} en divisas o ${usd(T.bcv/p.n)} BCV: ${Array.from({length:p.n},(_,i)=>fd(C.add(p.first,i*p.every)).slice(0,5)).join(', ')}.`:'';
  return payView('s',{T,rest:1,def:!T.usd?0:p.credit?(f0?1/p.n:0):1,touched:draft.touched,quick:T.usd?(p.credit?[['Una cuota',1/p.n],['Todo',1],['Nada hoy',0]]:[['Todo',1],['Nada hoy',0]]):[]})}
async function sell(btn){
  const T=C.total(draft.items),w=$('sWarn'),pl=plan(),{p,rest}=vPay();w.textContent='';
  const e=!draft.items.length?'Elige al menos un perfume.':draft.items.some(i=>!(i.usd>0))?'Hay un perfume sin precio. Tócalo para ponérselo.':draft.items.some(i=>left(i.id,1)<0)?'Ya no queda suficiente cantidad de un perfume. Revisa las unidades.':p.bad?'Revisa el monto que recibes.':p.amt&&p.m==='bs'&&!p.rate?'Falta la tasa BCV del pago.':rest*T.usd<-.02?'El pago es mayor que el total de la venta.':rest*T.usd>.02&&!$('sClient').value.trim()?'Escribe el nombre del cliente, porque queda debiendo.':'';
  if(e){w.textContent=e;return}
  const d=sDate(),s={n0:nextN(),date:d,client:$('sClient').value.trim(),phone:$('sPhone').value.trim(),note:$('sNote').value.trim(),items:draft.items.flatMap(i=>C.take(lotsOf(i.id),i.qty).map(l=>({id:i.id,name:i.name,qty:l.qty,usd:i.usd,bcv:i.bcv,cost:l.cost,lot:l.lot}))),...pl,payments:{},at:Date.now()};
  if(p.amt)s.payments[draft.pid]={date:d,m:p.m,amt:p.amt,rate:p.rate,ref:p.ref,at:Date.now()};
  const id=draft.id;if(await save(async()=>{s.n0=(await db.doc('sales/'+id).set(s)).n0},btn)){clearSale();toast(`Venta N° ${s.n0} guardada.`);open_('acc',id)}}
function clearSale(){draft=fresh();$('ticket').reset();$('sR').value=rate()?String(rate()).replace('.',','):'';$('vender').classList.remove('pay');$('sWarn').textContent='';keep();vPick();vCart()}

/* ---------- Cuentas ---------- */
function vCuentas(){const q=$('cq').value,F=[['deben','Por cobrar'],['venc','Vencidas'],['pag','Pagadas'],['todas','Todas'],['pagos','Pagos recibidos'],['binance','Solo Binance']];
  $('cF').innerHTML=F.map(f=>`<button type="button" data-a="cf" data-v="${f[0]}" aria-pressed="${cf===f[0]}">${f[1]}</button>`).join('');
  let rows,sum='';
  if(cf==='pagos'||cf==='binance'){const P=allPays().filter(p=>(cf==='pagos'||p.m==='binance')&&has((p.s.client||'')+' '+p.s.n0+' '+(p.ref||'')+' '+names(p.s),q)).sort((a,b)=>b.date<a.date?-1:b.date>a.date?1:(b.at||0)-(a.at||0));
    sum=cf==='binance'?`Recibido por Binance: <b class="num">${usd(P.reduce((t,p)=>t+p.amt,0))}</b> en ${P.length} ${P.length===1?'pago':'pagos'}`:`Recaudado: <b class="num">${usd(P.reduce((t,p)=>t+p.usd,0))}</b> en ${P.length} ${P.length===1?'pago':'pagos'}`;rows=P.map(payRow)}
  else{const L=acc.filter(({s,c})=>(cf==='todas'||!s.void&&(cf==='deben'?!c.done:cf==='venc'?!c.done&&c.late>0:c.done))&&has((s.client||'')+' '+s.n0+' '+names(s),q)).sort((a,b)=>cf==='deben'||cf==='venc'?(a.c.next<b.c.next?-1:1):b.s.n0-a.s.n0);
    if(cf==='deben'||cf==='venc')sum=`Te deben <b class="num">${usd(L.reduce((t,a)=>t+a.c.bal,0))}</b>`;rows=L.map(accRow)}
  $('cSum').innerHTML=sum;$('cList').innerHTML=rows.slice(0,lim).join('')+(rows.length>lim?'<li><button type="button" data-a="more">Ver más</button></li>':'')||'<li class="empty">No hay nada en esta lista.</li>'}

/* ---------- Inventario ---------- */
function vInv(){const q=$('iq').value,E=Object.entries(prods).filter(([,p])=>!p.off),sum=f=>E.reduce((t,[id,p])=>t+Math.max(0,left(id))*f(p),0);
  const S=lotStats();$('iLots').innerHTML=lotIds().reverse().map(k=>{const l=S[k];return`<li><button class="row" type="button" data-a="lot" data-id="${esc(k)}"><span class="m"><b>${esc(lotName(k))}</b><br><span class="sm mut">${l.bought||l.sold?`Quedan ${l.left} · vendidos ${l.sold}`:'Todavía sin mercancía cargada'}</span></span><span class="r num"><b>${usd(l.paid)}</b><br><span class="sm mut">recaudado</span></span></button></li>`}).join('');
  $('iK').innerHTML=[['Unidades disponibles',sum(()=>1)],['Productos agotados',E.filter(([id])=>left(id)<1).length],['Stock a costo',usd(Object.values(S).reduce((t,l)=>t+l.stock,0))],['Si vendes todo',usd(sum(p=>p.usd||0))]].map(k=>`<div><span>${k[0]}</span><b class="num">${k[1]}</b></div>`).join('');
  $('iF').innerHTML=['Todos',...TY,'Agotados','Sin precio'].map(t=>`<button type="button" data-a="it" data-v="${t}" aria-pressed="${it===t}">${t}</button>`).join('');
  $('iList').innerHTML=E.filter(([id,p])=>(it==='Todos'||(it==='Agotados'?left(id)<1:it==='Sin precio'?!p.usd:p.type===it))&&has(p.name,q)).sort((a,b)=>a[1].name.localeCompare(b[1].name,'es')).map(([id,p])=>{const n=left(id);return`<li><button class="row" type="button" data-a="prod" data-id="${esc(id)}"><span class="q num${n<1?' z':''}">${n}</span><span class="m"><b>${esc(p.name)}</b><br><span class="sm mut">${n<1?'Agotado · ':''}${esc(p.type)}${sold[id]?' · '+sold[id]+' vendidos':''}</span></span><span class="r num"><b>${p.usd?usd(p.usd):'Sin precio'}</b>${p.usd?`<br><span class="sm mut">${usd(bcvOf(p))} BCV</span>`:''}</span></button></li>`}).join('')||'<li class="empty">No hay productos aquí.</li>'}

/* ---------- ventanas ---------- */
const X='<button type="button" class="x" data-a="close">Cerrar</button>',find=id=>acc.find(a=>a.s.id===id);
const W={
 rate:{h:()=>`<form class="f">${X}<h2>Tasa BCV de hoy</h2><label>Bolívares por dólar<input id="rV" inputmode="decimal" value="${rate()?String(rate()).replace('.',','):''}"></label><p class="hint">${conf.rateDate?`La última que guardaste es del ${fd(conf.rateDate)}. `:''}Los pagos anteriores conservan su propia tasa.</p><p class="warn" id="rW"></p><button class="go big">Guardar tasa</button></form>`,
  async s(b){const v=C.num($('rV').value,rate()||undefined);if(!(v>0)){$('rW').textContent='Escribe la tasa, por ejemplo 919,82.';return}
   if(await save(()=>db.doc('settings/main')[conf.none?'set':'update']({rate:v,rateDate:C.today(),ratio:ratio()}),b)){close_();$('sR').value=String(v).replace('.',',');vPay();toast('Tasa guardada: '+nf(v,2,4))}}},
 price:{h:k=>{const i=draft.items[k];return i?`<form class="f">${X}<h2>Precio en esta venta</h2><p>${esc(i.name)}</p><div class="g2"><label>$ en divisas<input id="pU" inputmode="decimal" value="${i.usd?raw(i.usd):''}"></label><label>$ a tasa BCV<input id="pB" inputmode="decimal" value="${i.bcv?raw(i.bcv):''}"></label></div><p class="hint">Solo cambia esta venta. Si dejas BCV vacío, se calcula solo.</p><p class="warn" id="pW"></p><button class="go big">Usar este precio</button></form>`:''},
  s(b,k){const u=C.num($('pU').value),v=C.num($('pB').value);if(!(u>0)){$('pW').textContent='Escribe el precio en divisas.';return}Object.assign(draft.items[k],{usd:u,bcv:v>0?v:C.r2(u*ratio())});close_();keep();vCart()}},
 pay:{h:id=>{const a=find(id);return a?`<form class="f">${X}<h2>Cobrar a ${esc(a.s.client||'cliente')}</h2><div class="tot"><p class="t"><span>Debe</span><span class="num">${usd(a.c.bal)}</span></p><p class="mut"><span>Si paga en bolívares</span><span class="num">${usd(a.c.balBcv)} BCV${rate()?' = '+bs(a.c.balBcv*rate()):''}</span></p></div>${payHTML('y','¿Cómo te paga?')}<label>Fecha del pago (vacía = hoy)<input id="yD" type="date"></label><p class="warn" id="yE" role="alert"></p><button class="go big">Guardar pago</button></form>`:''},
  i(id){W.pay.pid=uid();W.pay.touched=false;$('yR').value=rate()?String(rate()).replace('.',','):'';W.pay.r(id)},
  r(id){const{c,s}=find(id),r=1-c.f;return payView('y',{T:c.T,rest:r,def:s.credit?c.nextF:r,touched:W.pay.touched,quick:s.credit&&c.nextF<r-1e-6?[[`Cuota ${c.k+1}`,c.nextF],['Todo',r]]:[['Todo',r]]})},
  async s(b,id){const{c}=find(id),{p,rest}=W.pay.r(id),e=!(p.amt>0)?'Escribe el monto que recibiste.':p.m==='bs'&&!p.rate?'Falta la tasa BCV.':rest*c.T.usd<-.02?'El pago es mayor que la deuda. Corrige el monto.':'';if(e){$('yE').textContent=e;return}
   if(await save(()=>upSale(id,{payments:{[W.pay.pid]:{date:$('yD').value||C.today(),m:p.m,amt:p.amt,rate:p.rate,ref:p.ref,at:Date.now()}}}),b)){toast('Pago guardado.');open_('acc',id)}}},
 acc:{live:1,h:id=>{const a=find(id);if(!a)return'';const{s,c}=a,ph=(s.phone||'').replace(/\D/g,''),wa=ph.startsWith('0')?'58'+ph.slice(1):ph.length===10?'58'+ph:ph;
   const msg=`Hola${s.client?' '+s.client:''}, te escribe Valyria Parfums. ${s.credit?`Tu cuota ${c.k+1} de ${c.n} ${c.late>0?'venció':'es'} el ${fd(c.next)}: ${usd(c.nextF*c.T.usd)} en divisas o Binance, o ${usd(c.nextF*c.T.bcv)} a tasa BCV. Saldo total`:'Tienes un saldo pendiente. Total'}: ${usd(c.bal)} en divisas o ${usd(c.balBcv)} a tasa BCV.`;
   return`<div class="f">${X}<div><h2>${esc(s.client||'Sin nombre')}</h2><p class="mut sm">Venta N° ${esc(s.n0)} · ${fd(s.date)}${s.phone?' · '+esc(s.phone):''}</p></div>${s.void?'<p class="bad"><b>Venta anulada.</b> No cuenta en los totales y los perfumes volvieron al inventario.</p>':''}
   <div class="tot">${c.done?'<p class="t okc">Todo pagado</p>':`<p class="t"><span>Debe</span><span class="num">${usd(c.bal)}</span></p><p class="mut"><span>A tasa BCV</span><span class="num">${usd(c.balBcv)}${rate()?' = '+bs(c.balBcv*rate()):''}</span></p><p>${status(c)}${s.credit?` · cuota ${c.k+1} de ${c.n}, ${usd(c.nextF*c.T.usd)}`:''}</p>`}</div>
   ${c.done||s.void?'':`<div class="acts"><button type="button" class="go" data-a="pay" data-id="${esc(id)}">Cobrar</button>${wa.length>9?`<a class="a" target="_blank" rel="noopener" href="https://wa.me/${wa}?text=${encodeURIComponent(msg)}">Recordar por WhatsApp</a>`:''}</div>`}
   <div><h3>Perfumes</h3><ul class="list" style="margin-top:4px">${joined(s.items).map(i=>`<li><span class="m">${i.qty} × ${esc(i.name)}</span><span class="num">${usd(i.usd*i.qty)}</span></li>`).join('')}<li><b class="m">Total</b><span class="r num"><b>${usd(c.T.usd)}</b><br><span class="sm mut">${usd(c.T.bcv)} BCV</span></span></li></ul></div>
   <div><h3>Pagos recibidos</h3><ul class="list" style="margin-top:4px">${c.pays.map(p=>`<li><span class="m"><b class="num">${p.m==='bs'?bs(p.amt):usd(p.amt)}</b><br><span class="sm mut">${fd(p.date)} · ${M[p.m]||''}${p.m==='bs'?' a '+nf(p.rate,2,4):''}${p.ref?' · '+esc(p.ref):''}</span></span>${s.void?'':`<button type="button" class="txt" data-a="delpay" data-id="${esc(id)}" data-p="${esc(p.id)}">Borrar</button>`}</li>`).join('')||'<li class="mut">Todavía no ha pagado nada.</li>'}</ul></div>
   ${s.note?`<p><b>Nota:</b> ${esc(s.note)}</p>`:''}<div class="acts"><button type="button" data-a="edit" data-id="${esc(id)}">Editar datos</button><button type="button" class="${s.void?'':'bad'}" data-a="void" data-id="${esc(id)}">${s.void?'Recuperar venta':'Anular venta'}</button></div></div>`}},
 edit:{h:id=>{const a=find(id);if(!a)return'';const s=a.s;return`<form class="f">${X}<h2>Editar venta N° ${esc(s.n0)}</h2><div class="g2"><label>Cliente<input id="eC" value="${esc(s.client)}"></label><label>Teléfono<input id="eP" inputmode="tel" value="${esc(s.phone)}"></label></div><div class="g2"><label>Fecha<input id="eD" type="date" value="${esc(s.date)}"></label><label>Cuotas (1 = contado)<input id="eN" inputmode="numeric" value="${s.credit?s.n:1}"></label></div><div class="g2"><label>Cada cuántos días<input id="eE" inputmode="numeric" value="${s.every||15}"></label><label>Primera cuota<input id="eF" type="date" value="${esc(s.first)}"></label></div><label>Nota<input id="eT" value="${esc(s.note)}"></label><p class="hint">Si te equivocaste de perfume o de precio, anula la venta y hazla de nuevo.</p><p class="warn" id="eW"></p><button class="go big">Guardar cambios</button></form>`},
  async s(b,id){const n=+$('eN').value,ev=+$('eE').value;if(!(Number.isInteger(n)&&n>0&&n<61&&Number.isInteger(ev)&&ev>0&&ev<366&&$('eD').value&&$('eF').value)){$('eW').textContent='Revisa las fechas, las cuotas y los días.';return}
   if(await save(()=>upSale(id,{client:$('eC').value.trim(),phone:$('eP').value.trim(),date:$('eD').value,credit:n>1,n,every:ev,first:$('eF').value,note:$('eT').value.trim()}),b)){toast('Cambios guardados.');open_('acc',id)}}},
 prod:{h:id=>{const p=prods[id]||{},n=id?left(id):0,mv=Object.entries(p.moves||{}).filter(m=>!m[1].void).sort((a,b)=>b[1].at-a[1].at);return`<form class="f">${X}<h2>${id?'Producto':'Nuevo producto'}</h2>${id?`<div class="tot"><p class="t"><span>Disponibles</span><span>${n}</span></p></div><div class="acts"><button type="button" data-a="move" data-id="${esc(id)}" data-v="in">Llegó mercancía</button><button type="button" data-a="move" data-id="${esc(id)}" data-v="out">Se regaló o dañó</button><button type="button" data-a="move" data-id="${esc(id)}" data-v="fix">Corregir cantidad</button></div>`:''}
   <label>Nombre<input id="iN" value="${esc(p.name)}"></label><div class="g2"><label>Tipo<select id="iT">${TY.map(t=>`<option${t===p.type?' selected':''}>${t}</option>`).join('')}</select></label><label>Costo real c/u en $<input id="iC" inputmode="decimal" value="${p.cost?String(p.cost).replace('.',','):''}"></label></div><div class="g2"><label>Precio $ divisas<input id="iU" inputmode="decimal" value="${p.usd?raw(p.usd):''}"></label><label>Precio $ a tasa BCV<input id="iB" inputmode="decimal" value="${p.bcv?raw(p.bcv):''}"></label></div>${id?(l=>l.length>1?`<p class="hint">${l.map(x=>`${esc(lotName(x.lot))}: quedan ${x.left}, costo ${usd(x.unit)}`).join('<br>')}<br>Se vende primero lo del lote más viejo. El costo de arriba es el de ${esc(lotName(C.base(p)))}.</p>`:`<p class="hint">Todo es de ${esc(lotName(l[0].lot))}.</p>`)(lotsOf(id)):`<div class="g2"><label>¿Cuántos tienes?<input id="iQ" inputmode="numeric"></label><label>Lote<select id="iL">${lotOpts()}</select></label></div>`}
   <p class="hint" id="iH"></p><p class="warn" id="iW"></p><button class="go big">Guardar producto</button>
   ${mv.length?`<div><h3>Movimientos</h3><ul class="list" style="margin-top:4px">${mv.map(([k,m])=>`<li><span class="m"><b>${m.q>0?'+':''}${m.q}</b> ${({in:'Llegó mercancía',out:'Regalado o dañado',fix:'Corrección'})[m.k]||''}<br><span class="sm mut">${fd(m.date)}${m.lot?' · '+esc(lotName(m.lot)):''}${m.k==='in'&&m.cost?' · costo '+usd(m.cost):''}${m.note?' · '+esc(m.note):''}</span></span><button type="button" class="txt" data-a="delmove" data-id="${esc(id)}" data-p="${esc(k)}">Borrar</button></li>`).join('')}</ul></div>`:''}${id?`<button type="button" class="txt bad" data-a="off" data-id="${esc(id)}">Quitar del inventario</button>`:''}</form>`},
  i(){W.prod.nid='x'+uid();W.prod.r()},r(){const u=C.num($('iU').value),c=C.num($('iC').value,20),b=C.num($('iB').value);$('iH').textContent=u>0?(c>0?`Ganas ${usd(u-c)} por unidad (${Math.round((u-c)/c*100)}%). `:'')+(b>0?'':`Precio BCV calculado: ${usd(C.r2(u*ratio()))}.`):''},
  async s(b,id){const name=$('iN').value.trim(),q=id?0:+$('iQ').value;if(!name||!(Number.isInteger(q)&&q>=0)){$('iW').textContent=name?'Escribe la cantidad como número entero.':'Escribe el nombre del producto.';return}
   const v=(i,r)=>{const n=C.num($(i).value,r);return n>0?n:null},d={name,type:$('iT').value,cost:v('iC',20)||0,usd:v('iU'),bcv:v('iB')};
   if(!id)Object.assign(d,{qty:q,lot:$('iL').value,moves:{}});if(await save(()=>upProd(id||W.prod.nid,d),b)){close_();toast('Producto guardado.')}}},
 lot:{h:id=>{const n=!id,l=n?null:lotStats()[id],m=n?{name:'',date:C.today()}:lotMap()[id]||{name:'Otro lote',date:C.today()},r=(t,v,c)=>`<p class="${c||''}"><span>${t}</span><span class="num">${v}</span></p>`;
   return`<form class="f">${X}<h2>${n?'Lote nuevo':esc(m.name)}</h2>${n?'':`<div class="tot">${r('Recaudado',usd(l.paid),'t')}${r('Te deben',usd(l.owe))}${r('Total vendido',usd(l.rev)+' · '+l.sold+' und.')}${r('Ganancia de lo vendido',usd(l.rev-l.sc))}${r('Costó el lote',usd(l.cost)+' · '+l.bought+' und.')}${r('Falta por recuperar',usd(Math.max(0,l.cost-l.paid)))}${r('Queda sin vender',usd(l.stock)+' · '+l.left+' und.')}</div>`}
   <div class="g2"><label>Nombre<input id="lN" value="${esc(m.name)}" placeholder="Lote de febrero"></label><label>Fecha en que llegó<input id="lD" type="date" value="${esc(m.date)}"></label></div><p class="hint">${n?'Después, en cada perfume toca "Llegó mercancía" y elige este lote. ':''}Siempre se vende primero lo del lote con la fecha más vieja.</p><p class="warn" id="lW"></p><button class="go big">${n?'Crear lote':'Guardar cambios'}</button>
   ${n||!l.items.length?'':`<div><h3>Qué queda de este lote</h3><ul class="list" style="margin-top:4px">${l.items.sort((a,b)=>a.name.localeCompare(b.name,'es')).map(i=>`<li><span class="m">${esc(i.name)}</span><b class="num">${i.left}</b></li>`).join('')}</ul></div>`}</form>`},
  i(){W.lot.nid='l'+uid()},
  async s(b,id){const name=$('lN').value.trim(),date=$('lD').value;if(!name||!date){$('lW').textContent='Escribe el nombre y la fecha.';return}
   const d={lots:{[id||W.lot.nid]:{name,date}}};if(await save(()=>db.doc('settings/main')[conf.none?'set':'update'](d),b)){close_();toast(id?'Lote guardado.':'Lote creado.')}}},
 load:{h:()=>`<form class="f">${X}<h2>Cargar un archivo de datos</h2><p>Agrega ventas y mercancía viejas desde un archivo preparado. No borra ni cambia las ventas que ya anotaste.</p><label>Archivo<input id="fF" type="file" accept=".json,application/json" style="padding:9px 12px"></label><p class="warn" id="fW" role="status"></p><button class="go big">Cargar archivo</button></form>`,
  async s(b){const f=$('fF').files[0];if(!f){$('fW').textContent='Elige el archivo primero.';return}b.disabled=true;$('fW').textContent='Cargando…';
   try{const n=await Datos.agregar(JSON.parse(await f.text()));close_();toast(n?`Archivo cargado: ${n} ${n===1?'venta nueva':'ventas nuevas'}.`:'Archivo cargado. No traía ventas nuevas.')}catch{$('fW').textContent='No se pudo cargar. Revisa el archivo e inténtalo otra vez.';b.disabled=false}}},
 move:{h:a=>{const[id,k]=a.split('|'),p=prods[id];return p?`<form class="f">${X}<h2>${{in:'Llegó mercancía',out:'Se regaló o dañó',fix:'Corregir cantidad'}[k]}</h2><p>${esc(p.name)}. Hay ${left(id)} disponibles.</p><label>${k==='fix'?'¿Cuántos hay de verdad?':'¿Cuántas unidades?'}<input id="mQ" inputmode="numeric"></label>${k==='in'?`<div class="g2"><label>Lote<select id="mL">${lotOpts()}</select></label><label>Costo real c/u en $<input id="mC" inputmode="decimal" value="${p.cost?raw(p.cost):''}"></label></div>`:''}<label>Nota (opcional)<input id="mN"></label><p class="warn" id="mW"></p><button class="go big">Guardar</button></form>`:''},
  i(){W.move.mid=uid()},
  async s(b,a){const[id,k]=a.split('|'),t=$('mQ').value.trim(),n=+t,h=left(id);const q=k==='in'?n:k==='out'?-n:n-h;if(!t||!Number.isInteger(n)||n<0||k!=='fix'&&!n){$('mW').textContent='Escribe un número entero.';return}if(k==='out'&&n>h){$('mW').textContent=`Solo quedan ${h}.`;return}
   const base={k,date:C.today(),note:$('mN').value.trim(),at:Date.now()},ls=lotsOf(id),mv={};
   if(k==='in'){const c=C.num($('mC').value,20);if(!(c>=0)){$('mW').textContent='Escribe cuánto te costó cada uno.';return}mv[W.move.mid]={...base,q,lot:$('mL').value,cost:c}}
   else if(q>0){const l=ls[ls.length-1];mv[W.move.mid]={...base,q,lot:l.lot,cost:C.r2(l.unit*100)/100}}
   else C.take(ls,-q).forEach((l,i)=>mv[W.move.mid+i]={...base,q:-l.qty,lot:l.lot,cost:l.cost});
   if(!q||await save(()=>upProd(id,{moves:mv}),b)){toast('Inventario actualizado.');open_('prod',id)}}},
};
function open_(t,a){const h=W[t].h(a);if(!h)return dlgLate={t,a};dlgLate=null;dlg={t,a};setDlg(h);W[t].i?.(a);if(!$('dlg').open)$('dlg').showModal();$('dlg').scrollTop=0}
let dlgLate=null;const close_=()=>{dlg=null;dlgLate=null;if($('dlg').open)$('dlg').close()};$('dlg').addEventListener('close',()=>{dlg=null;document.body.append(T0)});

/* ---------- Excel ---------- */
async function excel(b){b.disabled=true;try{
  if(!window.XLSX)await new Promise((r,j)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';s.onload=r;s.onerror=j;document.head.append(s)});
  const w=XLSX.utils.book_new(),add=(n,r)=>XLSX.utils.book_append_sheet(w,XLSX.utils.json_to_sheet(r),n),r=C.r2;
  add('Cuentas',acc.map(({s,c})=>({'N°':s.n0,Fecha:fd(s.date),Cliente:s.client,'Teléfono':s.phone,Perfumes:names(s),Forma:s.credit?'Crédito':'Contado',Cuotas:c.n,'Total $ divisas':r(c.T.usd),'Total $ BCV':r(c.T.bcv),'Abonado $':r(c.paid),'Saldo $ divisas':r(c.bal),'Saldo $ BCV':r(c.balBcv),'Próxima cuota':fd(c.next),'Ganancia $':r(c.profit),Estado:s.void?'Anulada':c.done?'Pagada':c.late>0?'Vencida':'Pendiente',Nota:s.note})));
  add('Pagos',allPays().map(p=>({Fecha:fd(p.date),'N° venta':p.s.n0,Cliente:p.s.client,'Método':M[p.m],Monto:p.amt,Moneda:p.m==='bs'?'Bs':'$','Tasa BCV':p.rate,'Abona $ divisas':r(p.usd),'Pagó por Binance $':p.m==='binance'?p.amt:null,Referencia:p.ref})));
  add('Lotes',lotIds().map(k=>[k,lotStats()[k]]).map(([k,l])=>({Lote:lotName(k),Llegó:fd(lotMap()[k].date),Compradas:l.bought,Vendidas:l.sold,Quedan:l.left,'Costó $':r(l.cost),'Vendido $':r(l.rev),'Recaudado $':r(l.paid),'Por cobrar $':r(l.owe),'Ganancia de lo vendido $':r(l.rev-l.sc),'Falta por recuperar $':r(Math.max(0,l.cost-l.paid))})));
  add('Inventario',Object.entries(prods).filter(([,p])=>!p.off).map(([id,p])=>({Producto:p.name,Tipo:p.type,Disponible:left(id),Vendidos:sold[id]||0,'Costo $':p.cost,'Precio $ divisas':p.usd,'Precio $ BCV':p.bcv})));
  await dl.save({filename:`valyria-ventas-${C.today()}.xlsx`,data:new Blob([XLSX.write(w,{type:'array',bookType:'xlsx'})])});toast('Excel descargado.')}
 catch(e){if(e?.code!=='declined')toast('No se pudo descargar el Excel. Inténtalo otra vez.')}b.disabled=false}

/* ---------- eventos ---------- */
const A={
 rate:()=>open_('rate'),close:close_,acc:d=>open_('acc',d.id),pay:d=>open_('pay',d.id),edit:d=>open_('edit',d.id),prod:d=>open_('prod',d.id),lot:d=>open_('lot',d.id),load:()=>open_('load'),price:d=>open_('price',+d.k),move:d=>open_('move',d.id+'|'+d.v),
 add(d){const p=prods[d.id];if(left(d.id,1)<1)return;const i=draft.items.find(i=>i.id===d.id);if(i)i.qty++;else draft.items.push({id:d.id,name:p.name,qty:1,usd:p.usd||0,bcv:bcvOf(p),cost:p.cost||0});keep();vPick();vCart()},
 inc(d){const i=draft.items[d.k];if(left(i.id,1)>0)i.qty++;keep();vPick();vCart()},dec(d){if(--draft.items[d.k].qty<1)draft.items.splice(d.k,1);keep();vPick();vCart()},
 cart(){$('vender').classList.add('pay');vCart();scrollTo(0,0)},back(){$('vender').classList.remove('pay');vCart();scrollTo(0,0)},clear:clearSale,
 q(d){$(d.x+'A').value=d.v==='0'?'':d.v;if(d.x==='s'){draft.touched=true;vPay();keep()}else{W.pay.touched=true;W.pay.r(dlg.a)}},
 cf(d){cf=d.v;lim=60;vCuentas()},more(){lim+=100;vCuentas()},it(d){it=d.v;vInv()},xls:(d,b)=>excel(b),
 async void(d,b){const s=find(d.id).s,v=!s.void;if(!v&&s.items.some(i=>left(i.id)<s.items.reduce((t,x)=>t+(x.id===i.id?x.qty:0),0))){toast('No hay unidades suficientes para recuperar esta venta.');return}if(await save(()=>upSale(d.id,{void:v}),b))v?toast('Venta anulada.',()=>save(()=>upSale(d.id,{void:false}))):toast('Venta recuperada.')},
 async delpay(d,b){const f=v=>()=>upSale(d.id,{payments:{[d.p]:{void:v}}});if(await save(f(true),b))toast('Pago borrado.',()=>save(f(false)))},
 async delmove(d,b){const f=v=>()=>upProd(d.id,{moves:{[d.p]:{void:v}}});if(await save(f(true),b)){toast('Movimiento borrado.',()=>save(f(false)));open_('prod',d.id)}},
 async off(d,b){if(await save(()=>upProd(d.id,{off:true}),b)){close_();toast('Producto quitado.',()=>save(()=>upProd(d.id,{off:false})))}},
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b&&!b.disabled)A[b.dataset.a](b.dataset,b)});
$('dlg').addEventListener('submit',e=>{e.preventDefault();const b=e.target.querySelector('.go.big');if(!b.disabled)W[dlg.t].s(b,dlg.a)});
$('dlg').addEventListener('input',e=>{if(dlg?.t==='pay'){if(e.target.id==='yA')W.pay.touched=true;W.pay.r(dlg.a)}if(dlg?.t==='prod')W.prod.r()});
$('ticket').addEventListener('submit',e=>{e.preventDefault();if(!$('sSave').disabled)sell($('sSave'))});
$('ticket').addEventListener('input',e=>{const i=e.target.id;if(i==='sA')draft.touched=true;if(['sForm','sFirst'].includes(e.target.name)||i==='sN'||i==='sEvery')draft.touched=false;
  if(i==='sClient'){const s=acc.find(a=>a.s.phone&&a.s.client===e.target.value);if(s&&!$('sPhone').value)$('sPhone').value=s.s.phone}$('sWarn').textContent='';vPay();keep()});
$('vq').oninput=vPick;$('cq').oninput=()=>{lim=60;vCuentas()};$('iq').oninput=vInv;$('dayI').onchange=e=>{day=e.target.value===today?'':e.target.value;vHoy()};
function route(){const t=TABS.includes(location.hash.slice(1))?location.hash.slice(1):'hoy';for(const x of TABS)$(x).classList.toggle('on',x===t);document.querySelectorAll('nav a').forEach(a=>a.hash==='#'+t?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));scrollTo(0,0)}
addEventListener('hashchange',route);

/* ---------- borrador: sobrevive a recargas ---------- */
const vals=r=>Object.fromEntries([...r.querySelectorAll('input,select')].filter(e=>e.id).map(e=>[e.id,e.type==='radio'?e.checked:e.value]));
const put=v=>{for(const k in v||{}){const e=$(k);if(e)e.type==='radio'?e.checked=v[k]:e.value=v[k]}};
const state=()=>({draft,sale:vals($('ticket')),pick:$('vender').classList.contains('pay')});
function keep(){try{localStorage.setItem('valyria-borrador',JSON.stringify(state()))}catch{}}
function restore(s){if(!s?.draft?.items)return;draft=s.draft;put(s.sale);$('vender').classList.toggle('pay',!!s.pick&&draft.items.length>0)}

/* ---------- arranque ---------- */
$('sN').innerHTML=Array.from({length:11},(_,i)=>`<option value="${i+2}">${i+2} cuotas</option>`).join('');$('sPay').innerHTML=payHTML('s','¿Cuánto recibes ahora y cómo?');
let hotDlg=null;
function draw(){derive();$('imp').hidden=ready<3||!conf.none||sales.length>0||Object.keys(prods).length>0;vHoy();vPick();vCart();vCuentas();vInv();
  $('cl').innerHTML=[...new Set(sales.map(s=>s.client).filter(Boolean))].map(c=>`<option value="${esc(c)}">`).join('');
  const old=ready>=3&&conf.rateDate!==today;$('rateB').classList.toggle('old',old);$('rateB').textContent=rate()?(old?'Actualizar tasa BCV':'BCV '+nf(rate(),2,2)):'Poner tasa BCV';
  if(hotDlg&&ready>=3){const h=hotDlg;hotDlg=null;if(TABS&&W[h.t]){open_(h.t,h.a);if(dlg){put(h.v);if(h.t==='pay'){W.pay.pid=h.pid;W.pay.touched=h.touched;W.pay.r(h.a)}}}}
  else if(dlgLate)open_(dlgLate.t,dlgLate.a);else if(dlg&&W[dlg.t].live){const y=$('dlg').scrollTop;setDlg(W[dlg.t].h(dlg.a));$('dlg').scrollTop=y}}
async function start(h){
  let l=null;try{l=JSON.parse(localStorage.getItem('valyria-borrador'))}catch{}restore(h?.draft?h:l);if(h?.dlg)hotDlg=h.dlg;route();draw();
  const say=t=>$('state').textContent=t;db=Datos;dl={save:Datos.descargar};$('xls').hidden=false;
  const got={},t=setTimeout(()=>say('No hay conexión con tus datos todavía. Sigo intentando.'),10000);
  const ok=(k,s)=>{if(!s.metadata.fromCache)got[k]=1;const n=Object.keys(got).length;if(n!==ready&&n===3){clearTimeout(t);say(conf.none||Object.keys(prods).length?'':'Tu inventario está vacío. Agrega tu primer producto en Inventario.')}
    if(k==='c'&&n===3&&!conf.none&&ready<3&&!draft.touched&&!$('sR').value)$('sR').value=String(rate()).replace('.',',');ready=n;if(ready===3&&!$('sR').value&&rate())$('sR').value=String(rate()).replace('.',',');draw()};
  db.doc('catalog/main').onSnapshot(s=>{noCat=!s.exists;prods=s.data()?.items||{};ok('p',s)});
  db.collection('sales').onSnapshot(s=>{sales=s.docs.map(d=>({...d.data(),id:d.id})).filter(s=>Array.isArray(s.items));ok('s',s)});
  db.doc('settings/main').onSnapshot(s=>{conf=s.exists?s.data():{none:1};ok('c',s)});Datos.iniciar()}
setInterval(()=>{if(C.today()!==today)draw()},60000);
$('impF').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;$('impW').textContent='Cargando…';
  try{const d=JSON.parse(await f.text());await Datos.importar(d);$('impW').textContent='';toast('Datos cargados.')}
  catch(x){$('impW').textContent=x?.code==='ya-hay-datos'?'Aquí ya hay datos guardados. Recarga la página.':'No se pudo cargar. Revisa que sea el archivo valyria-datos.json.'}};
start();
}
