"use strict";
/* ===== Sous Clé 1.3 : premiers pas guidés, aide, objectifs, dettes, filet de sécurité d'affichage ===== */
const APPV3='1.3.0';
let WZ=null,WZ_SHOWN=false;
window.addEventListener('unhandledrejection',e=>{try{toast('Erreur : '+((e.reason&&e.reason.message)||'inconnue'))}catch(x){}});
/* objectifs d'épargne et dettes */
KINDS.goal={ico:'🎯',nom:'Objectifs d\'épargne',def:()=>({verse:'0'}),
 f:[['nom','Objectif * (ex. Vacances)','text'],['cible','Montant visé € *','number'],['verse','Déjà mis de côté €','number'],['date','Date souhaitée','date'],['notes','Notes','text']],
 row:e=>{const c=num(e.cible),v=num(e.verse),p=c>0?Math.min(100,v/c*100):0;let need='';if(e.date&&c>v){const mo=Math.max(1,Math.ceil((new Date(e.date)-new Date())/2629800000));need=` · ${eur((c-v)/mo)}/mois pour y arriver`}
  return`<div class="card" data-id="${esc(e.id)}"><b>🎯 ${esc(e.nom)}</b><div class="bar"><div class="fill" style="width:${p}%"></div></div><small>${eur(v)} / ${eur(c)} (${Math.round(p)} %)${esc(need)}</small></div>`},
 sum:L=>`<div class="card"><b>${eur(L.reduce((a,e)=>a+num(e.verse),0))}</b> mis de côté sur <b>${eur(L.reduce((a,e)=>a+num(e.cible),0))}</b> visés</div>`,sort:(a,b)=>(a.nom||'').localeCompare(b.nom||'')};
KINDS.dette={ico:'🤝',nom:'Dettes et prêts',def:()=>({sens:'Je dois',date:''}),
 f:[['qui','Avec qui * (ex. Paul)','text'],['sens','Sens','select',['Je dois','On me doit']],['montant','Montant € *','number'],['date','Échéance','date'],['notes','Notes','text']],
 row:e=>`<div class="card" data-id="${esc(e.id)}"><b>${e.sens==='Je dois'?'➡️':'⬅️'} ${esc(e.qui)}</b> <span class="tag">${esc(e.sens)}</span><br><small class="${e.sens==='Je dois'?'late':'ok'}">${eur(e.montant)}</small>${e.date?' <small>· échéance '+esc(e.date)+'</small>':''}</div>`,
 sum:L=>{const d=L.filter(e=>e.sens==='Je dois').reduce((a,e)=>a+num(e.montant),0),c=L.filter(e=>e.sens!=='Je dois').reduce((a,e)=>a+num(e.montant),0);return`<div class="card">Je dois <b class="late">${eur(d)}</b> · On me doit <b class="ok">${eur(c)}</b></div>`},sort:(a,b)=>(a.qui||'').localeCompare(b.qui||'')};
PLUS.push(['ent:goal','🎯','Objectifs'],['ent:dette','🤝','Dettes & prêts'],['help','❓','Aide']);
const _ag4=agenda;
agenda=()=>{const A=_ag4();for(const e of ENT){if(e.kind==='goal'&&e.date&&num(e.cible)>num(e.verse))A.push({date:e.date,title:`Objectif « ${e.nom} » : ${eur(e.verse||0)} / ${eur(e.cible)}`,src:'Objectif',ico:'🎯'});
 if(e.kind==='dette'&&e.date&&num(e.montant)>0)A.push({date:e.date,title:(e.sens==='Je dois'?'À rembourser à ':'À récupérer auprès de ')+e.qui+' · '+eur(e.montant),src:'Dette',ico:'🤝'})}return A.sort((a,b)=>a.date.localeCompare(b.date))};
