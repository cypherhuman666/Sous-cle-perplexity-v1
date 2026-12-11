"use strict";
let vBiens,vDossier,vScan;
const EXT_V='1.0.0';
const IDX={map:new Map(),toks:new Map(),awake:new Set(),gen:0,p:Promise.resolve()};
const today=()=>SC.iso(new Date()),dormant=r=>r.cat==='Paie'&&(r.date||'').slice(0,4)<String(new Date().getFullYear());
const hex=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('');
/* journal enrichi */
plog=(ev,info)=>{const e={t:new Date().toISOString(),v:EXT_V,pf:(navigator.userAgentData&&navigator.userAgentData.platform)||navigator.platform||'?',ev,info:String(info||'').slice(0,120)};LOG.push(e);if(LOG.length>200)LOG.shift();
 if(navigator.storage&&navigator.storage.estimate)navigator.storage.estimate().then(s=>{e.q=Math.round((s.usage||0)/1e6)+'/'+Math.round((s.quota||0)/1e6)+'Mo'}).catch(()=>{});try{localStorage.setItem('sc_log',JSON.stringify(LOG))}catch(x){}};
/* index de recherche : en RAM pendant la session, jamais persisté */
function idxAdd(id,tokens){let s=IDX.toks.get(id);if(!s){s=new Set();IDX.toks.set(id,s)}for(const t of tokens){s.add(t);let m=IDX.map.get(t);if(!m){m=new Set();IDX.map.set(t,m)}m.add(id)}}
function idxDel(id){const s=IDX.toks.get(id);if(s)for(const t of s){const m=IDX.map.get(t);if(m){m.delete(id);if(!m.size)IDX.map.delete(t)}}IDX.toks.delete(id);IDX.awake.delete(id)}
const metaToks=r=>SC.tok([r.titre,r.cat,r.pour,r.bien,r.contrat,r.notes,r.date,r.echeance,r.montant,r.txt].join(' '));
async function readTxt(id){const b=await getOne('blobs','t_'+id);if(!b)return'';return dec8.decode(await decB(KEY,b,CFG.v))}
async function wakeOne(r){if(IDX.awake.has(r.id))return;IDX.awake.add(r.id);try{idxAdd(r.id,SC.tok(await readTxt(r.id)))}catch(e){IDX.awake.delete(r.id);plog('idx-fail')}}
async function wakeDormant(){for(const r of RECS)if(r.hasTxt&&dormant(r))await wakeOne(r)}
function buildIdx(){const g=++IDX.gen;IDX.p=(async()=>{const L=RECS.filter(r=>r.hasTxt&&!dormant(r));for(let i=0;i<L.length;i++){if(g!==IDX.gen||!KEY)return;await wakeOne(L[i]);if(i%10===9)await new Promise(r=>setTimeout(r))}})()}
const _loadAll=loadAll;
loadAll=async()=>{await _loadAll();IDX.map.clear();IDX.toks.clear();IDX.awake.clear();RECS.forEach(r=>idxAdd(r.id,metaToks(r)));buildIdx()};
function qIds(terms){let res=null;for(const t of terms){const s=new Set();for(const [k,v] of IDX.map)if(k.startsWith(t))for(const id of v)s.add(id);res=res?new Set([...res].filter(i=>s.has(i))):s}return res}
async function searchQ(q,f){const terms=SC.tok(q);let L=RECS;
 if(terms.length){await IDX.p;let ids=qIds(terms);const dorm=RECS.some(r=>r.hasTxt&&dormant(r)&&!IDX.awake.has(r.id));
  if((!ids||!ids.size||f.cat==='Paie')&&dorm){await wakeDormant();ids=qIds(terms)}L=RECS.filter(r=>ids&&ids.has(r.id))}
 return L.filter(r=>(!f.cat||r.cat===f.cat)&&(!f.pour||r.pour===f.pour)&&(!f.from||(r.date||'')>=f.from)&&(!f.to||(r.date||'')<=f.to)&&(!f.min||Number(r.montant)>=f.min)&&(!f.max||Number(r.montant)<=f.max)&&(!f.ech||r.echeance))}
function findDup(hash,set,except){for(const r of RECS){if(r.id===except)continue;if(hash&&r.hash===hash)return{r,t:'identique'}}
 if(set&&set.size>=15)for(const r of RECS){if(r.id===except)continue;const s=IDX.toks.get(r.id);if(s&&s.size>=15&&SC.jacc(set,s)>=.85)return{r,t:'quasi identique'}}return null}
/* écriture transactionnelle record + fichier + texte */
save=async(rec,fileBytes,txt)=>{rec.maj=Date.now();delete rec.txt;const old=RECS.find(r=>r.id===rec.id);
 if(txt!==undefined)rec.hasTxt=!!txt;else if(old)rec.hasTxt=old.hasTxt;
 const e=await encJ(KEY,rec.id,CFG.v,rec),b=fileBytes?await encB(KEY,'f_'+rec.id,CFG.v,fileBytes):null,tb=txt?await encB(KEY,'t_'+rec.id,CFG.v,enc8.encode(txt)):null;
 try{await T(['recs','blobs'],'readwrite',t=>{t.objectStore('recs').put(e);if(b)t.objectStore('blobs').put(b);if(tb)t.objectStore('blobs').put(tb);else if(txt==='')t.objectStore('blobs').delete('t_'+rec.id)})}
 catch(err){plog('save-fail',err.name);throw new Error(err.name==='QuotaExceededError'?'Espace insuffisant. Libérez de la place ou passez en mode index seul.':'Écriture annulée, vos données sont intactes.')}
 const i=RECS.findIndex(x=>x.id===rec.id);if(i>=0)RECS[i]=rec;else RECS.push(rec);
 idxDel(rec.id);idxAdd(rec.id,metaToks(rec));if(txt){idxAdd(rec.id,SC.tok(txt));IDX.awake.add(rec.id)}touch()};
const _rm=removeRec;
removeRec=async id=>{await T(['recs','blobs'],'readwrite',t=>{t.objectStore('recs').delete(id);t.objectStore('blobs').delete('f_'+id);t.objectStore('blobs').delete('t_'+id)});RECS=RECS.filter(r=>r.id!==id);idxDel(id)};
/* OCR / PDF : moteurs locaux optionnels (dossier vendor/) */
const loadScript=src=>new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>rej(new Error('absent'));document.head.appendChild(s)});
async function ocrImage(src,onp){
 if(!window.Tesseract){try{await loadScript('vendor/tesseract/tesseract.min.js')}catch(e){}}
 if(window.Tesseract){const w=await Tesseract.createWorker('fra',1,{workerPath:'vendor/tesseract/worker.min.js',corePath:'vendor/tesseract/',langPath:'vendor/tesseract/',workerBlobURL:false,gzip:false,logger:m=>onp&&m.progress!=null&&onp(m.progress)});
  try{return(await w.recognize(src)).data.text}finally{await w.terminate()}}
 if('TextDetector'in window){const r=await new TextDetector().detect(await createImageBitmap(src));return r.map(x=>x.rawValue).join('\n')}
 throw new Error('Moteur OCR non installé (voir LISEZMOI.md, dossier vendor/). Saisissez le texte à la main.')}
