// Pantalla de quien vende: entrada, Vender, Deudas y Caja. Las ventas sin internet quedan en el teléfono y se envían solas.
const $=i=>document.getElementById(i),ESPERA=15000;
const cs=n=>'C$ '+(Math.round(n*100)/100).toLocaleString('en-US',{minimumFractionDigits:n%1?2:0,maximumFractionDigits:2});
const cifra=(t,n,s='')=>`<div class="cifra"><span>${t}</span><b>${n}</b>${s?`<small>${s}</small>`:''}</div>`;
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const r2=n=>Math.round((n+Number.EPSILON)*100)/100;
const uid=()=>crypto.randomUUID?crypto.randomUUID():[...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,'0')).join('');
const lee=(k,d)=>{try{return JSON.parse(localStorage.getItem('mdm_'+k))??d}catch(e){return d}};
const pon=(k,v)=>{if(v===null)localStorage.removeItem('mdm_'+k);else localStorage.setItem('mdm_'+k,JSON.stringify(v))};
let S={token:lee('token',''),d:lee('datos',null),fotos:lee('fotos',{})},car={},vista='vender',ultima=null,cambios=0;
const admin=()=>!!S.d&&S.d.usuario.rol==='Admin',mira=()=>!!S.d&&S.d.usuario.rol!=='Vendedor';   // mira = ve reportes; solo el Admin cambia

// ---------- Servidor ----------
async function api(f,...a){
 let r;const c=new AbortController(),t=setTimeout(()=>c.abort(),ESPERA);
 try{const q=await fetch(API_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({t:S.token,f,a}),signal:c.signal});r=await q.json()}
 catch(e){const x=new Error('Sin internet. No se guardó; toque otra vez cuando vuelva la señal.');x.red=true;throw x}
 finally{clearTimeout(t)}
 if(r.ok)return r.r;
 const x=new Error(String(r.e).replace(/^(SESION|SIN_CAJA): /,''));x.sesion=/^SESION/.test(r.e);x.sinCaja=/^SIN_CAJA/.test(r.e);
 if(x.sesion)entrada(x.message);
 throw x}
async function refresca(){
 const c=cambios;let d;
 try{d=await api('datosVenta')}catch(e){if(!e.red&&!e.sesion)avisa(e.message);estado(e.red);return false}
 if(c!==cambios)return refresca();   // hubo una venta mientras llegaba: esos datos ya son viejos
 S.d=d;pon('datos',d);estado();pinta();traeFotos();return true}
async function traeFotos(){
 const f=S.d.productos.filter(p=>p.foto&&(S.fotos[p.id]||{}).v!==p.foto);if(!f.length)return;
 try{const r=await api('fotos',f.map(p=>p.id));f.forEach(p=>{S.fotos[p.id]={v:p.foto,f:r[p.id]||''}});try{pon('fotos',S.fotos)}catch(e){}pinta()}catch(e){}}

// ---------- Ventas guardadas en el teléfono ----------
const cola=()=>lee('cola',[]);
function enCola(id){return cola().reduce((s,v)=>s+v.items.filter(x=>x.id===id).reduce((a,x)=>a+x.cantidad,0),0)}
function deudaCola(id){return cola().filter(v=>v.tipo==='FIADO'&&v.id_trabajador===id).reduce((s,v)=>s+v.total,0)}
const debe=t=>r2(t.debe+deudaCola(t.id));
let enviando=false;
async function envia(){
 if(enviando||!cola().length||!S.token||navigator.onLine===false)return;enviando=true;let alguna=false,corte=false;
 try{for(const v of cola()){
  if(corte)break;
  if(!cola().some(x=>x.clave===v.clave))continue;   // la deshicieron mientras tanto
  pon('cola',cola().map(x=>x.clave===v.clave?{...x,intentada:true}:x));
  try{await api('registrarVenta',{...v,sin_internet:true});cambios++;aplica(v);pon('cola',cola().filter(x=>x.clave!==v.clave));alguna=true}
  catch(e){if(e.red||e.sesion||e.sinCaja)corte=true;pon('cola',cola().map(x=>x.clave===v.clave?{...x,error:e.red?'':e.message}:x))}
 }}finally{enviando=false}
 estado();if(alguna){avisa('Ventas guardadas enviadas.');refresca()}}
function aplica(v,signo=1){v.items.forEach(x=>{const p=pr(x.id);if(p)p.existencia-=signo*x.cantidad});const t=S.d.trabajadores.find(t=>t.id===v.id_trabajador);if(t&&v.tipo==='FIADO')t.debe=r2(t.debe+signo*v.total);pon('datos',S.d)}
function estado(sinRed){
 const n=cola().length,e=$('estado'),m=cola().find(v=>v.error);if(sinRed!==undefined)S.sinRed=sinRed;else S.sinRed=navigator.onLine===false;
 const txt=n?`${n===1?'1 venta guardada':n+' ventas guardadas'} en este teléfono. ${m?m.error:S.sinRed?'Se envían al volver la señal.':'Toque para enviar.'}`:S.sinRed?'Sin internet. Puede seguir vendiendo.':'';
 e.textContent=txt;e.hidden=!txt||!S.d||$('cabeza').hidden}
$('estado').onclick=()=>{envia();if(!cola().length)refresca()};
addEventListener('online',()=>{estado();envia().then(()=>refresca())});addEventListener('offline',()=>estado());
setInterval(()=>envia(),30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&S.token&&S.d&&!$('cabeza').hidden){envia();refresca()}});

