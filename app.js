"use strict";
const APP_VERSION='0.8.0',DBN='souscle',enc8=new TextEncoder(),dec8=new TextDecoder();
const CATS=['Identité','Paie','Garantie','Contrat','Assurance','Véhicule','Logement','Santé','Impôts','Facture','Autre'];
let db=null,KEY=null,CFG=null,RECS=[],SET={persons:['Monsieur','Madame'],mode:'hybride',idle:5},tab='home',lockTimer=null,view=null,devMode=false;
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const b64=u=>{u=new Uint8Array(u);let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s)};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),rnd=n=>crypto.getRandomValues(new Uint8Array(n)),uid=()=>b64(rnd(9)).replace(/[+/=]/g,'x');
/* journal : jamais de donnée en clair */
const LOG=[];function plog(ev,info){LOG.push({t:new Date().toISOString(),v:APP_VERSION,ev,info:String(info||'').slice(0,120)});if(LOG.length>200)LOG.shift();try{localStorage.setItem('sc_log',JSON.stringify(LOG))}catch(e){}}
window.addEventListener('error',e=>plog('error',e.message));window.addEventListener('unhandledrejection',e=>plog('reject',e.reason&&e.reason.message));
/* IndexedDB */
function openDB(){return new Promise((res,rej)=>{const r=indexedDB.open(DBN,1);r.onupgradeneeded=()=>{const d=r.result;for(const s of['cfg','recs','blobs'])if(!d.objectStoreNames.contains(s))d.createObjectStore(s,{keyPath:'id'})};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function T(stores,mode,fn){return new Promise((res,rej)=>{const t=db.transaction(stores,mode);let out;t.oncomplete=()=>res(out);t.onabort=t.onerror=()=>rej(t.error||new Error('Transaction annulée'));out=fn(t)})}
const all=(s)=>T([s],'readonly',t=>{const r=t.objectStore(s).getAll();return r}).then(r=>r.result||[]).catch(()=>[]);
const getAll=s=>new Promise((res,rej)=>{const t=db.transaction([s]);const r=t.objectStore(s).getAll();t.oncomplete=()=>res(r.result);t.onerror=()=>rej(t.error)});
const getOne=(s,id)=>new Promise((res,rej)=>{const t=db.transaction([s]);const r=t.objectStore(s).get(id);t.oncomplete=()=>res(r.result);t.onerror=()=>rej(t.error)});
/* Crypto */
const ITER=600000;
async function pwKey(pw,salt,iter){const b=await crypto.subtle.importKey('raw',enc8.encode(pw),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:iter,hash:'SHA-256'},b,{name:'AES-GCM',length:256},false,['wrapKey','unwrapKey'])}
async function wrap(mk,wk){const iv=rnd(12);return{iv,ct:await crypto.subtle.wrapKey('raw',mk,wk,{name:'AES-GCM',iv})}}
const unwrap=(w,wk,ext)=>crypto.subtle.unwrapKey('raw',w.ct,wk,{name:'AES-GCM',iv:w.iv},{name:'AES-GCM'},ext,['encrypt','decrypt']);
const aad=(id,v)=>enc8.encode(id+'|'+v);
async function encB(key,id,v,bytes){const iv=rnd(12);return{id,v,iv,ct:await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(id,v)},key,bytes)}}
async function decB(key,o,vExp){if(o.v!==vExp)throw new Error('Version incompatible: '+o.id);return crypto.subtle.decrypt({name:'AES-GCM',iv:o.iv,additionalData:aad(o.id,o.v)},key,o.ct)}
const encJ=(k,id,v,obj)=>encB(k,id,v,enc8.encode(JSON.stringify(obj)));
/* Setup / unlock */
async function setup(pw){
 const salt=rnd(16),wk=await pwKey(pw,salt,ITER),mk=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt','decrypt']);
 const w=await wrap(mk,wk);const cfg={id:'cfg',v:1,salt,iter:ITER,pw:w,prf:null,created:Date.now()};
 const key=await unwrap(w,wk,false);const s=await encJ(key,'settings',1,SET);
 await T(['cfg','recs'],'readwrite',t=>{t.objectStore('cfg').put(cfg);t.objectStore('recs').put(s)});
 CFG=cfg;KEY=key;plog('setup');await loadAll()}
