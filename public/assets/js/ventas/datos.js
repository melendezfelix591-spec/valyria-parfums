// Conexión de Ventas e inventario con la base de datos de la tienda (/api/ventas).
const Datos=(()=>{
 let docs={},listo=false;const oyentes=[];
 const foto=p=>p==='sales'
  ?{docs:Object.keys(docs).filter(k=>k.startsWith('sales/')).map(k=>({id:k.slice(6),data:()=>docs[k].data})),metadata:{fromCache:false}}
  :{exists:!!docs[p],data:()=>docs[p]?.data,metadata:{fromCache:false}};
 const toca=(p,cambios)=>cambios.some(k=>k===p||p==='sales'&&k.startsWith('sales/'));
 const avisar=cambios=>{for(const o of oyentes)if(!cambios||toca(o.p,cambios))o.f(foto(o.p))};
 async function pedir(cuerpo){
  const r=await fetch('/api/ventas',cuerpo?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(cuerpo)}:{cache:'no-store'});
  if(r.status===401){location.href='/admin/login';throw Object.assign(new Error('sesion'),{code:'sesion'})}
  const d=await r.json();if(!r.ok)throw Object.assign(new Error(d.error),{code:d.error});return d}
 // Nunca se cambia una versión nueva por una más vieja (una lectura puede llegar tarde).
 function recibir(lista){const c=[];for(const d of lista)if(!docs[d.path]||d.v>docs[d.path].v){docs[d.path]=d;c.push(d.path)}return c}
 async function leer(){const c=recibir((await pedir()).docs);if(!listo){listo=true;avisar()}else if(c.length)avisar(c)}
 async function guardar(op,path,data){const{doc}=await pedir({op,path,data});const c=recibir([doc]);if(c.length)avisar(c);return doc.data}
 const revisar=()=>leer().catch(()=>{if(!listo)setTimeout(revisar,4000)});
 setInterval(()=>{if(listo&&!document.hidden)revisar()},60000);
 document.addEventListener('visibilitychange',()=>{if(listo&&!document.hidden)revisar()});
 const oir=p=>f=>{oyentes.push({p,f});if(listo)f(foto(p))};
 return{
  iniciar:revisar,
  importar:async data=>{await pedir({op:'import',data});await leer()},
  agregar:async data=>{const{ventas}=await pedir({op:'add',data});await leer();return ventas},
  doc:p=>({set:d=>guardar('set',p,d),update:d=>guardar('update',p,d),onSnapshot:oir(p)}),
  collection:p=>({onSnapshot:oir(p)}),
  descargar({filename,data}){const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)}}
})();