// ---------- Entrada ----------
function sale(){S.token='';S.d=null;car={};ultima=null;pon('token',null);pon('datos',null)}
// Cada persona tiene siempre el mismo color.
const TONOS=['#1c4fc0','#b4481a','#0f766e','#8a3d9c','#a3254f','#4a6212'],tono=n=>TONOS[[...String(n)].reduce((s,c)=>(s*31+c.codePointAt(0))%9973,7)%TONOS.length];
async function entrada(msg=''){
 S.token='';pon('token',null);if($('d').open)$('d').close();
 ['vender','deudas','caja','mas','cabeza','menu','listo','estado'].forEach(i=>$(i).hidden=true);document.body.classList.add('afuera');document.body.classList.remove('conlista');
 const e=$('entrada');e.hidden=false;let nombres=lee('nombres',[]),quien='',pin=false;const h=new Date().getHours(),saludo=h<12?'Buenos días':h<18?'Buenas tardes':'Buenas noches';
 e.innerHTML=`<div class="escena"><h1>Miscelánea <span>Doña María</span></h1>${REPISA}</div><div class="puerta" id="puerta"></div>`;const z=$('puerta');
 const r=()=>{quien='';const u=lee('ultimo',''),l=[...nombres].sort((a,b)=>(b.nombre===u)-(a.nombre===u));document.body.classList.remove('conclave');
  z.innerHTML=`<h2>${saludo}</h2><p>¿Quién va a vender?</p>${msg?`<p class="nota" role="alert">${esc(msg)}</p>`:''}<div class="gente">${l.map(n=>`<button class="persona" data-n="${esc(n.nombre)}">${cara(n.nombre)}<span>${esc(n.nombre)}</span></button>`).join('')}</div><button class="sec" data-n="">Soy el administrador</button>`;
  z.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>{const n=nombres.find(x=>x.nombre===b.dataset.n);quien=n?n.nombre:'ADMIN';pin=!!n&&n.pin;msg='';clave()})};
 const entrar=async c=>{const x=await api('iniciarSesion',quien==='ADMIN'?'Admin':quien,c);S.token=x.token;pon('token',x.token);if(quien!=='ADMIN')pon('ultimo',quien);if(S.d&&S.d.usuario.id!==x.usuario.id){S.d=null;car={};ultima=null}
  if(x.usuario.cambiar)await cambiaClave(true);await entra()};
 const falla=x=>x.red?'Sin internet. Para entrar se necesita señal.':x.message;
 const clave=()=>{const ad=quien==='ADMIN',n=ad?'Administrador':quien;document.body.classList.add('conclave');
  z.innerHTML=`<div class="yo">${cara(n)}<div><h2>${esc(n)}</h2><button type="button" class="volver" id="otro">${ad?'Volver':'No soy yo'}</button></div></div>`+(pin?`<p id="pide">Marque su PIN de 6 números</p><div class="puntos" id="puntos" role="img">${'<i></i>'.repeat(6)}</div><p class="error" role="alert"></p><div class="pad" id="pin">${[1,2,3,4,5,6,7,8,9,'',0,'←'].map(k=>k===''?'<span></span>':`<button type="button" data-k="${k}" ${k==='←'?'aria-label="Borrar"':''}>${k}</button>`).join('')}</div>`
   :`<form><input name="username" autocomplete="username" value="${esc(quien)}" hidden><label for="clave">Contraseña</label><div class="ojo"><input id="clave" type="password" autocomplete="current-password" required><button type="button" id="vera" aria-pressed="false">Ver</button></div><p class="error" role="alert"></p><button class="grande principal">Entrar</button></form>`);
  $('otro').onclick=r;const er=z.querySelector('.error');
  if(!pin){$('clave').focus();$('vera').onclick=()=>{const v=$('clave').type==='password';$('clave').type=v?'text':'password';$('vera').textContent=v?'Tapar':'Ver';$('vera').setAttribute('aria-pressed',v)};
   z.querySelector('form').onsubmit=async ev=>{ev.preventDefault();const b=z.querySelector('.grande');if(b.disabled)return;b.disabled=true;b.textContent='Entrando…';er.textContent='';try{await entrar($('clave').value)}catch(x){if(er.isConnected){er.textContent=falla(x);b.disabled=false;b.textContent='Entrar'}}};return}
  let v='',va=false;const dibuja=()=>{$('puntos').querySelectorAll('i').forEach((p,i)=>p.className=i<v.length?'si':'');$('puntos').setAttribute('aria-label',v.length+' de 6 números')};dibuja();
  // Al sexto número entra solo: no hace falta otro botón.
  const marca=async k=>{if(va||!$('pin'))return;er.textContent='';if(k==='←')v=v.slice(0,-1);else if(v.length<6)v+=k;dibuja();if(v.length<6||k==='←')return;
   va=true;$('pin').classList.add('espera');$('pide').textContent='Entrando…';try{await entrar(v)}catch(x){if(er.isConnected){er.textContent=falla(x);$('puntos').classList.add('mal');setTimeout(()=>$('puntos')&&$('puntos').classList.remove('mal'),450);$('pin').classList.remove('espera');$('pide').textContent='Marque su PIN de 6 números'}}v='';va=false;if($('puntos'))dibuja()};
  $('pin').onclick=ev=>{const b=ev.target.closest('button');if(b)marca(b.dataset.k)};document.onkeydown=ev=>{if(!$('pin')||$('d').open)return;if(/^\d$/.test(ev.key))marca(ev.key);else if(ev.key==='Backspace')marca('←')}};
 r();try{const p=await api('pantallaEntrada');nombres=p.usuarios;pon('nombres',nombres);if(!quien)r()}catch(x){if(!quien){msg=msg||falla(x);r()}}}