async function unlockPw(pw){const cfg=await getOne('cfg','cfg');const wk=await pwKey(pw,cfg.salt,cfg.iter);let k;
 try{k=await unwrap(cfg.pw,wk,false)}catch(e){plog('unlock-fail');throw new Error('Mot de passe incorrect.')}
 CFG=cfg;KEY=k;await loadAll();plog('unlock')}
async function prfKey(cred,salt){const r=await navigator.credentials.get({publicKey:{challenge:rnd(32),allowCredentials:[{type:'public-key',id:cred}],userVerification:'required',extensions:{prf:{eval:{first:salt}}}}});
 const o=r.getClientExtensionResults().prf;if(!o||!o.results||!o.results.first)throw new Error('PRF indisponible');
 const base=await crypto.subtle.importKey('raw',o.results.first,'HKDF',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:new Uint8Array(0),info:enc8.encode('souscle-prf')},base,{name:'AES-GCM',length:256},false,['wrapKey','unwrapKey'])}
async function unlockBio(){const cfg=await getOne('cfg','cfg');if(!cfg||!cfg.prf)throw new Error('Biométrie non activée.');
 const wk=await prfKey(cfg.prf.cred,cfg.prf.salt);KEY=await unwrap(cfg.prf.w,wk,false);CFG=cfg;await loadAll();plog('unlock-bio')}
async function enrollBio(pw){
 const cred=await navigator.credentials.create({publicKey:{rp:{name:'Sous Clé'},user:{id:rnd(16),name:'foyer',displayName:'Foyer'},challenge:rnd(32),pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],authenticatorSelection:{userVerification:'required',residentKey:'preferred'},extensions:{prf:{}}}});
 const ext=cred.getClientExtensionResults().prf;if(!ext||!ext.enabled)throw new Error('Cet appareil ne supporte pas la biométrie PRF. Le mot de passe reste actif.');
 const cfg=await getOne('cfg','cfg'),pwk=await pwKey(pw,cfg.salt,cfg.iter);let mk;
 try{mk=await unwrap(cfg.pw,pwk,true)}catch(e){throw new Error('Mot de passe incorrect.')}
 const salt=rnd(32),wk=await prfKey(new Uint8Array(cred.rawId),salt),w=await wrap(mk,wk);
 cfg.prf={cred:new Uint8Array(cred.rawId),salt,w};await T(['cfg'],'readwrite',t=>t.objectStore('cfg').put(cfg));CFG=cfg;plog('bio-enrolled')}
function lock(){KEY=null;RECS=[];CFG=null;clearTimeout(lockTimer);view=null;plog('lock');render()}
function touch(){clearTimeout(lockTimer);if(KEY)lockTimer=setTimeout(lock,(SET.idle||5)*60000)}
async function loadAll(){const rows=await getAll('recs');RECS=[];
 for(const r of rows){try{const o=JSON.parse(dec8.decode(await decB(KEY,r,CFG.v)));if(r.id==='settings')SET=Object.assign(SET,o);else RECS.push(o)}catch(e){plog('read-fail',r.id)}}
 touch()}
/* Écriture transactionnelle record + blob */
async function save(rec,fileBytes){rec.maj=Date.now();
 const e=await encJ(KEY,rec.id,CFG.v,rec);const b=fileBytes?await encB(KEY,'f_'+rec.id,CFG.v,fileBytes):null;
 try{await T(['recs','blobs'],'readwrite',t=>{t.objectStore('recs').put(e);if(b)t.objectStore('blobs').put(b)})}
 catch(err){plog('save-fail',err.name);throw new Error(err.name==='QuotaExceededError'?'Espace insuffisant. Libérez de la place ou passez en mode index seul.':'Écriture annulée, vos données sont intactes.')}
 const i=RECS.findIndex(x=>x.id===rec.id);if(i>=0)RECS[i]=rec;else RECS.push(rec);touch()}