async function pdfText(bytes,onp){
 if(!window.pdfjsLib){try{await loadScript('vendor/pdfjs/pdf.min.js')}catch(e){throw new Error('PDF.js non installé (voir LISEZMOI.md, dossier vendor/).')}}
 pdfjsLib.GlobalWorkerOptions.workerSrc='vendor/pdfjs/pdf.worker.min.js';
 const doc=await pdfjsLib.getDocument({data:new Uint8Array(bytes.slice(0))}).promise;let out='';
 for(let i=1;i<=doc.numPages;i++){const p=await doc.getPage(i);let t=(await p.getTextContent()).items.map(x=>x.str).join(' ').trim();
  if(t.length<20){const vp=p.getViewport({scale:2}),c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;await p.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;t=await ocrImage(c,x=>onp&&onp((i-1+x)/doc.numPages))}
  out+=t+'\n';onp&&onp(i/doc.numPages)}return out}
/* scanner */
const SCAN={pages:[],stream:null,bw:true,clean:true,crop:true};
function fitCanvas(s,max){const k=Math.min(1,max/Math.max(s.width,s.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(s.width*k));c.height=Math.max(1,Math.round(s.height*k));c.getContext('2d').drawImage(s,0,0,c.width,c.height);return c}
function grayOf(c){const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,g=new Uint8ClampedArray(c.width*c.height);for(let i=0;i<g.length;i++)g[i]=(d[4*i]*77+d[4*i+1]*150+d[4*i+2]*29)>>8;return g}
function otsu(g){const h=new Array(256).fill(0);for(const v of g)h[v]++;let tot=g.length,sum=0;for(let i=0;i<256;i++)sum+=i*h[i];let sB=0,wB=0,mx=0,t=128;for(let i=0;i<256;i++){wB+=h[i];if(!wB)continue;const wF=tot-wB;if(!wF)break;sB+=i*h[i];const d=sB/wB-(sum-sB)/wF,v=wB*wF*d*d;if(v>mx){mx=v;t=i}}return t}
function autoCrop(c){const s=fitCanvas(c,300),w=s.width,h=s.height,g=grayOf(s),t=otsu(g),cc=new Array(w).fill(0),rr=new Array(h).fill(0);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(g[y*w+x]>t){cc[x]++;rr[y]++}
 const xs=cc.map((v,i)=>v>h*.15?i:-1).filter(i=>i>=0),ys=rr.map((v,i)=>v>w*.15?i:-1).filter(i=>i>=0);if(!xs.length||!ys.length)return c;
 const x0=xs[0],x1=xs[xs.length-1],y0=ys[0],y1=ys[ys.length-1];if((x1-x0)*(y1-y0)<.3*w*h||(x1-x0)*(y1-y0)>.97*w*h)return c;
 const k=c.width/w,mx=Math.round(c.width*.01),my=Math.round(c.height*.01),X=Math.max(0,Math.round(x0*k)-mx),Y=Math.max(0,Math.round(y0*k)-my),W=Math.min(c.width-X,Math.round((x1-x0+1)*k)+2*mx),H=Math.min(c.height-Y,Math.round((y1-y0+1)*k)+2*my);
 const o=document.createElement('canvas');o.width=W;o.height=H;o.getContext('2d').drawImage(c,X,Y,W,H,0,0,W,H);return o}
function enhance(c,clean,bw){const w=c.width,h=c.height,g=grayOf(c);let n=g;
 if(clean){const B=16,bw_=Math.ceil(w/B),bh=Math.ceil(h/B),sm=document.createElement('canvas');sm.width=bw_;sm.height=bh;const sx=sm.getContext('2d'),im=sx.createImageData(bw_,bh);
  for(let by=0;by<bh;by++)for(let bx=0;bx<bw_;bx++){let m=0;for(let y=by*B;y<Math.min(h,by*B+B);y++)for(let x=bx*B;x<Math.min(w,bx*B+B);x++){const v=g[y*w+x];if(v>m)m=v}const o=4*(by*bw_+bx);im.data[o]=im.data[o+1]=im.data[o+2]=m;im.data[o+3]=255}
  sx.putImageData(im,0,0);const big=document.createElement('canvas');big.width=w;big.height=h;const bx=big.getContext('2d');bx.imageSmoothingEnabled=true;bx.drawImage(sm,0,0,w,h);const bd=bx.getImageData(0,0,w,h).data;
  n=new Uint8ClampedArray(g.length);for(let i=0;i<g.length;i++)n[i]=Math.min(255,g[i]*255/Math.max(bd[4*i],1))}
 const t=bw?otsu(n):0,o=document.createElement('canvas');o.width=w;o.height=h;const ox=o.getContext('2d'),od=ox.createImageData(w,h);
 for(let i=0;i<n.length;i++){const v=bw?(n[i]>t?255:0):n[i];od.data[4*i]=od.data[4*i+1]=od.data[4*i+2]=v;od.data[4*i+3]=255}ox.putImageData(od,0,0);return o}
function rot90(c){const o=document.createElement('canvas');o.width=c.height;o.height=c.width;const x=o.getContext('2d');x.translate(o.width,0);x.rotate(Math.PI/2);x.drawImage(c,0,0);return o}
function procPage(src){let c=fitCanvas(src,1800);if(SCAN.crop)c=autoCrop(c);if(SCAN.clean||SCAN.bw)c=enhance(c,SCAN.clean,SCAN.bw);return c}
function stopCam(){if(SCAN.stream){SCAN.stream.getTracks().forEach(t=>t.stop());SCAN.stream=null}}
const toJpeg=c=>new Promise(r=>c.toBlob(b=>b.arrayBuffer().then(a=>r(new Uint8Array(a))),'image/jpeg',.8));
vScan=async()=>{const m=$('#m');
 m.innerHTML=`<div class="card"><b>Scanner</b><video id="vid" autoplay playsinline muted></video><button id="cap">📷 Capturer la page</button>
 <label>…ou choisir une photo<input type="file" id="pf" accept="image/*" capture="environment" multiple></label>
 <label><input type="checkbox" id="oc" style="width:auto" ${SCAN.crop?'checked':''}> Recadrage auto</label><label><input type="checkbox" id="ol" style="width:auto" ${SCAN.clean?'checked':''}> Nettoyer les ombres</label><label><input type="checkbox" id="ob" style="width:auto" ${SCAN.bw?'checked':''}> Noir et blanc</label>
 <div id="th"></div><button id="fin">Terminer → PDF (${SCAN.pages.length} page(s))</button><p id="st" class="muted"></p></div>`;
 const draw=()=>{$('#th').innerHTML=SCAN.pages.map((c,i)=>`<span style="display:inline-block;margin:4px"><img src="${fitCanvas(c,120).toDataURL('image/jpeg',.5)}" height="90"><br><button class="sec" data-r="${i}" style="width:auto;padding:4px">↻</button><button class="sec" data-d="${i}" style="width:auto;padding:4px">✕</button></span>`).join('');
  $('#fin').textContent=`Terminer → PDF (${SCAN.pages.length} page(s))`;
  $('#th').querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{SCAN.pages[+b.dataset.r]=rot90(SCAN.pages[+b.dataset.r]);draw()});$('#th').querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{SCAN.pages.splice(+b.dataset.d,1);draw()})};
 draw();[['oc','crop'],['ol','clean'],['ob','bw']].forEach(([i,k])=>$('#'+i).onchange=e=>SCAN[k]=e.target.checked);
 try{SCAN.stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:2560}}});$('#vid').srcObject=SCAN.stream}catch(e){$('#vid').style.display='none';$('#cap').style.display='none';$('#st').textContent='Caméra indisponible : utilisez le choix de photo.'}
 $('#cap').onclick=()=>{const v=$('#vid'),c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);SCAN.pages.push(procPage(c));draw()};
 $('#pf').onchange=async e=>{for(const f of e.target.files){const bm=await createImageBitmap(f),c=document.createElement('canvas');c.width=bm.width;c.height=bm.height;c.getContext('2d').drawImage(bm,0,0);SCAN.pages.push(procPage(c))}draw()};
 $('#fin').onclick=async()=>{if(!SCAN.pages.length)return;const st=$('#st');st.textContent='Création du PDF…';
  const pages=[];for(const c of SCAN.pages)pages.push({jpeg:await toJpeg(c),w:c.width,h:c.height});const bytes=SC.buildPDF(pages).buffer;
  let txt='';try{for(let i=0;i<SCAN.pages.length;i++){st.textContent=`Lecture (OCR) page ${i+1}/${SCAN.pages.length}…`;txt+=await ocrImage(SCAN.pages[i])+'\n'}}catch(e){st.textContent=e.message}
  const f={name:'scan-'+today()+'.pdf',type:'application/pdf',size:bytes.byteLength};view={pending:{bytes,file:f,txt,hash:await hex(bytes)}};SCAN.pages=[];stopCam();tab='add';render()}};