async function entra(){
 if(!S.d&&!(await refresca())){entrada('No se pudieron traer los datos. Entre otra vez.');return}
 document.body.classList.remove('afuera','conclave');$('entrada').hidden=true;$('entrada').innerHTML='';$('cabeza').hidden=$('menu').hidden=false;$('yo').textContent=S.d.usuario.nombre;$('yo').dataset.i=S.d.usuario.nombre[0];$('vmas').hidden=!mira();$('vmas').lastElementChild.textContent=admin()?'Más':'Reportes';
 ve('vender');estado();refresca();envia()}
function cambiaClave(obligada){return new Promise(ok=>{
 const ad=!S.d?null:mira();
 forma(obligada?'Ponga su clave propia':'Cambiar mi clave',[{k:'a',t:obligada?'Clave temporal que le dieron':'Clave actual',tipo:'clave'},{k:'n',t:'Clave nueva',tipo:'claveNueva',nota:ad===null?'Si solo vende, 6 números. Si ve reportes, 8 o más con letras y números.':ad?'8 o más, con letras y números.':'6 números.'},{k:'r',t:'Repita la clave nueva',tipo:'claveNueva'}],'Guardar clave',
  async v=>{if(v.n!==v.r)throw new Error('Las dos claves nuevas no son iguales.');await api('cambiarMiClave',v.a,v.n);cierra();avisa('Clave cambiada.');ok()},{fija:obligada})})}
$('yo').onclick=()=>{abre(`<h2>${esc(S.d.usuario.nombre)}</h2><button class="sec" id="cc">Cambiar mi clave</button><button class="sec" id="sa">Salir</button><p class="error" role="alert"></p>`);
 $('cc').onclick=()=>cambiaClave();$('sa').onclick=async()=>{if(cola().length){await envia();if(cola().length){$('d').querySelector('.error').textContent='Hay ventas sin enviar en este teléfono. Envíelas antes de salir.';return}}
  try{await api('cerrarSesion')}catch(e){}sale();entrada()}};

// ---------- Piezas comunes ----------
function cierra(){if($('d').open)$('d').close()}
function abre(h,fija){$('d').dataset.fija=fija?'1':'';$('d').innerHTML=h+(fija?'':'<button class="sec" data-x>Cerrar</button>');if(!$('d').open)$('d').showModal();if(!$('d').querySelector('form'))$('d').focus();$('d').scrollTop=0}
$('d').onclick=e=>{if((e.target===$('d')&&!$('d').dataset.fija)||e.target.closest('[data-x]'))cierra()};
$('d').oncancel=e=>{if($('d').dataset.fija)e.preventDefault()};
let reloj;function avisa(m,des){$('listo').hidden=false;$('listo').firstElementChild.textContent=m;$('listo').lastElementChild.hidden=!des;clearTimeout(reloj);reloj=setTimeout(()=>$('listo').hidden=true,des?8000:4000)}
/** Botón que trabaja una sola vez y muestra el error debajo. */
function boton(b,hacer,err){b.onclick=async()=>{const t=b.textContent;b.disabled=true;b.textContent='Guardando…';const p=err||$('d').querySelector('.error');if(p)p.textContent='';
 try{await hacer()}catch(e){if(p&&p.isConnected)p.textContent=e.message;else if(!e.sesion)avisa(e.message)}finally{if(b.isConnected){b.disabled=false;b.textContent=t}}}}