async function saveSettings(){const e=await encJ(KEY,'settings',CFG.v,SET);await T(['recs'],'readwrite',t=>t.objectStore('recs').put(e))}
async function removeRec(id){await T(['recs','blobs'],'readwrite',t=>{t.objectStore('recs').delete(id);t.objectStore('blobs').delete('f_'+id)});RECS=RECS.filter(r=>r.id!==id)}
async function openFile(rec){const b=await getOne('blobs','f_'+rec.id);if(!b)throw new Error('Fichier absent.');const d=await decB(KEY,b,CFG.v);window.open(URL.createObjectURL(new Blob([d],{type:rec.file.type})))}
/* Rotation de clé : nouvelle clé maîtresse, tout rechiffré, UNE transaction */
async function rotate(oldPw,newPw,prog){
 const cfg=await getOne('cfg','cfg');const owk=await pwKey(oldPw,cfg.salt,cfg.iter);try{await unwrap(cfg.pw,owk,false)}catch(e){throw new Error('Mot de passe actuel incorrect.')}
 const nv=cfg.v+1,rows=await getAll('recs'),bl=await getAll('blobs'),salt=rnd(16),wk=await pwKey(newPw,salt,ITER);
 const mk=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt','decrypt']);const nr=[],nb=[];let n=0;
 for(const r of rows){const p=await decB(KEY,r,cfg.v);nr.push(await encB(mk,r.id,nv,p));prog&&prog(++n,rows.length+bl.length)}
 for(const b of bl){const p=await decB(KEY,b,cfg.v);nb.push(await encB(mk,b.id,nv,p));prog&&prog(++n,rows.length+bl.length)}
 const ncfg={id:'cfg',v:nv,salt,iter:ITER,pw:await wrap(mk,wk),prf:null,created:cfg.created};
 await T(['cfg','recs','blobs'],'readwrite',t=>{t.objectStore('cfg').put(ncfg);for(const r of nr)t.objectStore('recs').put(r);for(const b of nb)t.objectStore('blobs').put(b)});
 KEY=await unwrap(ncfg.pw,wk,false);CFG=ncfg;await loadAll();plog('rotate',nv)}
/* Export / import validé */
async function exportAll(){const cfg=await getOne('cfg','cfg'),rows=await getAll('recs'),bl=await getAll('blobs');
 const S=o=>({...o,iv:b64(o.iv),ct:b64(o.ct)});const c={...cfg,salt:b64(cfg.salt),pw:{iv:b64(cfg.pw.iv),ct:b64(cfg.pw.ct)},prf:null};
 return new Blob([JSON.stringify({format:'souscle-backup',version:1,exported:Date.now(),cfg:c,recs:rows.map(S),blobs:bl.map(S)})],{type:'application/json'})}
function validate(j){const bad=m=>{throw new Error('Sauvegarde invalide : '+m+'. Rien n\'a été modifié.')};
 if(!j||j.format!=='souscle-backup')bad('format inconnu');if(j.version!==1)bad('version non prise en charge');
 const c=j.cfg;if(!c||!c.salt||!c.pw||typeof c.v!=='number')bad('configuration absente');if(!Array.isArray(j.recs)||!Array.isArray(j.blobs))bad('structure incomplète');
 const ids=new Set();for(const r of j.recs){if(!r.id||!r.iv||!r.ct||r.v!==c.v)bad('enregistrement incohérent');if(ids.has(r.id))bad('identifiant en double');ids.add(r.id)}
 for(const b of j.blobs){if(!b.id||!b.iv||!b.ct||b.v!==c.v)bad('fichier joint incohérent');if(!ids.has(b.id.slice(2)))bad('fichier joint orphelin')}
 if(!ids.has('settings'))bad('réglages absents')}