/* assistant de premier lancement */
function wizard(){closeSheet();WZ={step:0,persons:SET.persons.join(', '),budget:SET.budget||'',mode:SET.mode||'hybride',demo:false};
 const o=document.createElement('div');o.id='sh';o.className='sheet';document.body.appendChild(o);
 const S=[()=>`<h3>👋 Bienvenue dans Sous Clé</h3><p class="muted">Trois questions, et votre coffre est prêt. Tout reste sur ce téléphone, chiffré.</p><label>Qui compose votre foyer ? (prénoms séparés par des virgules)<input id="w1" value="${esc(WZ.persons)}" maxlength="120"></label>`,
  ()=>`<h3>💶 Votre budget</h3><label>Combien pouvez-vous dépenser par mois, au total ? (€)<input id="w2" type="number" inputmode="decimal" value="${esc(WZ.budget)}" placeholder="ex. 2000"></label><small>Modifiable à tout moment. Sert à calculer « ce que je peux dépenser aujourd'hui ».</small>`,
  ()=>`<h3>📎 Vos fichiers</h3><label>Que faire des photos et PDF de vos papiers ?<select id="w3"><option value="hybride" ${WZ.mode==='hybride'?'selected':''}>Au cas par cas (recommandé)</option><option value="complet" ${WZ.mode==='complet'?'selected':''}>Tout garder, chiffré, dans l'app</option><option value="index" ${WZ.mode==='index'?'selected':''}>Garder seulement le texte et les infos</option></select></label><small>Modifiable dans Plus → Réglages.</small>`,
  ()=>`<h3>🧪 Découvrir ?</h3><p class="muted">Voulez-vous quelques exemples (fiches de paie, assurance auto, garantie…) pour voir comment tout s'organise ? Un bouton les supprime en un clic dans Réglages.</p><label><input type="checkbox" id="w4" ${WZ.demo?'checked':''}> Oui, charger des exemples</label><small>Pour lire automatiquement vos scans : Plus → Réglages → Moteurs locaux.</small>`];
 const read=()=>{const g=id=>$('#'+id);if(WZ.step===0&&g('w1'))WZ.persons=g('w1').value;if(WZ.step===1&&g('w2'))WZ.budget=g('w2').value;if(WZ.step===2&&g('w3'))WZ.mode=g('w3').value;if(WZ.step===3&&g('w4'))WZ.demo=!!g('w4').checked};
 const finish=async()=>{const list=WZ.persons.split(',').map(s=>s.trim().slice(0,30)).filter(Boolean).slice(0,8);SET.persons=list.length?list:SET.persons;if(+WZ.budget>0)SET.budget=+WZ.budget;SET.mode=WZ.mode;SET.onboarded=true;
  try{await saveSettings();if(WZ.demo)await demo();closeSheet();toast('C\'est prêt ✓');render()}catch(e){$('#werr').textContent=e.message}};
 const next=()=>{read();if(WZ.step===0&&!WZ.persons.split(',').some(s=>s.trim())){$('#werr').textContent='Indiquez au moins un prénom.';return}if(WZ.step<3){WZ.step++;draw()}else finish()};
 const skip=async()=>{SET.onboarded=true;try{await saveSettings()}catch(e){}closeSheet()};
 const draw=()=>{o.innerHTML=`<div class="back"></div><div class="panel"><small class="muted">Étape ${WZ.step+1} / 4</small>${S[WZ.step]()}<div class="row">${WZ.step?'<button class="sec" id="wb">Retour</button>':'<button class="sec" id="wp">Passer</button>'}<button id="wn">${WZ.step===3?'Terminer':'Suivant'}</button></div><p id="werr" class="late"></p></div>`;
  $('#wn').onclick=next;const b=$('#wb');if(WZ.step&&b)b.onclick=()=>{read();WZ.step--;draw()};const p=$('#wp');if(!WZ.step&&p)p.onclick=skip};
 draw()}
/* premiers pas sur l'accueil et les écrans vides */
function firstSteps(){return`<div class="card"><b>🚀 Premiers pas</b><p class="muted"><small>Choisissez par où commencer. Tout se fait en quelques secondes.</small></p><div class="grid">
 <button class="tile" data-fs="spend"><i>➕</i>Noter une dépense</button><button class="tile" data-fs="doc"><i>📄</i>Ajouter un papier</button><button class="tile" data-fs="scan"><i>📷</i>Scanner</button>
 <button class="tile" data-fs="csv"><i>📥</i>Importer un relevé</button><button class="tile" data-fs="demo"><i>🧪</i>Exemples</button><button class="tile" data-fs="help"><i>❓</i>Aide</button></div></div>`}
function bindFirst(root){(root||$('#m')).querySelectorAll('[data-fs]').forEach(b=>b.onclick=async()=>{const k=b.dataset.fs;
 if(k==='spend')return openSheet();if(k==='doc'){tab='add';view=null}else if(k==='scan')tab='scan';else if(k==='csv')tab='budget';else if(k==='help')tab='help';
 else if(k==='demo'){await busy('Chargement des exemples…',()=>demo());toast('Exemples ajoutés ✓')}render()})}