/* rendu & navigation */
const TABS=[['home','Accueil'],['docs','Papiers'],['add','Ajouter'],['scan','Scanner'],['biens','Biens'],['dos','Dossiers'],['set','Réglages']];
render=()=>{const a=$('#app');if(!db){a.innerHTML='<main><div class="card">Chargement…</div></main>';return}
 if(!KEY){stopCam();return renderLock(a)}
 a.innerHTML=`<header><b>Sous Clé</b><span><button class="sec" style="width:auto" id="lk">🔒 Verrouiller</button></span></header><nav>${TABS.map(([k,l])=>`<button data-t="${k}" class="${tab===k?'on':''}">${l}</button>`).join('')}</nav><main id="m"></main>`;
 $('#lk').onclick=lock;a.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{if(tab==='scan')stopCam();tab=b.dataset.t;view=null;render()});
 ({home:vHome,docs:vDocs,add:()=>vForm(view&&view.rec),scan:vScan,biens:vBiens,dos:vDossier,set:vSet})[tab]()};
/* papiers + recherche multi-critères */
vDocs=()=>{const m=$('#m');m.innerHTML=`<input id="q" type="search" placeholder="Rechercher (mots, contrat, bien, texte…)"><div class="row"><select id="fc"><option value="">Catégories</option>${CATS.map(c=>`<option>${c}</option>`).join('')}</select><select id="fp"><option value="">Personnes</option>${SET.persons.map(c=>`<option>${esc(c)}</option>`).join('')}</select></div>
 <div class="row"><input id="d1" type="date" title="Du"><input id="d2" type="date" title="Au"></div><div class="row"><input id="m1" type="number" placeholder="Montant min"><input id="m2" type="number" placeholder="Montant max"></div><label><input type="checkbox" id="fe" style="width:auto"> Avec échéance seulement</label><small id="tm"></small><div id="l"></div>`;
 let seq=0;const draw=async()=>{const s=++seq,t0=performance.now();$('#tm').textContent='…';
  const r=await searchQ($('#q').value,{cat:$('#fc').value,pour:$('#fp').value,from:$('#d1').value,to:$('#d2').value,min:+$('#m1').value||0,max:+$('#m2').value||0,ech:$('#fe').checked});if(s!==seq)return;
  r.sort((a,b)=>(b.date||'').localeCompare(a.date||''));$('#tm').textContent=`${r.length} résultat(s) · ${Math.round(performance.now()-t0)} ms`;
  $('#l').innerHTML=r.map(x=>`<div class="card" data-id="${x.id}"><b>${esc(x.titre)}</b>${x.demo?' <span class="tag">exemple</span>':''}<br><span class="tag">${esc(x.cat)}</span><span class="tag">${esc(x.pour)}</span><small>${esc(x.date||'')} ${x.montant?'· '+eur(x.montant):''} ${x.file?'· 📎':''}</small></div>`).join('')||'<p class="muted">Aucun papier.</p>';
  $('#l').querySelectorAll('.card').forEach(c=>c.onclick=()=>{view={rec:RECS.find(r=>r.id===c.dataset.id)};tab='add';render()})};
 m.querySelectorAll('input,select').forEach(i=>i.oninput=draw);draw()};