async function importAll(text){let j;try{j=JSON.parse(text)}catch(e){throw new Error('Fichier tronqué ou illisible. Rien n\'a été modifié.')}
 validate(j);const U=o=>({...o,iv:unb64(o.iv),ct:unb64(o.ct).buffer});
 const cfg={...j.cfg,salt:unb64(j.cfg.salt),pw:{iv:unb64(j.cfg.pw.iv),ct:unb64(j.cfg.pw.ct).buffer},prf:null};const rs=j.recs.map(U),bs=j.blobs.map(U);
 await T(['cfg','recs','blobs'],'readwrite',t=>{for(const s of['cfg','recs','blobs'])t.objectStore(s).clear();t.objectStore('cfg').put(cfg);rs.forEach(r=>t.objectStore('recs').put(r));bs.forEach(b=>t.objectStore('blobs').put(b))});plog('import');lock()}
/* Intégrité (non destructive) */
async function integrity(){const rows=await getAll('recs'),bl=await getAll('blobs'),bi=new Set(bl.map(b=>b.id)),ri=new Set(rows.map(r=>r.id)),out=[];
 for(const r of RECS)if(r.file&&!bi.has('f_'+r.id))out.push('Document sans fichier joint : '+r.id);
 for(const b of bl)if(!ri.has(b.id.slice(2)))out.push('Fichier sans document : '+b.id);
 for(const r of rows)if(r.v!==CFG.v)out.push('Version de clé différente : '+r.id);return out}
async function destroyAll(){KEY=null;RECS=[];CFG=null;db.close();await new Promise(r=>{const q=indexedDB.deleteDatabase(DBN);q.onsuccess=q.onerror=q.onblocked=r});try{localStorage.clear()}catch(e){}plog('destroy');location.reload()}
/* Métier */
const days=d=>d?Math.ceil((new Date(d)-new Date(new Date().toDateString()))/864e5):null;
const eur=n=>(Number(n)||0).toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
function echeances(){return RECS.filter(r=>r.echeance).map(r=>({r,j:days(r.echeance)})).sort((a,b)=>a.j-b.j)}
function budget(){const p=RECS.filter(r=>r.cat==='Paie'&&r.montant),m={};p.forEach(r=>{const k=(r.date||'').slice(0,7);if(k)(m[k]=m[k]||{})[r.pour]=Number(r.montant)});
 const ks=Object.keys(m).sort().slice(-12);const tot=ks.map(k=>Object.values(m[k]).reduce((a,b)=>a+b,0));return{mois:ks.length,moy:tot.length?tot.reduce((a,b)=>a+b,0)/tot.length:0}}
function coutBien(){const o={};RECS.filter(r=>r.bien&&r.montant&&r.cat!=='Paie').forEach(r=>{const y=(r.date||'').slice(0,4)||'?';const k=r.bien;(o[k]=o[k]||{});o[k][y]=(o[k][y]||0)+Number(r.montant)});return o}
function search(q){q=q.toLowerCase().trim();if(!q)return RECS.slice();return RECS.filter(r=>[r.titre,r.cat,r.pour,r.bien,r.contrat,r.notes,r.txt,r.date,r.montant].join(' ').toLowerCase().includes(q))}
/* UI */
function render(){const a=$('#app');
 if(!db){a.innerHTML='<main><div class="card">Chargement…</div></main>';return}
 if(!KEY){return renderLock(a)}
 a.innerHTML=`<header><b>Sous Clé</b><span><button class="sec" style="width:auto" id="lk">🔒 Verrouiller</button></span></header>
 <nav>${[['home','Accueil'],['docs','Papiers'],['add','Ajouter'],['set','Réglages']].map(([k,l])=>`<button data-t="${k}" class="${tab===k?'on':''}">${l}</button>`).join('')}</nav><main id="m"></main>`;
 $('#lk').onclick=lock;a.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{tab=b.dataset.t;view=null;render()});
 ({home:vHome,docs:vDocs,add:()=>vForm(view&&view.rec),set:vSet})[tab]()}