const _vHome5=vHome;
vHome=()=>{_vHome5();if(!RECS.length&&!txs().length){$('#m').insertAdjacentHTML('afterbegin',firstSteps());bindFirst()}};
const _vDocs5=vDocs;
vDocs=()=>{_vDocs5();if(!RECS.length){$('#m').insertAdjacentHTML('afterbegin',firstSteps());bindFirst()}};
/* aide intégrée */
const HELP=`<h2 style="margin:4px 0">❓ Aide</h2>
<div class="card"><b>Utiliser Sous Clé en 30 secondes</b><p>➕ Le bouton central note une dépense en 3 touches, ajoute un papier ou lance le scanner.<br>🗂️ <b>Papiers</b> : recherche par mot, personne, date ou montant.<br>📊 <b>Budget</b> : enveloppes, graphiques, import du relevé bancaire (CSV).<br>☰ <b>Plus</b> : véhicules, inventaire, abonnements, objectifs, dettes, agenda, dossiers et réglages.</p></div>
<details class="card"><summary><b>J'ai oublié mon mot de passe</b></summary><p>Il n'existe aucun moyen de le récupérer : personne ne peut lire vos données sans lui, pas même nous. Si vous avez une sauvegarde et son mot de passe, restaurez-la sur l'écran de création du coffre. D'où l'importance d'exporter régulièrement (Réglages).</p></details>
<details class="card"><summary><b>Changer de téléphone</b></summary><p>Sur l'ancien : Plus → Réglages → Exporter. Envoyez le fichier à vous-même. Sur le nouveau : ouvrez l'app, et sur l'écran de création, « Restaurer une sauvegarde ». Utilisez le mot de passe de la sauvegarde.</p></details>
<details class="card"><summary><b>Installer sur l'écran d'accueil</b></summary><p>Chrome (Android) : menu ⋮ → « Installer l'application ». Safari (iPhone) : Partager → « Sur l'écran d'accueil ».</p></details>
<details class="card"><summary><b>Lire automatiquement mes scans</b></summary><p>Plus → Réglages → Moteurs locaux → Installer (téléchargement unique, environ 16 Mo). Ensuite, l'OCR fonctionne sans connexion.</p></details>
<details class="card"><summary><b>Que garde l'application ?</b></summary><p>Tout reste dans ce navigateur, chiffré (AES-256). Rien n'est envoyé sur Internet. Si vous effacez les données du navigateur, le coffre disparaît : gardez une sauvegarde.</p></details>
<details class="card"><summary><b>Je vois un écran vide ou une erreur</b></summary><p>Fermez complètement l'app et rouvrez-la (elle se met à jour). Sinon, Plus → Réglages → touchez 2 fois « Version » pour voir le journal technique.</p></details>
<p class="muted"><small>Sous Clé ${APPV3}</small></p>`;
/* filet de sécurité d'affichage + assistant au premier lancement */
const _r4=render;
render=()=>{try{const help=tab==='help';if(help)tab='rules';_r4();if(help){tab='help';const m=$('#m');if(m){m.innerHTML=HELP+'<button class="sec" id="rf3">🔄 Actualiser l\'application</button>';m.insertAdjacentHTML('afterbegin','<button class="ghost" id="bk">← Plus</button>');const r3=$('#rf3');if(r3)r3.onclick=refreshApp;$('#bk').onclick=()=>{tab='plus';render()}}}}
 catch(e){plog('render-fail',e.message);const html=`<div class="card"><h3>Cet écran n'a pas pu s'afficher</h3><p class="muted">${esc(e.message)}</p><button id="rt">Retour à l'accueil</button><button class="sec" id="rf4">🔄 Actualiser l'application</button></div>`,m=$('#m');
  if(m)m.innerHTML=html;else{const a=$('#app');if(a)a.innerHTML='<main>'+html+'</main>'}const b=$('#rt');if(b)b.onclick=()=>{tab='home';view=null;EV.edit=null;render()};const r4=$('#rf4');if(r4)r4.onclick=refreshApp}
 if(KEY&&SET&&!SET.onboarded&&!WZ_SHOWN){WZ_SHOWN=true;wizard()}};
const _lock6=lock;lock=()=>{WZ_SHOWN=false;_lock6()};

/* mises à jour fiables (GitHub Pages) + numéro de version visible */
async function refreshApp(){if(!confirm("Actualiser l'application ?\n\nLe cache est vidé et la dernière version est rechargée. Vos données (coffre, papiers, budget) ne sont PAS touchées."))return;
 try{const ks=await caches.keys();await Promise.all(ks.filter(k=>k.startsWith('souscle-v')).map(k=>caches.delete(k)))}catch(e){}
 try{const rs=await navigator.serviceWorker.getRegistrations();await Promise.all(rs.map(r=>r.unregister()))}catch(e){}
 location.replace(location.pathname+'?r='+Date.now())}
const _rl=renderLock;
renderLock=async a=>{await _rl(a);a.insertAdjacentHTML('beforeend','<p class="muted" style="text-align:center"><small>Sous Clé '+APPV3+'</small><br><button class="ghost" id="rfx">🔄 Actualiser l\'application</button></p>');const b=$('#rfx');if(b)b.onclick=refreshApp};
const _vSet6=vSet;
vSet=()=>{_vSet6();$('#m').insertAdjacentHTML('beforeend','<div class="card"><b>Mise à jour</b><p class="muted"><small>Version '+APPV3+'. Si un écran est vide ou si une nouveauté n\'apparaît pas, actualisez : le cache est vidé et la dernière version est rechargée. Vos données restent intactes.</small></p><button id="rf2">🔄 Actualiser l\'application</button></div>');const b=$('#rf2');if(b)b.onclick=refreshApp};
if('serviceWorker'in navigator){let rl=false;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!rl&&!KEY){rl=true;location.reload()}});navigator.serviceWorker.getRegistration().then(r=>r&&r.update()).catch(()=>{})}