/** Formulario: campos [{k,t,tipo,v,op,nota,falta}]; hacer(valores) guarda o lanza el error que se muestra. */
function forma(tit,campos,txt,hacer,o={}){
 abre(`<h2>${esc(tit)}</h2>${o.antes||''}<form>${campos.map(c=>{const id='f_'+c.k,n=c.nota?`<small>${esc(c.nota)}</small>`:'';
  if(c.tipo==='si')return `<label class="marca"><input type="checkbox" id="${id}" ${c.v?'checked':''}>${esc(c.t)}</label>`;
  if(c.tipo==='lista')return `<label>${esc(c.t)}${n}<select id="${id}">${c.op.map(([v,t])=>`<option value="${esc(v)}" ${String(v)===String(c.v)?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
  const at=c.tipo==='plata'?'type="number" step="0.01" min="0" inputmode="decimal"':c.tipo==='entero'?'type="number" step="1" min="0" inputmode="numeric"':c.tipo==='tel'?'type="tel" inputmode="numeric"':c.tipo==='dia'?'type="date"':c.tipo==='clave'?'type="password" autocomplete="current-password"':c.tipo==='claveNueva'?'type="password" autocomplete="new-password"':'type="text" maxlength="120"';
  return `<label>${esc(c.t)}${n}<input id="${id}" ${at} value="${esc(c.v)}" ${c.falta?'':'required'}></label>`}).join('')}<p class="error" role="alert"></p><button class="grande principal">${esc(txt)}</button></form>${o.despues||''}`,o.fija);
 const f=$('d').querySelector('form'),b=f.querySelector('.grande');
 f.onsubmit=async e=>{e.preventDefault();if(b.disabled)return;const v={};campos.forEach(c=>v[c.k]=c.tipo==='si'?$('f_'+c.k).checked:$('f_'+c.k).value);
  b.disabled=true;b.textContent='Guardando…';f.querySelector('.error').textContent='';
  try{await hacer(v)}catch(x){const p=f.querySelector('.error');if(p.isConnected)p.textContent=x.message}finally{if(b.isConnected){b.disabled=false;b.textContent=txt}}}}
function teclado(tit,ok,o={}){
 let v='';abre(`<h2>${esc(tit)}</h2><div class="lcd"><span class="total" id="tv">0</span></div><p class="error" role="alert"></p><div class="pad">${[1,2,3,4,5,6,7,8,9,o.punto?'.':'Borrar',0,o.punto?'←':'Listo'].map(k=>`<button data-k="${k}" ${k==='←'?'aria-label="Borrar"':''}>${k}</button>`).join('')}</div>${o.max?`<button class="sec" id="todo">Paga todo: ${cs(o.max)}</button>`:''}${o.punto?`<button class="grande principal" id="tl" style="margin-top:8px">${esc(o.txt||'Listo')}</button>`:''}`);
 const er=$('d').querySelector('.error'),mal=()=>o.max&&+v>o.max?'No puede pasar de '+cs(o.max)+'.':'';
 $('d').querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{const k=b.dataset.k;
  if(k==='Listo'){if(+v)ok(+v);return}
  if(k==='Borrar')v='';else if(k==='←')v=v.slice(0,-1);else if(k==='.'){if(!v.includes('.'))v=(v||'0')+'.'}else if(v.includes('.')?v.split('.')[1].length<2:v.length<(o.punto?6:3))v=v==='0'?k:v+k;
  $('tv').textContent=v||0;er.textContent=mal()});
 if($('todo'))boton($('todo'),()=>ok(o.max),er);if($('tl'))boton($('tl'),()=>{if(!+v)throw new Error('Escriba el monto.');if(mal())throw new Error(mal());return ok(+v)},er)}

// ---------- Vender ----------
const pr=i=>S.d.productos.find(p=>p.id===i),hay=p=>p.existencia-enCola(p.id);
const lista=()=>S.d.productos.filter(p=>car[p.id]);
const tot=()=>r2(lista().reduce((s,p)=>s+car[p.id]*p.precio,0)),texto=()=>lista().map(p=>car[p.id]+' '+p.nombre).join(', ');
const color=p=>(DIBUJOS[p.dibujo]||{}).c||'#dfe6e3',figura=p=>{const f=S.fotos[p.id];return p.foto&&f&&f.f?`<img src="${esc(f.f)}" alt="">`:DIBUJOS[p.dibujo]?DIBUJOS[p.dibujo].d:null};
function pinta(){
 if(!S.d)return;Object.keys(car).forEach(i=>{const p=pr(+i);if(!p)delete car[i];else if(car[i]>hay(p)){if(hay(p)>0)car[i]=hay(p);else delete car[i]}});
 const t=tot(),u=lista().reduce((s,p)=>s+car[p.id],0);document.body.classList.toggle('conlista',!!t);$('suma').textContent=texto()||'Toque un producto para empezar';$('total').textContent=cs(t);$('ver').textContent=t?`Ver la lista (${u})`:'';
 $('cobrar').disabled=$('fiar').disabled=!t;
 $('fotos').innerHTML=S.d.productos.map(p=>{const q=car[p.id]||0,r=hay(p)-q,n=esc(p.nombre);return `<div class="tecla${q?' lleva':''}${r<=0&&!q?' nohay':''}"><button class="foto" data-p="${p.id}" ${r<=0?'disabled':''}><span class="figura" style="--c:${color(p)}">${figura(p)||`<span class="letra">${esc(p.nombre[0])}</span>`}</span><span class="pie"><span>${n}</span><b>${cs(p.precio)}</b></span><span class="hay${r<=p.minimo?' poco':''}">${r<=0?(q?'No hay más':'Agotado'):r<=p.minimo?'Quedan '+r:'Hay '+r}</span>${q||r<=0?'':'<i class="mas" aria-hidden="true">+</i>'}</button>${q?`<div class="cuantos"><button data-q="${p.id}" aria-label="Quitar uno de ${n}">−</button><button class="n" data-n="${p.id}" aria-label="Llevan ${q} de ${n}. Toque para escribir la cantidad">${q}</button><button data-m="${p.id}" aria-label="Agregar uno de ${n}" ${r<=0?'disabled':''}>+</button></div>`:''}</div>`}).join('')}
function suma(i,n){const p=pr(i),q=(car[i]||0)+n;if(q>hay(p))return avisa('Solo hay '+hay(p)+' de '+p.nombre+'.');if(q>0)car[i]=q;else delete car[i];pinta()}
$('fotos').onclick=e=>{const b=e.target.closest('button');if(!b)return;const {p,m,q,n}=b.dataset;if(n)return escribe(+n);suma(+(p||m||q),q?-1:1)};
/** Tocar el número del producto: escribir cuántos lleva. */
function escribe(i){teclado('¿Cuántos de '+pr(i).nombre+'?',v=>{const h=hay(pr(i));if(v>h){$('d').querySelector('.error').textContent='Solo hay '+h+'.';return}car[i]=v;cierra();pinta()})}
$('lcd').onclick=()=>{if(tot())verLista()};
function verLista(){if(!tot())return cierra();abre('<h2>Lista de la venta</h2>'+lista().map(p=>`<div class="fila"><span>${esc(p.nombre)}<small>${cs(p.precio*car[p.id])}</small></span><div class="paso"><button data-l="${p.id}" data-s="-1" aria-label="Quitar uno de ${esc(p.nombre)}">−</button><b>${car[p.id]}</b><button data-l="${p.id}" data-s="1" aria-label="Agregar uno de ${esc(p.nombre)}">+</button></div></div>`).join('')+`<p style="text-align:right;font-size:22px"><b>Total ${cs(tot())}</b></p><button class="sec" id="vac">Borrar toda la lista</button>`);
 $('d').querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>{suma(+b.dataset.l,+b.dataset.s);verLista()});$('vac').onclick=()=>{car={};pinta();cierra()}}