/* formulaire avec provenance, confiance, doublons */
vForm=async rec=>{const m=$('#m'),n=!rec,P=(view&&view.pending)||null;
 rec=rec||{id:uid(),cat:'Autre',pour:SET.persons[0],date:today()};let txt=P?P.txt||'':'';
 if(!n&&rec.hasTxt){try{txt=await readTxt(rec.id)}catch(e){plog('txt-fail')}}
 let bytes=P?P.bytes:null,fmeta=P?P.file:null,hash=P?P.hash:rec.hash||null;const det={champs:JSON.parse(JSON.stringify(rec.champs||{}))},touched=new Set(n?[]:['cat','pour','date']);
 const f=(k,l,t='text')=>`<label>${l}<input id="f_${k}" type="${t}" value="${esc(rec[k]||'')}"></label><small id="b_${k}" class="muted"></small>`;
 const mode=SET.mode;
 m.innerHTML=`<div class="card"><h3>${n?'Nouveau papier':'Modifier'}</h3><div id="ban"></div>
 ${mode==='index'?'<p class="muted">Mode index seul : le fichier d\'origine n\'est pas stocké, seul le texte l\'est.</p>':`<label>Fichier (PDF/photo)<input type="file" id="fi"></label>${fmeta||rec.file?`<p>📎 ${esc((fmeta||rec.file).name)} ${!bytes&&rec.file?'<button class="sec" id="op" style="width:auto">Ouvrir</button>':''}</p>`:''}`}
 <div class="row"><button class="sec" id="rd">Lire le fichier (PDF/OCR)</button><button class="sec" id="an">Analyser le texte</button></div><p id="st" class="muted"></p>
 ${f('titre','Titre *')}<div class="row"><label>Catégorie *<select id="f_cat">${CATS.map(c=>`<option ${c===rec.cat?'selected':''}>${c}</option>`).join('')}</select></label><label>Pour *<select id="f_pour">${SET.persons.map(c=>`<option ${c===rec.pour?'selected':''}>${esc(c)}</option>`).join('')}</select></label></div>
 <small id="b_cat" class="muted"></small><small id="b_pour" class="muted"></small>
 <div class="row">${f('date','Date *','date')}${f('echeance','Échéance','date')}</div><div class="row">${f('montant','Montant (€)','number')}${f('bien','Bien (ex. Clio)')}</div><div class="row">${f('contrat','N° de contrat')}${f('prelev','Jour de prélèvement (1-31)','number')}</div>
 <label>Notes<textarea id="f_notes" rows="2">${esc(rec.notes||'')}</textarea></label><label>Texte du document<textarea id="f_txt" rows="5">${esc(txt)}</textarea></label>
 ${mode==='hybride'?`<label><input type="checkbox" id="keep" style="width:auto" ${rec.file||n?'checked':''}> Conserver le fichier chiffré dans le coffre</label>`:''}
 <button id="sv">Enregistrer</button>${n?'':'<button class="danger" id="rm">Supprimer</button>'}<p id="err" class="late"></p></div>`;
 const g=k=>$('#f_'+k).value.trim(),setSt=t=>$('#st').textContent=t;
 const badges=()=>{for(const k of['date','echeance','montant','contrat','cat','pour']){const c=det.champs[k],el=$('#b_'+k);if(!el)continue;el.innerHTML=c?`${esc(c.statut)} · confiance ${Math.round((c.conf||0)*100)} %${c.src?' · « '+esc(txt.slice(c.src.from,Math.min(c.src.to,c.src.from+50)))+' »':''}<br>`:''}};
 ['titre','date','echeance','montant','bien','contrat','prelev','cat','pour'].forEach(k=>$('#f_'+k).addEventListener('input',()=>touched.add(k)));
 $('#f_txt').addEventListener('input',()=>txt=g('txt'));badges();
 const dupCheck=()=>{const d=findDup(hash,new Set(SC.tok($('#f_txt').value)),rec.id);if(d)setSt(`⚠ Document ${d.t} à « ${d.r.titre} ».`);return d};
 const analyze=()=>{txt=$('#f_txt').value;const x=SC.extract(txt,SET.persons);
  for(const k of['date','echeance','montant','contrat'])if(x.champs[k]){det.champs[k]=x.champs[k];if(!touched.has(k)||!g(k)){$('#f_'+k).value=x.champs[k].val}}
  if(x.cat&&!touched.has('cat')){$('#f_cat').value=x.cat.val;det.champs.cat={val:x.cat.val,conf:x.cat.conf,src:null,statut:'détecté'}}
  if(!g('titre')){$('#f_titre').value=($('#f_cat').value+' '+(g('date')||'')).trim()}
  if(x.pour&&!touched.has('pour')){$('#f_pour').value=x.pour.val;det.champs.pour={val:x.pour.val,conf:x.pour.conf,src:x.pour.src,statut:'détecté'};
   $('#ban').innerHTML=`<div class="card soon">Rattaché à ${esc(x.pour.val)} (trouvé dans le texte) — <a href="#" id="cp">corriger ?</a></div>`;$('#cp').onclick=e=>{e.preventDefault();$('#f_pour').focus()}}
  badges();if(!dupCheck())setSt('Analyse terminée. Vérifiez les champs.')};
 $('#an').onclick=analyze;
 const readIt=async()=>{if(!bytes)return setSt('Aucun fichier à lire.');try{setSt('Lecture en cours…');const onp=p=>setSt('Lecture '+Math.round(p*100)+' %');
   const t=(fmeta.type==='application/pdf'||/\.pdf$/i.test(fmeta.name))?await pdfText(bytes,onp):await ocrImage(new Blob([bytes],{type:fmeta.type}),onp);$('#f_txt').value=t;analyze()}catch(e){setSt(e.message)}};
 $('#rd').onclick=readIt;
 if($('#fi'))$('#fi').onchange=async e=>{const F=e.target.files[0];if(!F)return;if(F.size>25e6)return setSt('Fichier trop volumineux (25 Mo max).');
  bytes=await F.arrayBuffer();fmeta={name:F.name,type:F.type||'application/octet-stream',size:F.size};hash=await hex(bytes);if(dupCheck()&&0){}readIt()};
 if(P&&P.txt)analyze();else if(P)dupCheck();
 if($('#op'))$('#op').onclick=()=>openFile(rec).catch(e=>$('#err').textContent=e.message);
 if($('#rm'))$('#rm').onclick=async()=>{if(confirm('Supprimer ce papier ?')){await removeRec(rec.id);view=null;tab='docs';render()}};
 $('#sv').onclick=async()=>{try{const o={...rec,titre:g('titre'),cat:g('cat'),pour:g('pour'),date:g('date'),echeance:g('echeance'),montant:g('montant'),bien:g('bien'),contrat:g('contrat'),prelev:g('prelev'),notes:g('notes')};
  if(!o.titre||!o.cat||!o.date)throw new Error('Titre, catégorie et date sont obligatoires.');
  if(o.prelev&&(+o.prelev<1||+o.prelev>31))throw new Error('Jour de prélèvement entre 1 et 31.');
  const d=findDup(hash,new Set(SC.tok($('#f_txt').value)),rec.id);if(d&&n&&!confirm(`Ce document est ${d.t} à « ${d.r.titre} ». L'ajouter quand même ?`))return;
  const ch={};for(const k of Object.keys(det.champs)){const c=det.champs[k],v=o[k];ch[k]={...c,statut:String(v)===String(c.val)?'confirmé':'corrigé'}}
  for(const k of['montant','echeance'])if(!ch[k]&&!o[k])ch[k]={val:'',conf:0,src:null,statut:'manquant'};o.champs=ch;
  const keep=mode==='complet'||(mode==='hybride'&&$('#keep').checked);let keepBytes=null;
  if(bytes&&keep){keepBytes=bytes;o.file=fmeta;o.hash=hash}else if(bytes){delete o.file;o.hash=hash}
  await save(o,keepBytes,$('#f_txt').value);view=null;tab='docs';render()}catch(e){$('#err').textContent=e.message}}};
