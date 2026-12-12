"use strict";
const CACHE='souscle-engines',CDN='https://cdn.jsdelivr.net/npm/',LS='sc_eng';
const T1='tesseract.js@5.1.1/dist/',T2='tesseract.js-core@5.1.1/',P='pdfjs-dist@3.11.174/build/';
const ENG=[
 {id:'ocr',name:'OCR : Tesseract.js 5.1.1 + français',files:[['vendor/tesseract/tesseract.min.js',T1+'tesseract.min.js'],['vendor/tesseract/worker.min.js',T1+'worker.min.js'],['vendor/tesseract/tesseract-core-simd-lstm.wasm.js',T2+'tesseract-core-simd-lstm.wasm.js'],['vendor/tesseract/tesseract-core-lstm.wasm.js',T2+'tesseract-core-lstm.wasm.js'],['vendor/tesseract/tesseract-core-simd.wasm.js',T2+'tesseract-core-simd.wasm.js'],['vendor/tesseract/tesseract-core.wasm.js',T2+'tesseract-core.wasm.js'],['vendor/tesseract/fra.traineddata.gz','@tesseract.js-data/fra@1.0.0/4.0.0_best_int/fra.traineddata.gz']]},
 {id:'pdf',name:'Lecture PDF : PDF.js 3.11.174',files:[['vendor/pdfjs/pdf.min.js',P+'pdf.min.js'],['vendor/pdfjs/pdf.worker.min.js',P+'pdf.worker.min.js']]}];
const $=s=>document.querySelector(s),H=()=>{try{return JSON.parse(localStorage.getItem(LS)||'{}')}catch(e){return{}}},setH=h=>localStorage.setItem(LS,JSON.stringify(h));
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const hex=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('');
const mb=n=>(n/1048576).toFixed(1)+' Mo';
async function dl(url,onp){const r=await fetch(CDN+url,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'follow'});if(!r.ok)throw new Error('Téléchargement refusé ('+r.status+')');
 const tot=+r.headers.get('content-length')||0,rd=r.body.getReader(),ch=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;ch.push(value);n+=value.length;onp&&tot&&onp(n/tot)}
 const o=new Uint8Array(n);let p=0;for(const c of ch){o.set(c,p);p+=c.length}
 if(n<1000||o[0]===60)throw new Error('Contenu inattendu (page d\'erreur ?)');return o}
async function installEng(e,bar,say){const c=await caches.open(CACHE),h=H();let i=0;
 for(const[path,url]of e.files){say(`Téléchargement ${path.split('/').pop()}…`);const b=await dl(url,p=>bar.value=(i+p)/e.files.length);const d=await hex(b);
  if(h[path]&&h[path].sha!==d)throw new Error('Empreinte différente de celle enregistrée pour '+path+' : installation refusée. Supprimez puis réinstallez si vous acceptez ce changement.');
  await c.put(new Request(new URL(path,location.href).href),new Response(b,{headers:{'Content-Type':path.endsWith('.js')?'text/javascript':'application/octet-stream','Content-Length':String(b.length)}}));
  h[path]={sha:d,size:b.length,date:new Date().toISOString().slice(0,10)};setH(h);bar.value=++i/e.files.length}}
async function verify(e){const c=await caches.open(CACHE),h=H(),bad=[];for(const[path]of e.files){const r=await c.match(path);if(!r){bad.push(path+' (absent)');continue}const d=await hex(await r.arrayBuffer());if(!h[path]||h[path].sha!==d)bad.push(path+' (empreinte différente)')}return bad}
async function status(e){const c=await caches.open(CACHE);let n=0,sz=0;const h=H();for(const[p]of e.files)if(await c.match(p)){n++;sz+=(h[p]&&h[p].size)||0}return{n,sz}}
async function draw(){const L=$('#list');L.textContent='';
 for(const e of ENG){const s=await status(e),card=el('div','card');card.append(el('b','',e.name));
  const pill=el('span','pill '+(s.n===e.files.length?'ok':s.n?'mid':'no'),s.n===e.files.length?'installé':s.n?'partiel':'absent');card.append(' ',pill);
  const h=H();for(const[p]of e.files){const d=el('div','muted');d.append(el('small','',p.split('/').pop()+(h[p]?' · '+mb(h[p].size)+' · sha256 '+h[p].sha.slice(0,16)+'…':'')));card.append(d)}
  const bar=document.createElement('progress');bar.value=0;bar.max=1;const msg=el('small','muted','');
  const bi=el('button','',s.n===e.files.length?'Réinstaller':'Installer'),bv=el('button','sec','Vérifier l\'intégrité'),br=el('button','danger','Supprimer');
  bi.onclick=async()=>{if(!$('#ok').checked)return say('Cochez l\'autorisation de téléchargement.');bi.disabled=true;try{await installEng(e,bar,m=>msg.textContent=m);say('Installé. Rechargez Sous Clé pour l\'utiliser.')}catch(x){say(x.message)}await draw()};
  bv.onclick=async()=>{const b=await verify(e);say(b.length?'Problème : '+b.join(', '):'Intégrité vérifiée : fichiers identiques à ceux installés.')};
  br.onclick=async()=>{const c=await caches.open(CACHE),h=H();for(const[p]of e.files){await c.delete(p);delete h[p]}setH(h);say('Supprimé.');await draw()};
  card.append(bar,msg,bi,bv,br);L.append(card)}}
function say(m){$('#msg').textContent=m}
draw().catch(e=>say('Stockage indisponible : '+e.message));