/** Envases retornables: se supone que los dejó; si no, se anota cuántos se lleva. */
function envases(fiado){
 const r=lista().filter(p=>p.retornable),n={};
 return {html:r.length?`<div class="envases"><b>Envases que se lleva sin dejar</b>${r.map(p=>`<div class="fila"><span>${esc(p.nombre)}</span><div class="paso"><button type="button" data-e="${p.id}" data-s="-1" aria-label="Un envase menos de ${esc(p.nombre)}">−</button><b>0</b><button type="button" data-e="${p.id}" data-s="1" aria-label="Un envase más de ${esc(p.nombre)}">+</button></div></div>`).join('')}${fiado?'':'<label id="lp" hidden>¿Quién se lo lleva?<input id="persona" maxlength="60"></label>'}</div>`:'',
  une(){$('d').querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>{const i=+b.dataset.e;n[i]=Math.min(car[i],Math.max(0,(n[i]||0)+ +b.dataset.s));b.parentNode.querySelector('b').textContent=n[i];if($('lp'))$('lp').hidden=!Object.values(n).some(Boolean)})},
  valor(){const e=Object.keys(n).filter(i=>n[i]).map(i=>({id:+i,cantidad:n[i]})),p=$('persona')?$('persona').value.trim():'';if(e.length&&!fiado&&!p)throw new Error('Escriba quién se lleva el envase.');return {envases:e,persona:p}}}}
const sinCaja=()=>{if(S.d.caja)return false;ve('caja');avisa('Primero abra la caja.');return true};
$('cobrar').onclick=()=>{if(sinCaja())return;const t=tot(),en=envases(false),clave=uid();let paga=0;
 abre(`<h2>Cobrar ${cs(t)}</h2><p>¿Con cuánto paga?</p><div class="billetes"><button data-b="${t}">Exacto</button>${[20,50,100,200,500,1000].filter(b=>b>t).slice(0,5).map(b=>`<button data-b="${b}">${b}</button>`).join('')}</div><p class="vuelto" aria-live="polite"></p>${en.html}<p class="error" role="alert"></p><button class="grande principal" id="ok" disabled>Guardar venta</button>`);
 en.une();$('d').querySelectorAll('[data-b]').forEach(b=>b.onclick=()=>{paga=+b.dataset.b;$('d').querySelectorAll('[data-b]').forEach(x=>x.classList.toggle('si',x===b));$('d').querySelector('.vuelto').textContent=paga>t?'Vuelto: '+cs(paga-t):'Sin vuelto';$('ok').disabled=false});$('d').querySelector('[data-b]').click();   // lo más común es que paguen exacto
 boton($('ok'),()=>guarda({clave,tipo:'EFECTIVO',pagado:paga,...en.valor()}))};
const cara=n=>`<span class="cara" style="--c:${tono(n)}" aria-hidden="true">${esc(String(n)[0]).toUpperCase()}</span>`;
$('fiar').onclick=()=>{if(sinCaja())return;const m=tot(),l=S.d.trabajadores.filter(t=>t.activo);
 abre(`<h2>Fiar ${cs(m)}</h2><p>¿Quién se lo lleva?</p>`+(l.map((t,i)=>{const q=debe(t),no=r2(q+m)>t.limite;return `<button class="fila" data-t="${t.id}" ${no?'disabled style="opacity:.6"':''}>${cara(t.nombre,i)}<span>${esc(t.nombre)}<small>${no?'No alcanza: su límite es '+cs(t.limite):'Quedaría debiendo '+cs(q+m)}</small></span><b>${cs(q)}</b></button>`}).join('')||`<p>Todavía no hay trabajadores. ${admin()?'Agréguelos en Más, Trabajadores.':'Pida al administrador que los agregue.'}</p>`));
 $('d').querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{const t=l.find(x=>x.id===+b.dataset.t),en=envases(true),clave=uid();
  abre(`<h2>${esc(t.nombre)}</h2><p>Se lleva: ${esc(texto())}</p><div class="cuentas"><div>Debía<b>${cs(debe(t))}</b></div><div>Esta venta<b>${cs(m)}</b></div><div class="fuerte">Queda debiendo<b>${cs(debe(t)+m)}</b></div></div>${en.html}<p class="error" role="alert"></p><button class="grande segundo" id="ok">Fiar ${cs(m)}</button>`);
  en.une();boton($('ok'),()=>guarda({clave,tipo:'FIADO',id_trabajador:t.id,...en.valor()}))})};