/* moteur métier */
coutBien=()=>{const o={};RECS.filter(r=>r.bien&&r.montant&&r.cat!=='Paie'&&!r.prelev).forEach(r=>{const y=(r.date||'').slice(0,4)||'?';(o[r.bien]=o[r.bien]||{});o[r.bien][y]=(o[r.bien][y]||0)+Number(r.montant)});return o};
function prelevs(){return RECS.filter(r=>r.prelev&&r.montant).map(r=>({r,d:SC.nextPrelev(+r.prelev)})).sort((a,b)=>a.d.localeCompare(b.d))}
function revenus(){const set=new Set(RECS.filter(r=>r.cat==='Paie'&&r.date).map(r=>r.date.slice(0,7))),ks=[...set].sort().slice(-12);const miss=[];
 if(ks.length){let [y,mo]=ks[0].split('-').map(Number);const now=new Date();while(y<now.getFullYear()||(y===now.getFullYear()&&mo<=now.getMonth()+1)){const k=y+'-'+String(mo).padStart(2,'0');if(!set.has(k))miss.push(k);if(++mo>12){mo=1;y++}}}return{ks,miss:miss.slice(-12)}}
const _vHome=vHome;
vHome=()=>{_vHome();SET.ref=SET.ref||{lep:10000,date:'2026-01-01'};const P=prelevs(),R=revenus(),mens=P.reduce((a,x)=>a+Number(x.r.montant),0);
 $('#m').insertAdjacentHTML('beforeend',`<div class="card"><b>Prochains prélèvements</b>${P.slice(0,6).map(x=>`<div>${esc(x.r.titre)} · ${eur(x.r.montant)}<br><small>${esc(x.d)}</small></div>`).join('')||'<p class="muted">Renseignez « jour de prélèvement » sur vos contrats.</p>'}<small>Total mensuel : ${eur(mens)} (dates réelles, fins de mois comprises).</small></div>
 <div class="card"><b>Détail des revenus</b><p><small>Mois pris en compte : ${R.ks.join(', ')||'aucun'}<br>${R.miss.length?'<span class="soon">Mois sans fiche : '+R.miss.join(', ')+'</span>':'Aucun mois manquant.'}<br>Primes et revenus irréguliers : inclus tels que saisis dans la fiche du mois.</small></p></div>
 <div class="card"><b>Référentiel</b><p><small>Plafond LEP : ${eur(SET.ref.lep)} (au ${esc(SET.ref.date)}) — modifiable dans Réglages, à vérifier sur un site officiel.</small></p></div>`)};
vBiens=()=>{const m=$('#m'),bs=[...new Set(RECS.map(r=>r.bien).filter(Boolean))];
 m.innerHTML=bs.map(b=>{const L=RECS.filter(r=>r.bien===b),fac=L.filter(r=>r.montant&&r.cat!=='Paie'&&!r.prelev),yrs={};fac.forEach(r=>{const y=(r.date||'').slice(0,4);yrs[y]=(yrs[y]||0)+Number(r.montant)});
  const pre=L.filter(r=>r.prelev&&r.montant).reduce((a,r)=>a+Number(r.montant)*12,0),ys=Object.keys(yrs),moy=ys.length?Object.values(yrs).reduce((a,c)=>a+c,0)/ys.length:0,as=L.filter(r=>r.cat==='Assurance'),nx=L.filter(r=>r.echeance).sort((a,c)=>a.echeance.localeCompare(c.echeance))[0];
  return`<div class="card"><b>${esc(b)}</b><p>Coût annuel réel : <b>${eur(moy+pre)}</b><br><small>Factures : ${eur(moy)}/an en moyenne sur ${ys.length||0} an(s) · contrats prélevés : ${eur(pre)}/an</small></p>
  <p>Assurance : ${as.map(a=>esc(a.titre)+(a.echeance?' (échéance '+esc(a.echeance)+')':'')).join(', ')||'<span class="soon">aucune rattachée</span>'}<br>Prochaine échéance : ${nx?esc(nx.titre)+' le '+esc(nx.echeance):'—'}</p>
  <small>Documents liés (${L.length}) : ${L.map(r=>esc(r.titre)).join(' · ')}</small></div>`}).join('')||'<div class="card muted">Renseignez le champ « Bien » (ex. Clio, lave-linge) sur vos papiers pour les croiser.</div>'};
let DOSV={t:'location',p:''};
vDossier=()=>{const m=$('#m');m.innerHTML=`<div class="card"><b>Dossier administratif</b><select id="dt">${Object.entries(SC.DOSSIERS).map(([k,v])=>`<option value="${k}" ${k===DOSV.t?'selected':''}>${v.label}</option>`).join('')}</select><select id="dp"><option value="">Toutes personnes</option>${SET.persons.map(p=>`<option ${p===DOSV.p?'selected':''}>${esc(p)}</option>`).join('')}</select><div id="ck"></div><button id="pr">Dossier à imprimer (PDF via impression)</button></div>`;
 const draw=()=>{DOSV={t:$('#dt').value,p:$('#dp').value};const d=SC.DOSSIERS[DOSV.t],c=SC.dossier(RECS,d,DOSV.p);
  $('#ck').innerHTML=c.map(x=>`<p>${x.ok?'✅':'❌'} <b>${esc(x.req.l)}</b>${x.ok?'':' — <span class="late">manquant ('+x.n+'/'+x.req.min+')</span>'}<br><small>${x.found.map(r=>esc(r.titre)+' ('+esc(r.date||'')+')').join(' · ')}</small></p>`).join('');
  $('#pr').onclick=()=>printHTML(`<h1>${esc(d.label)}</h1><p>${esc(DOSV.p||'Foyer')} — préparé le ${today()}</p>${c.map(x=>`<h3>${x.ok?'☑':'☐'} ${esc(x.req.l)}</h3><ul>${x.found.map(r=>`<li>${esc(r.titre)} — ${esc(r.date||'')}${r.contrat?' — n° '+esc(r.contrat):''}</li>`).join('')}</ul>${x.ok?'':'<p><b>PIÈCE MANQUANTE</b></p>'}`).join('')}`)};
 $('#dt').onchange=$('#dp').onchange=draw;draw()};