async function renderLock(a){const cfg=await getOne('cfg','cfg').catch(()=>null);const first=!cfg;
 a.innerHTML=`<main><div class="card"><h2>🔐 Sous Clé</h2><p class="muted">${first?'Créez votre mot de passe maître. Il n\'est pas récupérable : sans lui (ou la biométrie), personne ne peut lire vos papiers, vous non plus.':'Coffre verrouillé.'}</p>
 <input id="pw" type="password" placeholder="Mot de passe maître" autocomplete="${first?'new-password':'current-password'}">${first?'<input id="pw2" type="password" placeholder="Confirmer">':''}
 <button id="go">${first?'Créer le coffre':'Déverrouiller'}</button>${!first&&cfg.prf?'<button class="sec" id="bio">Déverrouiller par biométrie</button>':''}
 <p id="err" class="late"></p>${first?'':'<button class="danger" id="nuke">Tout détruire maintenant</button>'}</div>
 ${first?'<div class="card"><b>Restaurer une sauvegarde</b><input type="file" id="imp" accept=".json"></div>':''}</main>`;
 const err=m=>$('#err').textContent=m,run=async f=>{try{await f();render()}catch(e){err(e.message)}};
 $('#go').onclick=()=>run(async()=>{const p=$('#pw').value;if(first){if(p.length<10)throw new Error('10 caractères minimum.');if(p!==$('#pw2').value)throw new Error('Les mots de passe diffèrent.');await setup(p)}else await unlockPw(p)});
 $('#pw').onkeydown=e=>e.key==='Enter'&&$('#go').click();
 if($('#bio'))$('#bio').onclick=()=>run(unlockBio);
 if($('#nuke'))$('#nuke').onclick=destroyAll;
 if($('#imp'))$('#imp').onchange=e=>run(async()=>{await importAll(await e.target.files[0].text());err('Sauvegarde importée. Déverrouillez avec le mot de passe de cette sauvegarde.')}).catch(()=>{})}
function vHome(){const m=$('#m'),E=echeances(),B=budget(),C=coutBien();
 const cls=j=>j<0?'late':j<=30?'soon':'ok',lab=j=>j<0?`dépassée de ${-j} j`:j===0?'aujourd\'hui':`dans ${j} j`;
 m.innerHTML=`<div class="card"><b>Échéances</b>${E.slice(0,8).map(({r,j})=>`<div>${esc(r.titre)} <span class="tag">${esc(r.pour)}</span><br><small class="${cls(j)}">${esc(r.echeance)} · ${lab(j)}</small></div>`).join('')||'<p class="muted">Aucune échéance.</p>'}</div>
 <div class="card"><b>Budget (fiches de paie)</b><p>Revenu mensuel moyen du foyer : <b>${eur(B.moy)}</b><br><small>Sur ${B.mois} mois renseignés (12 derniers max). Les mois manquants ne sont pas comptés.</small></p></div>
 <div class="card"><b>Coût par bien et par an</b>${Object.entries(C).map(([k,v])=>`<p>${esc(k)}<br>${Object.entries(v).sort().map(([y,t])=>`<span class="tag">${esc(y)} : ${eur(t)}</span>`).join('')}</p>`).join('')||'<p class="muted">Renseignez le champ « Bien » et un montant sur vos factures.</p>'}</div>
 <div class="card" id="int"></div>`;
 integrity().then(l=>{$('#int').innerHTML=l.length?`<b>Intégrité</b><p class="soon">${l.length} anomalie(s) : ${l.map(esc).join('<br>')}</p><small>Rien n'est supprimé automatiquement.</small>`:'<b>Intégrité</b><p class="ok">Coffre cohérent.</p>'})}