async function guarda(o){
 const v={...o,items:lista().map(p=>({id:p.id,cantidad:car[p.id],precio:p.precio})),total:tot(),hora:Date.now(),vendio:S.d.usuario.nombre,id_caja:S.d.caja.id},antes={...car};
 let red=navigator.onLine===false,intentada=false;
 if(!red){try{await api('registrarVenta',v);cambios++;aplica(v)}catch(e){if(!e.red){if(e.sinCaja){S.d.caja=null}else if(!e.sesion)refresca();throw e}red=intentada=true}}
 if(red){cambios++;pon('cola',[...cola(),{...v,intentada}])}
 ultima={clave:v.clave,car:antes,total:v.total,quien:v.tipo==='FIADO'?S.d.trabajadores.find(t=>t.id===v.id_trabajador).nombre:'',t:Date.now(),v};
 car={};cierra();pinta();estado(red||undefined);
 avisa((v.tipo==='FIADO'?'Fiado a '+ultima.quien+': '+cs(v.total)+'. Debe '+cs(debe(S.d.trabajadores.find(t=>t.id===v.id_trabajador))):'Cobrado: '+cs(v.total)+(v.pagado>v.total?'. Vuelto '+cs(v.pagado-v.total):''))+(red?' (guardado en el teléfono)':''),true);
 if(!red)refresca()}
async function deshacer(){
 const u=ultima;if(!u)return;$('listo').hidden=true;const c=cola().find(v=>v.clave===u.clave);
 if(c&&c.intentada)return avisa('Esa venta se está enviando. Deshágala cuando vuelva la señal, en Caja.');
 try{if(c)pon('cola',cola().filter(v=>v.clave!==u.clave));else{await api('anularVenta',u.clave,'Deshacer');aplica(u.v,-1)}}catch(e){return avisa(e.message)}
 cambios++;ultima=null;if(!Object.keys(car).length)car=u.car;ve('vender');estado();avisa('Venta deshecha. La lista volvió a la pantalla.');if(!c)refresca()}
$('listo').lastElementChild.onclick=deshacer;

// ---------- Deudas ----------
function deudas(){
 const o=S.d.trabajadores.map((t,i)=>({t,i,q:debe(t)})).filter(x=>x.q>0).sort((a,b)=>b.q-a.q),en=S.d.envases;
 $('deudas').innerHTML=cifra('Le deben a la miscelánea',cs(o.reduce((s,x)=>s+x.q,0)))+(o.length?'<p>Toque un nombre para ver su cuenta o recibir un abono.</p>'+o.map(x=>`<button class="fila" data-t="${x.t.id}">${cara(x.t.nombre,x.i)}<span>${esc(x.t.nombre)}<small>Límite ${cs(x.t.limite)}</small></span><b>${cs(x.q)}</b></button>`).join(''):'<p>Nadie debe dinero.</p>')+
 `<h3>Envases que faltan devolver</h3>`+(en.map((e,i)=>`<button class="fila" data-e="${i}"><span>${esc(nomEnv(e))}<small>${esc((pr(e.id_producto)||{nombre:'Producto desactivado'}).nombre)}</small></span><b>${e.cantidad}</b></button>`).join('')||'<p>No falta ninguno.</p>');
 $('deudas').querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>cuenta(+b.dataset.t));$('deudas').querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>devuelve(en[b.dataset.e]))}
const nomEnv=e=>e.id_trabajador?(S.d.trabajadores.find(t=>t.id===e.id_trabajador)||{nombre:'Trabajador '+e.id_trabajador}).nombre:e.persona;
function devuelve(e){const clave=uid();forma('Devolvió envases',[{k:'n',t:'¿Cuántos devolvió?',tipo:'entero',v:e.cantidad,nota:nomEnv(e)+' debe '+e.cantidad}],'Guardar',async v=>{await api('devolverEnvase',{clave,id_trabajador:e.id_trabajador,persona:e.persona,id_producto:e.id_producto,cantidad:+v.n});cierra();avisa('Envases recibidos.');await refresca();deudas()})}
async function cuenta(id){
 abre('<p>Buscando la cuenta…</p>');let c;try{c=await api('cuentaTrabajador',id)}catch(e){if(!e.sesion)abre(`<p class="error">${esc(e.red?'Sin internet. La cuenta se ve cuando vuelva la señal.':e.message)}</p>`);return}
 const cl=deudaCola(id);
 const wa='https://wa.me/'+(c.telefono?'505'+c.telefono:'')+'?text='+encodeURIComponent(`Miscelánea Doña María\nCuenta de ${c.nombre}\n\n${c.movimientos.slice(0,15).map(m=>m.fecha.slice(0,5)+'  '+m.detalle+'  '+(m.monto<0?'− ':'')+cs(Math.abs(m.monto))).join('\n')}\n\nDebe: ${cs(c.debe)}${c.envases.length?'\nEnvases por devolver: '+c.envases.map(e=>e.cantidad+' '+e.producto).join(', '):''}`);
 abre(`${cifra(esc(c.nombre)+' debe',cs(c.debe))}${cl?`<p class="nota">Falta enviar ${cs(cl)} que se fió sin internet.</p>`:''}<div class="cuentas">${c.movimientos.map(m=>`<div><span>${esc(m.detalle)}<br><small>${esc(m.fecha)}, ${esc(m.vendio)}</small>${m.id_abono&&admin()?`<br><button class="volver" data-an="${m.id_abono}">Anular abono</button>`:''}</span><b>${m.monto<0?'− '+cs(-m.monto):cs(m.monto)}</b></div>`).join('')||'<div>Sin movimientos.</div>'}</div>${c.debe>0?'<button class="grande principal" id="ok">Recibir abono</button>':''}<a class="sec" style="display:grid;place-items:center;color:inherit" href="${esc(wa)}" target="_blank" rel="noopener">Enviar cuenta por WhatsApp</a>`);
 if($('ok'))$('ok').onclick=()=>{if(sinCaja())return cierra();const clave=uid();teclado('Abono de '+c.nombre,async v=>{const r=await api('registrarAbono',{clave,id_trabajador:id,monto:v});cierra();avisa('Abono recibido: '+cs(v)+'. Queda debiendo '+cs(r.debe));await refresca();deudas()},{max:c.debe,punto:true,txt:'Recibir abono'})};
 $('d').querySelectorAll('[data-an]').forEach(b=>b.onclick=()=>motivo('Anular el abono',async m=>{await api('anularAbono',+b.dataset.an,m);await refresca();deudas()}))}