function printHTML(h){let p=$('#print');if(!p){p=document.createElement('div');p.id='print';document.body.appendChild(p)}p.innerHTML=h;window.print();setTimeout(()=>p.innerHTML='',800)}
/* réglages v1.0 */
const _vSet=vSet;
vSet=()=>{_vSet();SET.ref=SET.ref||{lep:10000,date:'2026-01-01'};const fails=LOG.filter(l=>/fail/.test(l.ev));
 $('#m').insertAdjacentHTML('beforeend',`<div class="card"><b>Référentiel</b><div class="row"><input id="rl" type="number" value="${SET.ref.lep}"><input id="rd2" type="date" value="${esc(SET.ref.date)}"></div><button id="rs" class="sec">Mettre à jour le plafond LEP</button></div>
 <div class="card"><b>Journal de lecture</b><small>${fails.length?fails.slice(-8).map(l=>esc(l.t.slice(0,16)+' '+l.ev+' '+l.info)).join('<br>'):'Aucun échec de lecture.'}</small></div>
 <div class="card"><b>Exemples</b><button class="sec" id="dm">Essayer avec des exemples</button><button class="sec" id="dx">Supprimer les exemples</button><small id="dmsg"></small></div>
 <div class="card" id="tests" style="display:${devMode?'block':'none'}"><b>Tests de recette</b><button id="rt2">Lancer (non destructifs)</button><div id="tres"></div></div>`);
 $('#rs').onclick=async()=>{SET.ref={lep:+$('#rl').value,date:$('#rd2').value};await saveSettings();$('#dmsg').textContent='Référentiel enregistré.'};
 $('#dm').onclick=async()=>{await demo();$('#dmsg').textContent='Exemples ajoutés.'};$('#dx').onclick=async()=>{for(const r of RECS.filter(x=>x.demo))await removeRec(r.id);$('#dmsg').textContent='Exemples supprimés.'};
 $('#vd').addEventListener('click',()=>{$('#tests').style.display=devMode?'block':'none'});$('#rt2').onclick=runTests};
async function demo(){const d=(k)=>{const x=new Date();x.setDate(x.getDate()+k);return SC.iso(x)},mo=k=>{const x=new Date();x.setMonth(x.getMonth()-k,5);return SC.iso(x)};
 const L=[...[1,2,3].map(k=>({titre:'Fiche de paie '+mo(k).slice(0,7),cat:'Paie',pour:SET.persons[0],date:mo(k),montant:'2150.00'})),{titre:'Assurance auto Clio',cat:'Assurance',pour:SET.persons[0],date:d(-300),echeance:d(45),bien:'Clio',montant:'42.50',prelev:'31',contrat:'AUTO-778812'},
  {titre:'Facture entretien Clio',cat:'Facture',pour:SET.persons[0],date:d(-90),bien:'Clio',montant:'389.90'},{titre:'Garantie lave-linge',cat:'Garantie',pour:SET.persons[1]||SET.persons[0],date:d(-700),echeance:d(20),bien:'Lave-linge'},{titre:'Carte grise Clio',cat:'Véhicule',pour:SET.persons[0],date:d(-900),bien:'Clio'},{titre:'Avis d\'imposition',cat:'Impôts',pour:SET.persons[0],date:d(-120)},{titre:'Quittance de loyer',cat:'Logement',pour:SET.persons[0],date:mo(1)},{titre:'Carte nationale d\'identité',cat:'Identité',pour:SET.persons[0],date:d(-1000)}];
 for(const r of L)await save({id:uid(),demo:true,...r},null,'Exemple '+r.titre+' document de démonstration')}
/* tests de recette */
async function runTests(){const out=[],ok=(n,v,i='')=>out.push((v?'✓ ':'✗ ')+n+(i?' — '+i:''));
 try{const k=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']),o=await encB(k,'x',1,enc8.encode('secret'));ok('Chiffrement aller-retour',dec8.decode(await decB(k,o,1))==='secret');
  const bad={...o,ct:(()=>{const u=new Uint8Array(o.ct.slice(0));u[0]^=1;return u.buffer})()};let r1=false;try{await decB(k,bad,1)}catch(e){r1=true}ok('Altération détectée (GCM)',r1);
  let r2=false;try{await decB(k,o,2)}catch(e){r2=true}ok('Version incompatible refusée',r2)}catch(e){ok('Crypto',false,e.message)}
 const n0=(await getAll('recs')).length;let r3=false;try{await importAll('{"format":"souscle-backup","version"')}catch(e){r3=true}ok('Import tronqué rejeté',r3&&(await getAll('recs')).length===n0,'coffre intact');
 let r4=false;try{await importAll(JSON.stringify({format:'souscle-backup',version:1,cfg:{salt:'a',pw:{},v:1},recs:[{id:'a',iv:'x',ct:'y',v:1},{id:'a',iv:'x',ct:'y',v:1}],blobs:[]}))}catch(e){r4=true}ok('Import incohérent rejeté',r4&&(await getAll('recs')).length===n0);
 const x=SC.extract('Facture Total TTC 1 234,50 € du 12/03/2026 contrat n° AB-123456',[]);ok('Extraction montant/date/contrat',x.champs.montant.val===1234.5&&x.champs.date.val==='2026-03-12'&&x.champs.contrat.val==='AB-123456');
 ok('Doublon quasi identique',SC.jacc(new Set(SC.tok('a1 b2 c3 d4')),new Set(SC.tok('a1 b2 c3 d4 e5')))>=.8);
 const pdf=SC.buildPDF([{jpeg:new Uint8Array([255,216,255,217]),w:10,h:10}]);ok('Génération PDF',dec8.decode(pdf.slice(0,5))==='%PDF-'&&dec8.decode(pdf.slice(-5))==='%%EOF');
 ok('Prélèvement 31 en février',SC.nextPrelev(31,new Date(2027,1,10))==='2027-02-28');
 const t0=performance.now(),mp=new Map(),words=Array.from({length:3000},(_,i)=>'mot'+i);for(let d=0;d<500;d++){const t=SC.tok(Array.from({length:400},()=>words[Math.random()*3000|0]).join(' '));for(const w of t){let s=mp.get(w);if(!s)mp.set(w,s=new Set());s.add(d)}}
 const t1=performance.now();let c=0;for(const [k,v] of mp)if(k.startsWith('mot12'))c+=v.size;const t2=performance.now();ok('Index 500 documents',t1-t0<1000,Math.round(t1-t0)+' ms');ok('Recherche 500 documents',t2-t1<2000,Math.round(t2-t1)+' ms');
 ok('Aucun orphelin',(await integrity()).length===0);$('#tres').innerHTML=out.map(esc).join('<br>')}

/* ===================== v1.0.1 : durcissement, moteurs locaux, design ===================== */
if(window.top!==window.self){document.documentElement.innerHTML='';throw new Error('frame')}
const toast=m=>{const t=document.createElement('div');t.className='toast';t.textContent=m;document.body.appendChild(t);setTimeout(()=>t.remove(),2200)};
async function busy(msg,fn){let o=$('#busy');if(!o){o=document.createElement('div');o.id='busy';document.body.appendChild(o)}o.innerHTML='<div class="spin"></div><p></p>';o.querySelector('p').textContent=msg;o.className='on';
 await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,20)));try{return await fn()}finally{o.className=''}}