function vDocs(){const m=$('#m');m.innerHTML=`<input id="q" type="search" placeholder="Rechercher (titre, personne, bien, contrat, texte…)"><div class="row"><select id="fc"><option value="">Toutes catégories</option>${CATS.map(c=>`<option>${c}</option>`).join('')}</select><select id="fp"><option value="">Toutes personnes</option>${SET.persons.map(c=>`<option>${esc(c)}</option>`).join('')}</select></div><div id="l"></div>`;
 const draw=()=>{let r=search($('#q').value);if($('#fc').value)r=r.filter(x=>x.cat===$('#fc').value);if($('#fp').value)r=r.filter(x=>x.pour===$('#fp').value);r.sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  $('#l').innerHTML=r.map(x=>`<div class="card" data-id="${x.id}"><b>${esc(x.titre)}</b><br><span class="tag">${esc(x.cat)}</span><span class="tag">${esc(x.pour)}</span><small>${esc(x.date||'')} ${x.montant?'· '+eur(x.montant):''} ${x.file?'· 📎':''}</small></div>`).join('')||'<p class="muted">Aucun papier.</p>';
  $('#l').querySelectorAll('.card').forEach(c=>c.onclick=()=>{view={rec:RECS.find(r=>r.id===c.dataset.id)};tab='add';render()})};
 ['q','fc','fp'].forEach(i=>$('#'+i).oninput=draw);draw()}
function vForm(rec){const m=$('#m'),n=!rec;rec=rec||{id:uid(),cat:'Autre',pour:SET.persons[0],date:new Date().toISOString().slice(0,10)};
 const f=(k,l,t='text')=>`<label>${l}<input id="f_${k}" type="${t}" value="${esc(rec[k]||'')}"></label>`;
 m.innerHTML=`<div class="card"><h3>${n?'Nouveau papier':'Modifier'}</h3>${f('titre','Titre *')}
 <div class="row"><label>Catégorie *<select id="f_cat">${CATS.map(c=>`<option ${c===rec.cat?'selected':''}>${c}</option>`).join('')}</select></label>
 <label>Pour *<select id="f_pour">${SET.persons.map(c=>`<option ${c===rec.pour?'selected':''}>${esc(c)}</option>`).join('')}</select></label></div>
 <div class="row">${f('date','Date *','date')}${f('echeance','Échéance','date')}</div><div class="row">${f('montant','Montant (€)','number')}${f('bien','Bien (ex. Clio)')}</div>${f('contrat','N° de contrat')}
 <label>Notes / texte<textarea id="f_notes" rows="3">${esc(rec.notes||'')}</textarea></label>
 ${SET.mode==='index'?'<p class="muted">Mode index seul : aucun fichier stocké.</p>':`<label>Fichier joint (PDF/photo)<input type="file" id="fi"></label>${rec.file?`<p>📎 ${esc(rec.file.name)} <button class="sec" id="op" style="width:auto">Ouvrir</button></p>`:''}`}
 <button id="sv">Enregistrer</button>${n?'':'<button class="danger" id="rm">Supprimer</button>'}<p id="err" class="late"></p></div>`;
 if($('#op'))$('#op').onclick=()=>openFile(rec).catch(e=>$('#err').textContent=e.message);
 if($('#rm'))$('#rm').onclick=async()=>{if(confirm('Supprimer ce papier ?')){await removeRec(rec.id);view=null;tab='docs';render()}};
 $('#sv').onclick=async()=>{try{const g=k=>$('#f_'+k).value.trim();const o={...rec,titre:g('titre'),cat:g('cat'),pour:g('pour'),date:g('date'),echeance:g('echeance'),montant:g('montant'),bien:g('bien'),contrat:g('contrat'),notes:g('notes')};
  if(!o.titre||!o.cat||!o.date)throw new Error('Titre, catégorie et date sont obligatoires.');
  let bytes=null;const fi=$('#fi');if(fi&&fi.files[0]){const F=fi.files[0];if(F.size>25e6)throw new Error('Fichier trop volumineux (25 Mo max).');bytes=await F.arrayBuffer();o.file={name:F.name,type:F.type||'application/octet-stream',size:F.size}}
  await save(o,bytes);view=null;tab='docs';render()}catch(e){$('#err').textContent=e.message}}}