function motivo(tit,hacer){forma(tit,[{k:'m',t:'Motivo'}],'Anular',async v=>{await hacer(v.m);cierra();avisa('Anulado.')})}

// ---------- Caja ----------
const TIPOS={GASTO:'Gasto',RETIRO:'Retiro',PAGO_COMPRA:'Pago de compra',DEVOLUCION:'Devolución'};
async function caja(){
 const z=$('caja');if(!z.innerHTML)z.innerHTML='<h2>Caja</h2><p>Cargando…</p>';let c;
 try{c=await api('estadoCaja')}catch(e){if(!e.sesion)z.innerHTML=`<h2>Caja</h2><p class="error">${esc(e.red?'Sin internet. Las cuentas de la caja se ven cuando vuelva la señal; vender sí se puede.':e.message)}</p>`;return}
 if(vista!=='caja')return;
 if(!c.abierta){S.d.caja=null;z.innerHTML=`<h2 class="solo">La caja está cerrada</h2>${c.ultimo?`<p>Último cierre: ${esc(c.ultimo.cierre)}, se contaron ${cs(c.ultimo.contado)}.</p>`:'<p>Cuente el dinero que hay y ábrala para empezar a vender.</p>'}<button class="grande principal" id="abrir">Abrir caja</button>`;
  $('abrir').onclick=()=>forma('Abrir caja',[{k:'m',t:'¿Con cuánto dinero empieza?',tipo:'plata',v:c.ultimo?c.ultimo.contado:'',nota:'Cuente el dinero antes de guardar.'}],'Abrir caja',async v=>{await api('abrirCaja',+v.m);cierra();avisa('Caja abierta con '+cs(+v.m)+'.');await refresca();ve('vender')});return}
 const k=c.cuentas,f=(t,n,s)=>n?`<div>${t}<b>${s||''}${cs(n)}</b></div>`:'',u=ultima&&Date.now()-ultima.t<600000?ultima:null;
 z.innerHTML=`${cifra('Debe haber en la caja',cs(k.esperado),`Abierta por ${esc(c.por)}, ${esc(c.apertura)}`)}
 <button class="grande principal" id="pan">Entró el pan</button><div class="dos"><button class="sec" id="sal">Sacar dinero</button><button class="sec" id="cer">Contar y cerrar</button></div>${u?`<button class="sec" id="des">Deshacer última venta: ${cs(u.total)}${u.quien?', '+esc(u.quien):''}</button>`:''}
 <h3>Vendido</h3><div class="cuentas"><div>En efectivo<b>${cs(k.ventas_efectivo)}</b></div><div>Fiado<b>${cs(k.ventas_fiadas)}</b></div><div class="fuerte">Total<b>${cs(k.ventas_efectivo+k.ventas_fiadas)}</b></div></div>
 <h3>Dinero de la caja</h3><div class="cuentas"><div>Había al abrir<b>${cs(k.inicial)}</b></div><div>Ventas en efectivo<b>${cs(k.ventas_efectivo)}</b></div><div>Abonos recibidos<b>${cs(k.abonos)}</b></div>${f('Préstamos recibidos',k.prestamos_recibidos)}${f('Compras',k.compras,'− ')}${f('Pagos de compras',k.pagos_compras,'− ')}${f('Gastos',k.gastos,'− ')}${f('Retiros',k.retiros,'− ')}${f('Devoluciones',k.devoluciones,'− ')}${f('Préstamos entregados',k.prestamos_entregados,'− ')}<div class="fuerte">Debe haber<b>${cs(k.esperado)}</b></div></div>
 ${c.salidas.length||c.prestamos.length?'<h3>Movimientos de dinero</h3><div class="cuentas">'+c.salidas.map(s=>`<div><span>${esc(s.concepto)}<br><small>${s.hora}, ${TIPOS[s.tipo]}, ${esc(s.responsable)}</small>${admin()&&s.tipo!=='DEVOLUCION'?`<br><button class="volver" data-as="${s.id}">Anular</button>`:''}</span><b>− ${cs(s.monto)}</b></div>`).join('')+c.prestamos.map(s=>`<div><span>${s.sentido==='RECIBIDO'?'Prestó ':'Se prestó a '}${esc(s.con)}<br><small>${s.hora}${s.nota?', '+esc(s.nota):''}</small>${admin()?`<br><button class="volver" data-ap="${s.id}">Anular</button>`:''}</span><b>${s.sentido==='RECIBIDO'?'':'− '}${cs(s.monto)}</b></div>`).join('')+'</div>':''}`;
 if($('des'))$('des').onclick=deshacer;$('pan').onclick=pan;
 z.querySelectorAll('[data-as]').forEach(b=>b.onclick=()=>motivo('Anular la salida',async m=>{await api('anularSalida',+b.dataset.as,m);caja()}));z.querySelectorAll('[data-ap]').forEach(b=>b.onclick=()=>motivo('Anular el préstamo',async m=>{await api('anularPrestamo',+b.dataset.ap,m);caja()}));
 $('sal').onclick=()=>{const clave=uid();forma('Sacar dinero',[...(admin()?[{k:'tipo',t:'¿Para qué es?',tipo:'lista',op:[['GASTO','Gasto del negocio'],['RETIRO','Retiro del dueño (no es gasto)']]}]:[]),{k:'monto',t:'¿Cuánto? (C$)',tipo:'plata'},{k:'concepto',t:'Motivo'},{k:'responsable',t:'¿Quién se lo lleva?',v:S.d.usuario.nombre}],'Guardar salida',async v=>{await api('registrarSalida',{clave,...v,monto:+v.monto});cierra();avisa('Salida guardada: '+cs(+v.monto));caja()})};
 $('cer').onclick=()=>cerrar(c)}