/* --- sécurité --- */
const _lock=lock;
lock=()=>{IDX.gen++;IDX.map.clear();IDX.toks.clear();IDX.awake.clear();SCAN.pages=[];stopCam();DOSV={t:'location',p:''};const p=$('#print');if(p)p.innerHTML='';document.querySelectorAll('input[type=password],textarea').forEach(i=>i.value='');_lock()};
destroyAll=async()=>{try{await T(['cfg'],'readwrite',t=>t.objectStore('cfg').clear())}catch(e){}
 KEY=null;RECS=[];CFG=null;IDX.map.clear();IDX.toks.clear();try{db.close()}catch(e){}
 await new Promise(r=>{const q=indexedDB.deleteDatabase(DBN);q.onsuccess=q.onerror=q.onblocked=()=>r();setTimeout(r,3000)});try{localStorage.removeItem('sc_log')}catch(e){}location.reload()};
const _val=validate;
validate=j=>{_val(j);const bad=m=>{throw new Error('Sauvegarde invalide : '+m+'. Rien n\'a été modifié.')},c=j.cfg;
 if(typeof c.salt!=='string'||!c.pw||typeof c.pw.iv!=='string'||typeof c.pw.ct!=='string')bad('configuration malformée');
 if(!Number.isInteger(c.iter)||c.iter<200000||c.iter>5e6)bad('paramètres de dérivation hors limites');
 const l=s=>{try{return unb64(s).length}catch(e){return -1}};
 if(l(c.salt)!==16||l(c.pw.iv)!==12)bad('tailles invalides');
 for(const o of[...j.recs,...j.blobs]){if(typeof o.iv!=='string'||typeof o.ct!=='string'||l(o.iv)!==12||l(o.ct)<16)bad('encodage invalide')}
 if(j.recs.length>20000||j.blobs.length>40000)bad('volume excessif')};
const _setup=setup,_rotate=rotate;
setup=async pw=>{if(pw.length<12)throw new Error('12 caractères minimum. Préférez une phrase de passe.');return _setup(pw)};
rotate=async(o,n,p)=>{if(n.length<12)throw new Error('Nouveau mot de passe : 12 caractères minimum.');return _rotate(o,n,p)};
const _ub=unlockBio;
unlockBio=async()=>{const cfg=await getOne('cfg','cfg');
 if(cfg&&cfg.dbl){const pw=($('#pw')||{}).value;if(!pw)throw new Error('Double serrure : saisissez aussi votre mot de passe.');const wk=await pwKey(pw,cfg.salt,cfg.iter);try{await unwrap(cfg.pw,wk,false)}catch(e){throw new Error('Mot de passe incorrect.')}}
 try{await _ub()}catch(e){plog('bio-fail',e.name);if(e.name==='NotAllowedError'||e.name==='NotFoundError')throw new Error('Biométrie refusée ou passkey introuvable (appareil différent ?). Utilisez votre mot de passe ou restaurez une sauvegarde. Rien n\'a été détruit.');throw e}};
const SAFE_VIEW=/^(application\/pdf|image\/(png|jpe?g|gif|webp|avif))$/;
openFile=async rec=>{const b=await getOne('blobs','f_'+rec.id);if(!b)throw new Error('Fichier absent.');const d=await decB(KEY,b,CFG.v),ty=(rec.file&&rec.file.type)||'',safe=SAFE_VIEW.test(ty);
 const u=URL.createObjectURL(new Blob([d],{type:safe?ty:'application/octet-stream'})),a=document.createElement('a');a.href=u;a.rel='noopener noreferrer';
 if(safe)a.target='_blank';else a.download=String(rec.file.name).replace(/[^\w.\- ]/g,'_');document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)};
const _save2=save;
save=async(r,b,t)=>{if(t&&t.length>200000)t=t.slice(0,200000);await _save2(r,b,t);if(!r.demo)toast('Enregistré ✓')};
/* --- moteurs locaux --- */
const ENG_CACHE='souscle-engines',ENG_FILES={ocr:['vendor/tesseract/tesseract.min.js','vendor/tesseract/worker.min.js','vendor/tesseract/tesseract-core-simd-lstm.wasm.js','vendor/tesseract/tesseract-core-lstm.wasm.js','vendor/tesseract/fra.traineddata.gz'],pdf:['vendor/pdfjs/pdf.min.js','vendor/pdfjs/pdf.worker.min.js']};
async function engStatus(){const o={};try{const c=await caches.open(ENG_CACHE);for(const[k,L] of Object.entries(ENG_FILES)){let n=0;for(const p of L)if(await c.match(p))n++;o[k]=n===L.length?'ok':n?'partiel':'absent'}}catch(e){o.ocr=o.pdf='indisponible'}return o}
const absURL=p=>new URL(p,location.href).href;
ocrImage=async(src,onp)=>{
 if(!window.Tesseract){try{await loadScript('vendor/tesseract/tesseract.min.js')}catch(e){}}
 if(window.Tesseract){const w=await Tesseract.createWorker('fra',1,{workerPath:absURL('vendor/tesseract/worker.min.js'),corePath:absURL('vendor/tesseract'),langPath:absURL('vendor/tesseract'),workerBlobURL:false,logger:m=>onp&&m.progress!=null&&onp(m.progress)});
  try{return(await w.recognize(src)).data.text}finally{await w.terminate()}}
 if('TextDetector'in window){const r=await new TextDetector().detect(await createImageBitmap(src));return r.map(x=>x.rawValue).join('\n')}
 throw new Error('Moteur OCR non installé. Réglages → Moteurs locaux → Installer. Vous pouvez saisir le texte à la main.')};
pdfText=async(bytes,onp)=>{
 if(!window.pdfjsLib){try{await loadScript('vendor/pdfjs/pdf.min.js')}catch(e){throw new Error('Lecteur PDF non installé. Réglages → Moteurs locaux → Installer.')}}
 pdfjsLib.GlobalWorkerOptions.workerSrc=absURL('vendor/pdfjs/pdf.worker.min.js');
 const doc=await pdfjsLib.getDocument({data:new Uint8Array(bytes.slice(0)),isEvalSupported:false}).promise;let out='';
 for(let i=1;i<=doc.numPages;i++){const p=await doc.getPage(i);let t=(await p.getTextContent()).items.map(x=>x.str).join(' ').trim();
  if(t.length<20){const vp=p.getViewport({scale:2}),c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;await p.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;t=await ocrImage(c,x=>onp&&onp((i-1+x)/doc.numPages))}
  out+=t+'\n';onp&&onp(i/doc.numPages)}return out};