function vSet(){const m=$('#m');m.innerHTML=`<div class="card"><b>Foyer</b><input id="ps" value="${esc(SET.persons.join(', '))}"><small>Personnes séparées par des virgules.</small>
 <label>Mode fichiers<select id="md"><option value="hybride">Hybride (au cas par cas)</option><option value="complet">Coffre complet</option><option value="index">Index seul</option></select></label>
 <label>Verrouillage auto (min)<input id="id" type="number" min="1" value="${SET.idle}"></label><button id="ss">Enregistrer</button></div>
 <div class="card"><b>Sauvegarde</b><button id="ex">Exporter (chiffrée)</button><label>Importer<input type="file" id="im" accept=".json"></label><small>L'import valide le fichier en entier avant d'écrire quoi que ce soit.</small></div>
 <div class="card"><b>Sécurité</b><input id="p0" type="password" placeholder="Mot de passe actuel"><input id="p1" type="password" placeholder="Nouveau mot de passe (changer)"><button id="rt">Changer le mot de passe (rechiffre tout)</button><button class="sec" id="bi">Activer la biométrie</button><div id="pg"></div><p id="err" class="late"></p><button class="danger" id="nk">Tout détruire maintenant</button></div>
 <div class="card"><small>Sous Clé ${APP_VERSION} · <span id="vd">Version</span></small><div id="dev"></div></div>`;
 $('#md').value=SET.mode;const E=x=>$('#err').textContent=x;
 $('#ss').onclick=async()=>{SET.persons=$('#ps').value.split(',').map(s=>s.trim()).filter(Boolean);SET.mode=$('#md').value;SET.idle=Math.max(1,+$('#id').value||5);await saveSettings();E('Enregistré.')};
 $('#ex').onclick=async()=>{const b=await exportAll(),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='souscle-'+new Date().toISOString().slice(0,10)+'.json';a.click()};
 $('#im').onchange=async e=>{try{if(!confirm('Remplacer tout le coffre par cette sauvegarde ?'))return;await importAll(await e.target.files[0].text())}catch(x){E(x.message)}};
 $('#rt').onclick=async()=>{try{const n=$('#p1').value;if(n.length<10)throw new Error('Nouveau mot de passe : 10 caractères minimum.');window.onbeforeunload=()=>'Opération critique en cours';
  await rotate($('#p0').value,n,(a,b)=>$('#pg').innerHTML=`<progress value="${a}" max="${b}"></progress>`);E('Mot de passe changé. Réactivez la biométrie si besoin.')}catch(x){E(x.message)}finally{window.onbeforeunload=null}};
 $('#bi').onclick=async()=>{try{await enrollBio($('#p0').value);E('Biométrie activée. Le mot de passe reste votre filet de sécurité.')}catch(x){E(x.message)}};
 $('#nk').onclick=destroyAll;
 let tp=0;$('#vd').onclick=()=>{if(++tp>=2){devMode=!devMode;tp=0}$('#dev').innerHTML=devMode?`<pre style="white-space:pre-wrap;font-size:11px">${esc(LOG.slice(-30).map(l=>l.t+' '+l.ev+' '+l.info).join('\n'))}</pre>`:''}}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&KEY)window._h=setTimeout(lock,60000);else clearTimeout(window._h)});
['click','keydown','touchstart'].forEach(e=>document.addEventListener(e,()=>KEY&&touch(),{passive:true}));
(async()=>{try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();db=await openDB();if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{})}catch(e){plog('boot-fail',e.message)}render()})();
