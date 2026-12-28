/** Página de ventas e inventario. Su código está en public/assets/js/ventas/ */
export const PAGINA = `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8">
<title>Ventas e inventario Valyria</title>
<meta name="robots" content="noindex,nofollow">
<link rel="icon" href="/favicon.png">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<link href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;500;600;700&family=Marcellus&display=swap" rel="stylesheet">
<style>
:root{color-scheme:light dark;--bg:light-dark(#fff,#131210);--ink:light-dark(#16130d,#f4efe4);--mut:light-dark(#686153,#b0a894);--line:light-dark(#e2ddd0,#38342a);--soft:light-dark(#f6f3ea,#1f1d18);--gold:light-dark(#8a6414,#e0b95a);--fill:#d9ae4c;--red:light-dark(#b3261e,#ff9b8f);--ok:light-dark(#24653c,#8fd3a5)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.45 "Hanken Grotesk",system-ui,sans-serif;overflow-x:clip;padding-bottom:calc(76px + env(safe-area-inset-bottom,0px))}
h1,h2,h3,p{margin:0}h2{font:400 26px/1.1 Marcellus,Georgia,serif}h3{font-size:16px}
button,input,select{font:inherit;color:inherit}
input:not([type=radio]),select{width:100%;height:46px;border:1px solid var(--mut);border-radius:8px;background:var(--bg);padding:0 12px}
input[type=date]{appearance:none;-webkit-appearance:none}
button{cursor:pointer;min-height:44px;border:1px solid var(--mut);border-radius:8px;background:none;padding:0 14px;font-weight:600}
button:disabled{opacity:.45;cursor:default}
:focus-visible{outline:3px solid var(--fill);outline-offset:2px}
.go{background:var(--fill);border-color:var(--fill);color:#16130d}.go.big{width:100%;min-height:52px;font-size:17px}
.txt{border:0;color:var(--gold);padding:0 6px}.bad{color:var(--red)}.okc{color:var(--ok)}.mut{color:var(--mut)}small,.sm{font-size:14px}
label{display:block;font-size:14px;font-weight:600}label input,label select{margin-top:4px;font-weight:400;font-size:16px}
.num{font-variant-numeric:tabular-nums;white-space:nowrap}
.wrap{max-width:1200px;margin:auto;padding-inline:max(16px,env(safe-area-inset-left,0px)) max(16px,env(safe-area-inset-right,0px))}
header{background:#16130d;color:#f4efe4;padding-top:env(safe-area-inset-top,0px)}
header .wrap{display:flex;align-items:center;gap:20px;min-height:64px}
.volver{color:#cfc7b4;text-decoration:none;font-weight:600;font-size:15px;min-height:44px;display:grid;place-items:center}
header h1{font:400 23px/1 Marcellus,Georgia,serif;color:#e6c677;margin-right:auto}
#rateB{border-color:#6b5a2f;font-size:14px}#rateB.old{background:var(--fill);color:#16130d}
nav{position:fixed;z-index:5;inset:auto 0 0;background:#16130d;color:#cfc7b4;display:flex;padding-bottom:env(safe-area-inset-bottom,0px)}
nav a{flex:1;text-align:center;color:inherit;text-decoration:none;font-weight:600;font-size:14px;padding:20px 2px 18px;border-top:3px solid transparent}
nav a[aria-current]{color:#e6c677;border-color:#e6c677}
main>section{display:none}main>section.on{display:block}
.pad{padding-block:22px 36px}
#state{padding:12px 16px;background:var(--soft);text-align:center}#state:empty{display:none}
.hero{background:#16130d;color:#f4efe4;padding-block:14px 30px}
.hero .big{font:400 clamp(46px,11vw,84px)/1 Marcellus,Georgia,serif;color:#e6c677}
.hgrid{display:grid;gap:26px}
.kp{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}.kp b{display:block;font-size:25px;line-height:1.2;font-weight:600}.kp span{font-size:14px;color:#cfc7b4}.kp .r{color:#ff9b8f}
.meth{display:grid;gap:12px;margin-top:20px}.meth>div{display:grid;grid-template-columns:1fr auto;gap:2px 12px;font-size:15px}.bar{grid-column:1/-1;height:8px;background:#3a3427;border-radius:4px}.bar i{display:block;height:100%;background:var(--fill);border-radius:4px}
.meth small{color:#cfc7b4}
.two{display:grid;gap:34px}
.list{list-style:none;margin:10px 0 0;padding:0;border-top:1px solid var(--line)}
.list>li{border-bottom:1px solid var(--line);display:flex;gap:12px;align-items:center;padding:10px 0}
.list .m{flex:1}.list .r{text-align:right}.list b{font-weight:600}
.row{all:unset;cursor:pointer;display:flex;flex:1;gap:12px;align-items:center;min-height:48px}.row:focus-visible{outline:3px solid var(--fill)}
.head{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin-bottom:12px}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin-block:12px}.chips button{border-radius:22px;font-size:14px;border-color:var(--line)}.chips button[aria-pressed=true]{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.empty{padding:26px 0;color:var(--mut)}
.q{min-width:34px;height:34px;border-radius:17px;background:var(--soft);display:inline-grid;place-items:center;font-weight:700;padding:0 8px}.q.z{color:var(--red)}
.seg{border:0;padding:0;margin:0}.seg legend{font-size:14px;font-weight:600;padding:0 0 4px}.seg div{display:flex;border:1px solid var(--mut);border-radius:8px;overflow:hidden}
.seg label{flex:1;position:relative;font-size:15px;display:grid;place-items:center;min-height:46px;text-align:center;cursor:pointer;padding:0 6px}.seg label+label{border-left:1px solid var(--line)}
.seg input{position:absolute;opacity:0;inset:0;width:100%;height:100%;margin:0;cursor:pointer}.seg label:has(:checked){background:var(--ink);color:var(--bg)}.seg label:has(:focus-visible){outline:3px solid var(--fill);outline-offset:-3px}
.f{display:grid;gap:16px}.g2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.step{display:flex;align-items:center;gap:4px}.step button{width:44px;padding:0;font-size:20px}.step b{min-width:26px;text-align:center}
.tot{background:var(--soft);border-radius:10px;padding:14px;display:grid;gap:4px}.tot p{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap}.tot .t{font-size:22px;font-weight:700}
.warn{color:var(--red);font-size:14px}.warn:empty,.hint:empty{display:none}.hint{font-size:14px;color:var(--mut)}
#cartbar{position:fixed;inset:auto 0 calc(63px + env(safe-area-inset-bottom,0px));z-index:4;background:var(--fill);color:#16130d;border:0;border-radius:0;min-height:54px;width:100%;font-size:17px}
#vender.pay #pick{display:none}#vender:not(.pay) #ticket{display:none}
dialog{border:0;border-radius:14px;background:var(--bg);color:var(--ink);width:min(560px,calc(100vw - 20px));max-height:92dvh;padding:20px;overflow:auto}dialog::backdrop{background:#0009}
dialog .x{justify-self:end;margin:-6px -6px -10px 0}.acts{display:flex;flex-wrap:wrap;gap:8px}.acts>*{flex:1 1 auto}
.a{display:inline-grid;place-items:center;min-height:44px;border:1px solid var(--mut);border-radius:8px;padding:0 14px;font-weight:600;color:inherit;text-decoration:none}
#toast{position:fixed;border:2px solid var(--fill);z-index:9;left:50%;translate:-50%;top:calc(8px + env(safe-area-inset-top,0px));background:var(--ink);color:var(--bg);border-radius:10px;padding:6px 8px 6px 16px;display:flex;align-items:center;gap:8px;width:max-content;max-width:calc(100vw - 32px);min-height:48px}#toast[hidden],[hidden]{display:none!important}#toast .txt{color:inherit;text-decoration:underline}
.kp.in b{color:var(--ink)}.kp.in span{color:var(--mut)}
@media(min-width:900px){
body{padding-bottom:0}nav{position:static;background:none;padding:0}nav a{padding:22px 16px 18px;font-size:16px}header .wrap{min-height:66px}#rateB{order:3}
.hgrid{grid-template-columns:5fr 6fr;align-items:end}.hero{padding-block:30px 40px}.two{grid-template-columns:repeat(2,minmax(0,1fr));gap:56px}.kp.in{grid-template-columns:repeat(4,minmax(0,1fr))}
#vender .cols{display:grid;grid-template-columns:minmax(0,1fr) 430px;gap:48px;align-items:start}#vender #pick,#vender #ticket{display:block!important}#cartbar,#back{display:none!important}}
</style></head><body>
<header><div class="wrap"><a class="volver" href="/admin">‹ Panel</a><h1>Ventas</h1>
<nav aria-label="Secciones"><a href="#hoy">Hoy</a><a href="#vender">Vender</a><a href="#cuentas">Cuentas</a><a href="#inventario">Inventario</a></nav>
<button id="rateB" type="button" data-a="rate">Tasa BCV</button></div></header>
<div id="state" role="status">Cargando tus datos…</div>
<div id="imp" class="wrap pad" hidden><h2>Carga tus datos</h2><p style="margin:8px 0 14px">Elige el archivo valyria-datos.json para traer tus productos, ventas y tasa. Esto se hace una sola vez.</p><label>Archivo de datos<input id="impF" type="file" accept=".json,application/json" style="padding:9px 12px"></label><p class="warn" id="impW" role="status" style="margin-top:8px"></p></div>
<main>
<section id="hoy">
 <div class="hero"><div class="wrap hgrid"><div><p>Total recaudado</p><p class="big num" id="hTot">$0</p><div class="meth" id="hMeth"></div></div><div class="kp" id="hK"></div></div></div>
 <div class="wrap pad two"><div><div class="head"><h2>A quién cobrar</h2></div><ul class="list" id="hDue"></ul></div>
 <div><div class="head"><h2>Cierre del día</h2><input id="dayI" type="date" aria-label="Día del cierre" style="width:170px"></div><div id="hDay"></div></div></div>
</section>
<section id="vender"><div class="wrap pad cols">
 <div id="pick"><h2>Nueva venta</h2><p class="hint" style="margin:6px 0 12px">Toca cada perfume que se lleva el cliente.</p><input id="vq" type="search" placeholder="Buscar perfume" aria-label="Buscar perfume" autocomplete="off"><ul class="list" id="vList"></ul></div>
 <form id="ticket" class="f" autocomplete="off"><div class="f">
  <div class="head" style="margin:0"><h2 id="tTitle">Venta</h2><button type="button" class="txt" id="back" data-a="back">Agregar más perfumes</button></div>
  <ul class="list" id="tItems" style="margin:0"></ul>
  <div class="tot" id="tTot"></div>
  <fieldset class="seg"><legend>¿Cómo paga?</legend><div><label><input type="radio" name="sForm" id="sCont" value="0" checked>De contado</label><label><input type="radio" name="sForm" id="sCred" value="1">A crédito</label></div></fieldset>
  <div id="credBox" class="f" hidden><div class="g2"><label>Número de cuotas<select id="sN"></select></label><label>Cada cuántos días<select id="sEvery"><option value="7">7 días</option><option value="15" selected>15 días</option><option value="30">30 días</option></select></label></div>
   <fieldset class="seg"><legend>La primera cuota la paga</legend><div><label><input type="radio" name="sFirst" id="sF0" value="0" checked>Hoy mismo</label><label><input type="radio" name="sFirst" id="sF1" value="1">Más adelante</label></div></fieldset><p class="hint" id="sPlan"></p></div>
  <div class="g2"><label>Cliente<input id="sClient" list="cl" placeholder="Nombre"></label><label>Teléfono (opcional)<input id="sPhone" inputmode="tel" placeholder="0412…"></label></div><datalist id="cl"></datalist>
  <div id="sPay"></div>
  <details><summary class="sm">Cambiar la fecha o agregar una nota</summary><div class="g2" style="margin-top:12px"><label>Fecha (vacía = hoy)<input id="sDate" type="date"></label><label>Nota<input id="sNote"></label></div></details>
  <p class="warn" id="sWarn" role="alert"></p><button class="go big" id="sSave">Guardar venta</button><button type="button" class="txt" data-a="clear">Vaciar esta venta</button>
 </div></form></div><button id="cartbar" type="button" data-a="cart" hidden></button></section>
<section id="cuentas"><div class="wrap pad"><div class="head"><h2>Cuentas</h2></div><input id="cq" type="search" placeholder="Buscar cliente, perfume o N° de venta" aria-label="Buscar cuenta"><div class="chips" id="cF"></div><div id="cSum"></div><ul class="list" id="cList"></ul></div></section>
<section id="inventario"><div class="wrap pad"><div class="head"><h2>Inventario</h2><div class="acts"><button type="button" data-a="xls" id="xls" hidden>Descargar Excel</button><button type="button" class="go" data-a="prod">Nuevo producto</button></div></div><div class="kp in" id="iK" style="margin-block:18px"></div><div class="head" style="margin:26px 0 0"><h3>Lotes</h3><button type="button" class="txt" data-a="lot">Lote nuevo</button></div><ul class="list" id="iLots" style="margin:0 0 26px"></ul><input id="iq" type="search" placeholder="Buscar producto" aria-label="Buscar producto"><div class="chips" id="iF"></div><ul class="list" id="iList"></ul><button type="button" class="txt" data-a="load" style="margin-top:16px">Cargar un archivo de datos</button></div></section>
</main>
<dialog id="dlg"></dialog><div id="toast" role="status" hidden></div>
<script src="/assets/js/ventas/calc.js"></script><script src="/assets/js/ventas/datos.js"></script><script src="/assets/js/ventas/app.js"></script></body></html>
`;