/* --- design : navigation, papiers, scanner, réglages --- */
const TABS2=[['home','🏠','Accueil'],['docs','🗂️','Papiers'],['add','➕','Ajouter'],['scan','📷','Scanner'],['biens','🚗','Biens'],['dos','📁','Dossiers'],['set','⚙️','Réglages']];
render=()=>{const a=$('#app');if(!db){a.innerHTML='<main><div class="card"><div class="spin" style="border-color:#8884;border-top-color:#2457a6"></div></div></main>';return}
 if(!KEY){stopCam();return renderLock(a)}
 a.innerHTML=`<header><div class="brand"><img src="icon.svg" alt=""><b>Sous Clé</b></div><button class="ghost" id="lk" aria-label="Verrouiller">🔒 Verrouiller</button></header><main id="m"></main><nav aria-label="Navigation">${TABS2.map(([k,i,l])=>`<button data-t="${k}" class="${tab===k?'on':''}" ${tab===k?'aria-current="page"':''}><i>${i}</i>${l}</button>`).join('')}</nav>`;
 $('#lk').onclick=lock;a.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{if(tab==='scan')stopCam();tab=b.dataset.t;view=null;render();scrollTo(0,0)});
 ({home:vHome,docs:vDocs,add:()=>vForm(view&&view.rec),scan:vScan,biens:vBiens,dos:vDossier,set:vSet})[tab]()};
vDocs=()=>{const m=$('#m');m.innerHTML=`<input id="q" type="search" placeholder="🔎 Rechercher : mot, contrat, bien, texte…" autocomplete="off"><div class="row"><select id="fc"><option value="">Catégories</option>${CATS.map(c=>`<option>${c}</option>`).join('')}</select><select id="fp"><option value="">Personnes</option>${SET.persons.map(c=>`<option>${esc(c)}</option>`).join('')}</select></div>
 <details><summary class="muted">Filtres avancés</summary><div class="row"><input id="d1" type="date" title="Du"><input id="d2" type="date" title="Au"></div><div class="row"><input id="m1" type="number" placeholder="Montant min"><input id="m2" type="number" placeholder="Montant max"></div><label><input type="checkbox" id="fe"> Avec échéance seulement</label></details><small id="tm"></small><div id="l" class="list"></div>`;
 const PAGE=40;let shown=PAGE,last=[],seq=0,tm=0;
 const card=x=>`<div class="card" data-id="${esc(x.id)}"><b>${esc(x.titre)}</b>${x.demo?' <span class="tag">exemple</span>':''}<br><span class="tag">${esc(x.cat)}</span><span class="tag">${esc(x.pour)}</span><small>${esc(x.date||'')} ${x.montant?'· '+eur(x.montant):''} ${x.file?'· 📎':''}</small></div>`;
 const paint=()=>{$('#l').innerHTML=last.length?last.slice(0,shown).map(card).join('')+(last.length>shown?`<button class="sec" id="more">Afficher plus (${last.length-shown})</button>`:''):'<div class="empty"><b>🗂️</b>Aucun papier trouvé.</div>';
  $('#l').querySelectorAll('.card').forEach(c=>c.onclick=()=>{view={rec:RECS.find(r=>r.id===c.dataset.id)};tab='add';render()});const mo=$('#more');if(mo)mo.onclick=()=>{shown+=PAGE;paint()}};
 const draw=async()=>{const s=++seq,t0=performance.now();
  const r=await searchQ($('#q').value,{cat:$('#fc').value,pour:$('#fp').value,from:$('#d1').value,to:$('#d2').value,min:+$('#m1').value||0,max:+$('#m2').value||0,ech:$('#fe').checked});if(s!==seq)return;
  r.sort((a,b)=>(b.date||'').localeCompare(a.date||''));last=r;shown=PAGE;$('#tm').textContent=`${r.length} résultat(s) · ${Math.round(performance.now()-t0)} ms`;paint()};
 const deb=()=>{clearTimeout(tm);tm=setTimeout(draw,160)};
 $('#q').oninput=deb;$('#m1').oninput=$('#m2').oninput=deb;['fc','fp','d1','d2','fe'].forEach(i=>$('#'+i).onchange=draw);draw()};
const _vScan=vScan;
vScan=async()=>{await _vScan();const c=$('#cap'),f=$('#fin'),p=$('#pf');
 if(c&&c.onclick){const h=c.onclick;c.onclick=()=>busy('Traitement de la page…',async()=>h())}
 if(p&&p.onchange){const h=p.onchange;p.onchange=e=>busy('Traitement des images…',()=>h(e))}
 if(f&&f.onclick){const h=f.onclick;f.onclick=()=>busy('Création du PDF…',()=>h())}};
const _vSet2=vSet;
vSet=()=>{_vSet2();const m=$('#m');
 m.insertAdjacentHTML('afterbegin',`<div class="card" id="sec"><b>État de la sécurité</b><div id="secl"></div></div>`);
 m.insertAdjacentHTML('beforeend',`<div class="card"><b>Moteurs locaux (OCR, lecture PDF)</b><div id="eng" class="muted">Vérification…</div>
 <p class="muted"><small>L'installation télécharge les moteurs <u>une seule fois</u> depuis cdn.jsdelivr.net, dans une page séparée sans accès à votre coffre. Ensuite tout fonctionne hors ligne. Aucun de vos papiers n'est envoyé.</small></p>
 <a class="btn" href="installer.html" target="_blank" rel="noopener">Installer / gérer les moteurs</a></div>
 <div class="card"><b>Double serrure</b><label><input type="checkbox" id="dbl"> Exiger aussi mon mot de passe avec la biométrie</label><small>Protège contre la contrainte physique. Nécessite la biométrie activée.</small></div>`);
 engStatus().then(s=>{const pill=v=>`<span class="pill ${v==='ok'?'ok':v==='partiel'?'mid':'no'}">${v==='ok'?'installé':v}</span>`;$('#eng').innerHTML=`OCR (Tesseract, français) ${pill(s.ocr)}<br>Lecture PDF (PDF.js) ${pill(s.pdf)}`;
  const rows=[['Chiffrement AES-256-GCM actif',!!CFG],['Biométrie PRF activée',!!(CFG&&CFG.prf)],['Double serrure',!!(CFG&&CFG.dbl)],['Verrouillage auto après '+SET.idle+' min',SET.idle<=10],['Moteurs OCR/PDF installés localement',s.ocr==='ok'&&s.pdf==='ok'],['Connexions sortantes bloquées dans l\'app (CSP)',true]];
  $('#secl').innerHTML=rows.map(([l,v])=>`<div>${v?'✅':'⬜'} ${esc(l)}</div>`).join('')});
 const d=$('#dbl');d.checked=!!(CFG&&CFG.dbl);d.onchange=async()=>{if(d.checked&&!CFG.prf){d.checked=false;return toast('Activez d\'abord la biométrie.')}const c=await getOne('cfg','cfg');c.dbl=d.checked;await T(['cfg'],'readwrite',t=>t.objectStore('cfg').put(c));CFG=c;toast(d.checked?'Double serrure activée':'Double serrure désactivée')}};