function pan(){
 const p=S.d.pan,ps=p.productos.map(pr).filter(Boolean),clave=uid();
 const uni=ps.length*p.bolsas;forma('Entró el pan',[...ps.map(x=>({k:'b'+x.id,t:'Bolsas de '+x.nombre,tipo:'entero',v:p.bolsas,falta:true})),{k:'total',t:'¿Cuánto costó todo? (C$)',tipo:'plata',v:uni*p.costo,nota:'Sale de la caja. Cada bolsa trae '+p.por_bolsa+' panes.'}],'Guardar pan',async v=>{const bolsas={};ps.forEach(x=>bolsas[x.id]=+v['b'+x.id]||0);const r=await api('entroPan',{clave,bolsas,total:+v.total});cierra();avisa('Pan guardado: '+cs(r.total)+' de la caja.');await refresca();caja()});
 ps.forEach(x=>$('f_b'+x.id).oninput=()=>{$('f_total').value=r2(ps.reduce((s,y)=>s+(+$('f_b'+y.id).value||0),0)*p.costo)})}
function cerrar(c){
 if(cola().length)return avisa('Primero envíe las ventas guardadas en este teléfono.');
 const D=[1000,500,200,100,50,20,10,5,1,.5,.25];
 abre(`<h2>Contar y cerrar</h2><p>Escriba cuántos hay de cada uno.</p>${D.map((d,i)=>`<label class="billete"><span>${cs(d)}</span><input type="number" min="0" step="1" inputmode="numeric" data-d="${d}" aria-label="Cuántos de ${d}"><span id="s${i}"></span></label>`).join('')}<div class="cuentas"><div>Debe haber<b>${cs(c.cuentas.esperado)}</b></div><div class="fuerte">Contado<b id="ct"></b></div><div id="df"></div></div><label>Nota (si falta o sobra)<input id="cn" maxlength="300"></label><p class="error" role="alert"></p><button class="grande principal" id="ok">Cerrar caja</button>`);
 const suma=()=>{let t=0;$('d').querySelectorAll('[data-d]').forEach((x,i)=>{const n=(+x.value||0)*x.dataset.d;t+=n;$('s'+i).textContent=n?cs(n):''});t=r2(t);const f=r2(t-c.cuentas.esperado);$('ct').textContent=cs(t);$('df').innerHTML=f?`${f<0?'Faltan':'Sobran'}<b>${cs(Math.abs(f))}</b>`:'Cuadra exacto<b></b>';return {t,f}};
 $('d').querySelectorAll('[data-d]').forEach(x=>x.oninput=suma);suma();
 boton($('ok'),async()=>{const {t,f}=suma();if(f&&!$('cn').value.trim())throw new Error('Escriba una nota: '+(f<0?'faltan ':'sobran ')+cs(Math.abs(f))+'.');
  const conteo={};$('d').querySelectorAll('[data-d]').forEach(x=>{if(+x.value)conteo[x.dataset.d]=+x.value});
  const r=await api('cerrarCaja',{id_caja:c.id,conteo,nota:$('cn').value});S.d.caja=null;ultima=null;
  abre(`<h2>Caja cerrada</h2><div class="cuentas"><div>Debía haber<b>${cs(r.esperado)}</b></div><div>Contado<b>${cs(r.contado)}</b></div><div class="fuerte">${r.diferencia?(r.diferencia<0?'Faltaron':'Sobraron')+`<b>${cs(Math.abs(r.diferencia))}</b>`:'Cuadró exacto<b></b>'}</div></div>`);caja();refresca()})}

function ve(v){vista=v;['vender','deudas','caja','mas'].forEach(x=>$(x).hidden=x!==v);document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('si',b.dataset.v===v));if(v==='deudas')deudas();else if(v==='caja')caja();else if(v==='mas')mas();else pinta();scrollTo(0,0)}
$('menu').onclick=e=>{const b=e.target.closest('button');if(b)ve(b.dataset.v)};
function arrancar(){if(S.token&&S.d)entra();else entrada()}
