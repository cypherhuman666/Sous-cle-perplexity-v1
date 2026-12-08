"use strict";
/* ===== Sous Clé 1.1 : modules inspirés des meilleures applis open source ===== */
const APPV='1.1.0',ENT=[],BCATS=['Courses','Logement','Transport','Santé','Loisirs','Abonnements','Impôts','Enfants','Épargne','Revenus','Autre'];
const emptyH=(i,t)=>`<div class="empty"><b>${i}</b>${t}</div>`,num=x=>Number(x)||0;
let EV={kind:null,edit:null},BV={m:new Date().toISOString().slice(0,7)};
async function saveEnt(e){e.maj=Date.now();const o=await encJ(KEY,e.id,CFG.v,e);
 try{await T(['recs'],'readwrite',t=>t.objectStore('recs').put(o))}catch(err){plog('ent-fail',err.name);throw new Error(err.name==='QuotaExceededError'?'Espace insuffisant.':'Écriture annulée, données intactes.')}
 const i=ENT.findIndex(x=>x.id===e.id);if(i>=0)ENT[i]=e;else ENT.push(e);touch()}
async function saveEntBulk(list){const os=[];for(const e of list){e.maj=Date.now();os.push(await encJ(KEY,e.id,CFG.v,e))}
 try{await T(['recs'],'readwrite',t=>{const s=t.objectStore('recs');os.forEach(o=>s.put(o))})}catch(err){plog('ent-fail',err.name);throw new Error('Import annulé, aucune donnée modifiée.')}ENT.push(...list);touch()}
async function delEnt(id){await T(['recs'],'readwrite',t=>t.objectStore('recs').delete(id));const i=ENT.findIndex(x=>x.id===id);if(i>=0)ENT.splice(i,1)}
const _la3=loadAll;
loadAll=async()=>{await _la3();ENT.length=0;const keep=[];for(const r of RECS){if(r.kind){ENT.push(r);idxDel(r.id)}else keep.push(r)}RECS=keep;notifyDue()};
const _lock3=lock;lock=()=>{ENT.length=0;_lock3()};
/* règles automatiques (Paperless : « matching rules ») */
const _ex=SC.extract;
SC.extract=(t,p)=>{const x=_ex(t,p),n=SC.norm(t);for(const r of(SET.rules||[])){const w=SC.norm(r.mot);if(!w)continue;const i=n.indexOf(w);if(i<0)continue;
 if(r.cat&&CATS.includes(r.cat))x.cat={val:r.cat,conf:.95};if(r.pour&&(p||[]).includes(r.pour))x.pour={val:r.pour,src:{from:i,to:i+w.length},conf:.95}}return x};
const bcatOf=(lbl,amt)=>{const n=SC.norm(lbl);for(const r of(SET.brules||[]))if(r.mot&&n.includes(SC.norm(r.mot)))return r.cat;return amt>0?'Revenus':'Autre'};
/* définitions des modules */
const fld=(f,v)=>{const[k,l,t,o]=f,id='e_'+k;
 if(t==='select')return`<label>${l}<select id="${id}">${o.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('')}</select></label>`;
 if(t==='check')return`<label><input type="checkbox" id="${id}" ${v?'checked':''}> ${l}</label>`;
 return`<label>${l}<input id="${id}" type="${t==='secret'?'password':t}" value="${esc(v||'')}" autocomplete="off" ${t==='number'?'step="any" inputmode="decimal"':''}></label>`};
const PER={Mensuel:1,Trimestriel:3,Annuel:12};
const KINDS={
 veh:{ico:'🚗',nom:'Journal véhicule',def:()=>({date:today(),type:'Plein'}),
  f:[['bien','Véhicule * (ex. Clio)','text'],['type','Type','select',['Plein','Entretien','Réparation','Contrôle technique','Assurance','Taxe / vignette','Autre']],['date','Date *','date'],['km','Kilométrage','number'],['litres','Litres (plein)','number'],['montant','Montant € *','number'],['rappelKm','Prochain rappel à (km)','number'],['rappelDate','Prochain rappel le','date'],['notes','Notes','text']],
  row:e=>`<div class="card" data-id="${esc(e.id)}"><b>${esc(e.type)} · ${esc(e.bien)}</b><br><small>${esc(e.date||'')}${e.km?' · '+esc(e.km)+' km':''} · ${eur(e.montant)}${e.litres?' · '+esc(e.litres)+' L':''}</small></div>`,
  sum:L=>{const by={};L.forEach(e=>(by[e.bien]=by[e.bien]||[]).push(e));return Object.entries(by).map(([b,l])=>{const s=SC.vehStats(l);return`<div class="card"><b>🚗 ${esc(b)}</b><p>Coût total : <b>${eur(s.cost)}</b>${s.costKm!=null?' · '+s.costKm.toFixed(3)+' €/km':''}<br><small>${s.lastKm!=null?'Dernier relevé : '+s.lastKm+' km':''}${s.conso!=null?' · '+s.conso.toFixed(1)+' L/100 km':''} · ${s.n} entrée(s)</small></p></div>`}).join('')}},
 inv:{ico:'📦',nom:'Inventaire du foyer',def:()=>({}),
  f:[['nom','Objet *','text'],['lieu','Lieu (ex. cuisine, garage)','text'],['marque','Marque','text'],['modele','Modèle','text'],['serie','N° de série','text'],['achat','Date d\'achat','date'],['prix','Prix d\'achat €','number'],['garantie','Fin de garantie','date'],['notes','Notes','text']],
  row:e=>`<div class="card" data-id="${esc(e.id)}"><b>${esc(e.nom)}</b> ${e.lieu?'<span class="tag">'+esc(e.lieu)+'</span>':''}<br><small>${esc([e.marque,e.modele].filter(Boolean).join(' '))}${e.garantie?' · garantie jusqu\'au '+esc(e.garantie):''}${e.prix?' · '+eur(e.prix):''}</small></div>`,
  sum:L=>`<div class="card"><b>${L.length}</b> objet(s) · valeur d'achat <b>${eur(L.reduce((a,e)=>a+num(e.prix),0))}</b><br><small>Utile en cas de sinistre : tout est daté, chiffré et retrouvable.</small></div>`,sort:(a,b)=>(a.nom||'').localeCompare(b.nom||'')},
 abo:{ico:'🔁',nom:'Abonnements',def:()=>({periode:'Mensuel',prochain:today()}),
  f:[['nom','Service *','text'],['montant','Montant € *','number'],['periode','Périodicité','select',['Mensuel','Trimestriel','Annuel']],['prochain','Date d\'un renouvellement *','date'],['preavis','Préavis de résiliation (jours)','number'],['engagement','Fin d\'engagement','date'],['notes','Notes','text']],
  row:e=>{const nx=SC.nextRenew(e.prochain,PER[e.periode]||1);return`<div class="card" data-id="${esc(e.id)}"><b>${esc(e.nom)}</b> <span class="tag">${esc(e.periode)}</span><br><small>${eur(e.montant)} · prochain : ${esc(nx)}${num(e.preavis)?' · préavis '+esc(e.preavis)+' j':''}</small></div>`},
  sum:L=>{const m=L.reduce((a,e)=>a+num(e.montant)/(PER[e.periode]||1),0);return`<div class="card"><b>${eur(m)}</b> / mois · <b>${eur(m*12)}</b> / an<br><small>${L.length} abonnement(s). Les préavis apparaissent dans l'agenda.</small></div>`},sort:(a,b)=>SC.nextRenew(a.prochain,PER[a.periode]||1).localeCompare(SC.nextRenew(b.prochain,PER[b.periode]||1))},
 sec:{ico:'🔑',nom:'Coffre d\'infos',def:()=>({type:'Autre'}),
  f:[['nom','Nom *','text'],['type','Type','select',['IBAN','N° sécurité sociale','Wifi','Code d\'accès','Carte bancaire','Autre']],['valeur','Valeur *','secret'],['notes','Notes','text'],['urgence','Afficher sur la fiche d\'urgence','check']],
  row:e=>`<div class="card" data-id="${esc(e.id)}"><b>${esc(e.nom)}</b> <span class="tag">${esc(e.type)}</span>${e.urgence?'<span class="tag">urgence</span>':''}<br><span class="muted" data-v="${esc(e.id)}">••••••••</span><div class="row"><button class="sec" data-show="${esc(e.id)}">Afficher 10 s</button><button data-copy="${esc(e.id)}">Copier</button></div></div>`,
  sum:()=>`<button class="sec" id="urg">🖨️ Fiche d'urgence</button>`,sort:(a,b)=>(a.nom||'').localeCompare(b.nom||'')},
 tx:{ico:'💶',nom:'Opération',back:'budget',def:()=>({date:today(),cat:'Autre'}),
  f:[['date','Date *','date'],['lib','Libellé *','text'],['montant','Montant € * (négatif = dépense)','number'],['cat','Catégorie','select',BCATS],['notes','Notes','text']],
  pre:o=>{if(o.cat==='Autre')o.cat=bcatOf(o.lib,num(o.montant))}}};
/* liste / formulaire génériques */
function vEnt(kind){const K=KINDS[kind],m=$('#m');if(EV.edit!==null)return entForm(kind,EV.edit);
 const L=ENT.filter(e=>e.kind===kind).sort(K.sort||((a,b)=>(b.date||'').localeCompare(a.date||'')));
 m.innerHTML=`<h2 style="margin:4px 0">${K.ico} ${K.nom}</h2>${K.sum?K.sum(L):''}<button id="add">＋ Ajouter</button><div class="list">${L.map(K.row).join('')||emptyH(K.ico,'Rien pour l\'instant.')}</div>`;
 $('#add').onclick=()=>{EV.edit='new';render()};m.querySelectorAll('.card[data-id]').forEach(c=>c.onclick=()=>{EV.edit=c.dataset.id;render()});
 if(kind==='sec'){const find=id=>ENT.find(e=>e.id===id);
  m.querySelectorAll('[data-show]').forEach(b=>b.onclick=ev=>{ev.stopPropagation();const s=m.querySelector(`[data-v="${b.dataset.show}"]`),e=find(b.dataset.show);s.textContent=e.valeur;setTimeout(()=>{s.textContent='••••••••'},10000)});
  m.querySelectorAll('[data-copy]').forEach(b=>b.onclick=async ev=>{ev.stopPropagation();try{await navigator.clipboard.writeText(find(b.dataset.copy).valeur);toast('Copié — effacé du presse-papiers dans 30 s');setTimeout(()=>navigator.clipboard.writeText('').catch(()=>{}),30000)}catch(e){toast('Copie impossible')}});
  const u=$('#urg');if(u)u.onclick=()=>{if(!confirm('La fiche imprimée contiendra les valeurs EN CLAIR. Continuer ?'))return;
   printHTML(`<h1>Fiche d'urgence</h1><p>Foyer : ${SET.persons.map(esc).join(', ')} — ${today()}</p>${ENT.filter(e=>e.kind==='sec'&&e.urgence).map(e=>`<h3>${esc(e.nom)} (${esc(e.type)})</h3><p>${esc(e.valeur)}</p>${e.notes?'<p>'+esc(e.notes)+'</p>':''}`).join('')||'<p>Aucune info marquée « urgence ».</p>'}`)}}}
function entForm(kind,id){const K=KINDS[kind],m=$('#m'),isNew=id==='new';let e=isNew?{id:uid(),kind,...(K.def?K.def():{})}:ENT.find(x=>x.id===id);
 const back=()=>{EV.edit=null;tab=K.back||'ent';render()};if(!e)return back();
 m.innerHTML=`<div class="card"><h3>${K.ico} ${isNew?'Nouveau':'Modifier'}</h3>${K.f.map(f=>fld(f,e[f[0]])).join('')}<button id="sv">Enregistrer</button><button class="sec" id="cn">Annuler</button>${isNew?'':'<button class="danger" id="dl">Supprimer</button>'}<p id="err" class="late"></p></div>`;
 $('#cn').onclick=back;if($('#dl'))$('#dl').onclick=async()=>{if(confirm('Supprimer ?')){await delEnt(e.id);toast('Supprimé');back()}};
 $('#sv').onclick=async()=>{try{const o={...e};for(const f of K.f){const el=$('#e_'+f[0]);const v=f[2]==='check'?el.checked:el.value.trim();
   if(/\*/.test(f[1])&&!v)throw new Error('Champ obligatoire : '+f[1].replace(/ \*.*/,''));if(f[2]==='number'&&v!==''&&!isFinite(+v))throw new Error('Nombre invalide : '+f[1].replace(/ \*.*/,''));o[f[0]]=v}
   if(K.pre)K.pre(o);await saveEnt(o);toast('Enregistré ✓');back()}catch(x){$('#err').textContent=x.message}}}
/* agenda unifié */
function vehLatest(e){return!ENT.some(o=>o.kind==='veh'&&o.id!==e.id&&o.bien===e.bien&&o.type===e.type&&((o.date||'')>(e.date||'')||((o.date||'')===(e.date||'')&&num(o.km)>num(e.km))))}
function agenda(){const A=[],t=today();
 RECS.forEach(r=>{if(r.echeance)A.push({date:r.echeance,title:r.titre,src:'Papier',ico:'📄'})});
 prelevs().forEach(x=>A.push({date:x.d,title:x.r.titre+' · '+eur(x.r.montant),src:'Prélèvement',ico:'💳'}));
 for(const e of ENT){
  if(e.kind==='abo'){const nx=SC.nextRenew(e.prochain,PER[e.periode]||1);if(nx){A.push({date:nx,title:e.nom+' · '+eur(e.montant),src:'Renouvellement',ico:'🔁'});if(num(e.preavis)>0)A.push({date:SC.addDays(nx,-num(e.preavis)),title:'Résilier '+e.nom+' avant renouvellement',src:'Préavis',ico:'✂️'})}if(e.engagement)A.push({date:e.engagement,title:'Fin d\'engagement '+e.nom,src:'Engagement',ico:'📅'})}
  if(e.kind==='inv'&&e.garantie)A.push({date:e.garantie,title:'Fin de garantie '+e.nom,src:'Garantie',ico:'🛡️'});
  if(e.kind==='veh'&&e.rappelDate&&vehLatest(e))A.push({date:e.rappelDate,title:'Rappel '+e.bien+' ('+e.type+')',src:'Véhicule',ico:'🚗'})}
 const by={};ENT.filter(e=>e.kind==='veh').forEach(e=>(by[e.bien]=by[e.bien]||[]).push(e));
 for(const[b,L]of Object.entries(by)){const st=SC.vehStats(L);for(const e of L)if(num(e.rappelKm)>0&&st.lastKm!=null&&st.lastKm>=num(e.rappelKm)-1000&&vehLatest(e))A.push({date:t,title:`${b} : ${e.type} prévu à ${e.rappelKm} km (actuel ${st.lastKm})`,src:'Véhicule',ico:'🚗'})}
 return A.filter(a=>a.date).sort((a,b)=>a.date.localeCompare(b.date))}
const hashS=s=>{let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return(h>>>0).toString(36)};
function dlFile(name,type,text){const a=document.createElement('a'),u=URL.createObjectURL(new Blob([text],{type}));a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000)}
const PLAIN='Ce fichier ne sera PAS chiffré : il quittera le coffre. Continuer ?';
function vCal(){const m=$('#m'),A=agenda().map(a=>({...a,j:days(a.date)})).filter(a=>a.j>=-30&&a.j<=120);
 m.innerHTML=`<h2 style="margin:4px 0">📆 Agenda</h2><div class="card">${A.map(a=>`<div>${a.ico} ${esc(a.title)}<br><small class="${a.j<0?'late':a.j<=14?'soon':'muted'}">${esc(a.src)} · ${esc(a.date)} · ${a.j<0?'dépassé':a.j===0?'aujourd\'hui':'dans '+a.j+' j'}</small></div>`).join('')||'<p class="muted">Rien dans les 4 prochains mois.</p>'}</div>
 <div class="card"><b>Exports</b><label>Rappel calendrier (jours avant)<select id="al"><option>1</option><option selected>3</option><option>7</option><option>14</option></select></label><button id="ics">📅 Agenda (.ics) pour mon calendrier</button><button class="sec" id="cp">Papiers (.csv)</button><button class="sec" id="ct">Opérations budget (.csv)</button><small>Les exports sont en clair : à ranger avec soin.</small></div>
 <div class="card"><b>Notifications</b><label><input type="checkbox" id="nt"> Prévenir à l'ouverture si une échéance tombe dans 7 jours</label><label><input type="checkbox" id="nd"> Afficher le détail dans la notification (visible écran verrouillé)</label></div>`;
 $('#ics').onclick=()=>{if(!confirm(PLAIN))return;const al=+$('#al').value,ev=agenda().filter(a=>a.date>=today()&&days(a.date)<=365).map(a=>({uid:hashS(a.date+a.title),date:a.date,title:a.title,desc:a.src,alarm:al}));dlFile('souscle-agenda.ics','text/calendar',SC.ics(ev))};
 $('#cp').onclick=()=>{if(confirm(PLAIN))dlFile('souscle-papiers.csv','text/csv',SC.toCSV(['titre','categorie','personne','date','echeance','montant','bien','contrat','notes'],RECS.map(r=>[r.titre,r.cat,r.pour,r.date,r.echeance,r.montant,r.bien,r.contrat,r.notes])))};
 $('#ct').onclick=()=>{if(confirm(PLAIN))dlFile('souscle-budget.csv','text/csv',SC.toCSV(['date','libelle','montant','categorie'],ENT.filter(e=>e.kind==='tx').sort((a,b)=>a.date.localeCompare(b.date)).map(e=>[e.date,e.lib,e.montant,e.cat])))};
 const nt=$('#nt'),nd=$('#nd');nt.checked=!!SET.notif&&('Notification'in window)&&Notification.permission==='granted';nd.checked=!!SET.notifDetail;
 nt.onchange=async()=>{if(nt.checked){if(!('Notification'in window)){nt.checked=false;return toast('Non supporté ici')}const p=await Notification.requestPermission();if(p!=='granted'){nt.checked=false;return toast('Permission refusée')}}SET.notif=nt.checked;await saveSettings();toast('Enregistré ✓')};
 nd.onchange=async()=>{SET.notifDetail=nd.checked;await saveSettings()}}
async function notifyDue(){try{if(!SET.notif||!('Notification'in window)||Notification.permission!=='granted'||SET.lastNotif===today())return;
 const A=agenda().map(a=>({...a,j:days(a.date)})).filter(a=>a.j>=0&&a.j<=7).slice(0,5);if(!A.length)return;SET.lastNotif=today();saveSettings();
 const reg=await navigator.serviceWorker.ready;reg.showNotification(A.length+' échéance(s) cette semaine',{body:SET.notifDetail?A.map(a=>a.title).join('\n'):'Ouvrez Sous Clé pour le détail.',tag:'souscle-due',icon:'icon.svg'})}catch(e){}}
/* budget : enveloppes + import CSV (Actual Budget / Firefly III) */
function vBudget(){const m=$('#m'),TX=ENT.filter(e=>e.kind==='tx'),L=TX.filter(e=>(e.date||'').startsWith(BV.m)).sort((a,b)=>b.date.localeCompare(a.date));
 const inc=L.filter(e=>num(e.montant)>0).reduce((a,e)=>a+num(e.montant),0),exp=L.filter(e=>num(e.montant)<0).reduce((a,e)=>a-num(e.montant),0),by={};
 L.filter(e=>num(e.montant)<0).forEach(e=>{by[e.cat||'Autre']=(by[e.cat||'Autre']||0)-num(e.montant)});
 const envs=SET.envs||{},cats=[...new Set([...Object.keys(by),...Object.keys(envs)])].sort((a,b)=>(by[b]||0)-(by[a]||0)),paie=RECS.filter(r=>r.cat==='Paie'&&(r.date||'').startsWith(BV.m)).reduce((a,r)=>a+num(r.montant),0);
 m.innerHTML=`<h2 style="margin:4px 0">💶 Budget</h2><input type="month" id="mo" value="${esc(BV.m)}">
 <div class="card"><div class="row"><div><small>Revenus</small><br><b class="ok">${eur(inc)}</b></div><div><small>Dépenses</small><br><b class="late">${eur(exp)}</b></div><div><small>Solde</small><br><b>${eur(inc-exp)}</b></div></div>${paie?`<small>Fiches de paie du mois : ${eur(paie)}</small>`:''}</div>
 <div class="card"><b>Enveloppes</b>${cats.map(c=>{const s=by[c]||0,b=num(envs[c]),p=b?Math.min(100,s/b*100):0;return`<div>${esc(c)} — ${eur(s)}${b?' / '+eur(b):''}<div class="bar"><div class="fill ${b&&s>b?'over':''}" style="width:${b?p:Math.min(100,exp?s/exp*100:0)}%"></div></div></div>`}).join('')||'<p class="muted">Aucune dépense ce mois-ci.</p>'}</div>
 <button id="add">＋ Opération</button>
 <details class="card"><summary><b>Fixer mes enveloppes</b></summary>${BCATS.filter(c=>c!=='Revenus').map(c=>`<label>${esc(c)}<input type="number" step="any" data-env="${esc(c)}" value="${esc(envs[c]||'')}"></label>`).join('')}<button id="se">Enregistrer</button></details>
 <details class="card"><summary><b>Importer un relevé bancaire (CSV)</b></summary><p class="muted"><small>Exportez le CSV depuis le site de votre banque. Les doublons sont écartés, les règles automatiques appliquées.</small></p><input type="file" id="cf" accept=".csv,text/csv,text/plain"><div id="imp"></div></details>
 <div class="list">${L.map(e=>`<div class="card" data-id="${esc(e.id)}"><b>${esc(e.lib)}</b> <span class="tag">${esc(e.cat)}</span><br><small>${esc(e.date)} · <span class="${num(e.montant)<0?'late':'ok'}">${eur(e.montant)}</span></small></div>`).join('')}</div>`;
 $('#mo').onchange=e=>{BV.m=e.target.value||BV.m;vBudget()};$('#add').onclick=()=>{EV={kind:'tx',edit:'new'};tab='ent';render()};
 m.querySelectorAll('.list .card').forEach(c=>c.onclick=()=>{EV={kind:'tx',edit:c.dataset.id};tab='ent';render()});
 $('#se').onclick=async()=>{const o={};m.querySelectorAll('[data-env]').forEach(i=>{if(i.value&&+i.value>0)o[i.dataset.env]=+i.value});SET.envs=o;await saveSettings();toast('Enveloppes enregistrées ✓');vBudget()};
 $('#cf').onchange=async e=>{const f=e.target.files[0];if(!f)return;if(f.size>5e6)return toast('Fichier trop gros (5 Mo max)');impUI(await f.text(),TX)}}
function impUI(text,TX){const rows=SC.csv(text).slice(0,5001);if(rows.length<2)return toast('Fichier vide');const H=rows[0].map(h=>h.trim()),ix=re=>H.findIndex(h=>re.test(SC.norm(h)));
 const sel=(id,v,l)=>`<label>${l}<select id="${id}"><option value="-1">—</option>${H.map((h,i)=>`<option value="${i}" ${i===v?'selected':''}>${esc(h||'col '+(i+1))}</option>`).join('')}</select></label>`;
 $('#imp').innerHTML=sel('ic_d',ix(/date/),'Colonne date')+sel('ic_l',ix(/libell|label|descr|intitul|objet|detail|nom/),'Colonne libellé')+sel('ic_m',ix(/montant|amount|valeur|somme/),'Montant (signé)')+sel('ic_db',ix(/debit/),'…ou débit')+sel('ic_cr',ix(/credit/),'…et crédit')+'<button id="ic_go">Analyser</button><div id="ic_res"></div>';
 $('#ic_go').onclick=()=>{const g=id=>+$('#'+id).value,cd=g('ic_d'),cl=g('ic_l'),cm=g('ic_m'),cdb=g('ic_db'),ccr=g('ic_cr');if(cd<0||cl<0||(cm<0&&cdb<0&&ccr<0))return toast('Choisissez date, libellé et montant');
  const key=(d,a,l)=>d+'|'+a.toFixed(2)+'|'+SC.norm(l).replace(/\s+/g,' ').trim(),seen=new Set(TX.map(e=>key(e.date,num(e.montant),e.lib||'')));let dup=0,bad=0;const nw=[];
  for(let i=1;i<rows.length;i++){const r=rows[i],d=SC.date(r[cd]),lb=(r[cl]||'').trim();let a;
   if(cm>=0)a=SC.amount(r[cm]);else{const db=SC.amount(r[cdb]),cr=SC.amount(r[ccr]);a=(isNaN(cr)?0:cr)-(isNaN(db)?0:Math.abs(db));if(isNaN(db)&&isNaN(cr))a=NaN}
   if(!d||!lb||isNaN(a)){bad++;continue}const k=key(d,a,lb);if(seen.has(k)){dup++;continue}seen.add(k);nw.push({id:uid(),kind:'tx',date:d,lib:lb.slice(0,120),montant:a.toFixed(2),cat:bcatOf(lb,a)})}
  $('#ic_res').innerHTML=`<p><b>${nw.length}</b> nouvelle(s) · ${dup} doublon(s) · ${bad} ligne(s) ignorée(s)</p>${nw.length?`<button id="ic_ok">Importer ${nw.length} opération(s)</button>`:''}`;
  if($('#ic_ok'))$('#ic_ok').onclick=()=>busy('Import chiffré…',async()=>{try{await saveEntBulk(nw);toast(nw.length+' opérations importées ✓');vBudget()}catch(e){toast(e.message)}})}}
/* règles automatiques */
function vRules(){const m=$('#m'),rl=(SET.rules||[]).map(r=>[r.mot,r.cat,r.pour].filter(Boolean).join(' => ')).join('\n'),bl=(SET.brules||[]).map(r=>r.mot+' => '+r.cat).join('\n');
 m.innerHTML=`<h2 style="margin:4px 0">⚙️ Règles automatiques</h2><div class="card"><b>Papiers</b><p class="muted"><small>Une règle par ligne : <code>mot => Catégorie => Personne</code> (personne facultative). Si le texte lu contient le mot, la catégorie et la personne sont proposées. Catégories : ${CATS.join(', ')}.</small></p><textarea id="r1" rows="6">${esc(rl)}</textarea></div>
 <div class="card"><b>Budget</b><p class="muted"><small><code>mot => Catégorie</code> — ex. <code>leclerc => Courses</code>. Catégories : ${BCATS.join(', ')}.</small></p><textarea id="r2" rows="6">${esc(bl)}</textarea></div><button id="sv">Enregistrer</button><p id="msg" class="muted"></p>`;
 $('#sv').onclick=async()=>{let bad=0;const p1=[],p2=[];
  for(const l of $('#r1').value.split('\n')){if(!l.trim())continue;const[a,b,c]=l.split('=>').map(s=>s.trim());if(a&&CATS.includes(b)&&(!c||SET.persons.includes(c)))p1.push({mot:a,cat:b,pour:c||''});else bad++}
  for(const l of $('#r2').value.split('\n')){if(!l.trim())continue;const[a,b]=l.split('=>').map(s=>s.trim());if(a&&BCATS.includes(b))p2.push({mot:a,cat:b});else bad++}
  SET.rules=p1;SET.brules=p2;await saveSettings();$('#msg').textContent=`${p1.length+p2.length} règle(s) enregistrée(s)${bad?' · '+bad+' ligne(s) invalide(s) ignorée(s)':''}.`;toast('Enregistré ✓')}}
/* accueil : alertes + dossier essentiel */
function essentiel(){const it=[];SET.persons.forEach(p=>it.push({l:'Identité de '+p,ok:RECS.some(r=>r.cat==='Identité'&&r.pour===p)}));
 [['Avis d\'imposition','Impôts'],['Mutuelle / santé','Santé'],['Contrat d\'assurance','Assurance'],['Justificatif de domicile','Logement']].forEach(([l,c])=>it.push({l,ok:RECS.some(r=>r.cat===c)}));
 const ok=it.filter(i=>i.ok).length;return{pct:Math.round(ok/it.length*100),miss:it.filter(i=>!i.ok).map(i=>i.l)}}
const _vHome3=vHome;
vHome=()=>{_vHome3();const A=agenda().map(a=>({...a,j:days(a.date)})).filter(a=>a.j<=14&&a.j>=-90).slice(0,8),E=essentiel();
 $('#m').insertAdjacentHTML('afterbegin',`<div class="card"><b>🔔 À surveiller</b>${A.map(a=>`<div>${a.ico} ${esc(a.title)}<br><small class="${a.j<0?'late':a.j<=7?'soon':'muted'}">${esc(a.src)} · ${esc(a.date)} · ${a.j<0?'dépassé':a.j===0?'aujourd\'hui':'dans '+a.j+' j'}</small></div>`).join('')||'<p class="ok">Rien d\'urgent. 🎉</p>'}</div>
 <div class="card"><b>Dossier essentiel</b> <span class="pill ${E.pct>=80?'ok':E.pct>=50?'mid':'no'}">${E.pct} %</span><div class="bar"><div class="fill" style="width:${E.pct}%"></div></div><small>${E.miss.length?'Manque : '+E.miss.map(esc).join(', '):'Tout est là.'}</small></div>`)};
/* papiers : étiquettes (#mot) et vues enregistrées (Paperless : saved views) */
const _vDocs3=vDocs;
vDocs=()=>{_vDocs3();const tags={};RECS.forEach(r=>(String(r.notes||'').match(/#[\p{L}\p{N}_-]+/gu)||[]).forEach(t=>tags[t.toLowerCase()]=(tags[t.toLowerCase()]||0)+1));const V=SET.views||[];
 $('#tm').insertAdjacentHTML('beforebegin',`<div id="chips">${V.map((v,i)=>`<span class="tag" data-v="${i}">⭐ ${esc(v.nom)}</span>`).join('')}${Object.keys(tags).slice(0,15).map(t=>`<span class="tag" data-t="${esc(t)}">${esc(t)} ${tags[t]}</span>`).join('')}</div><button class="ghost" id="svv">⭐ Enregistrer cette recherche</button>`);
 const fire=()=>{$('#q').dispatchEvent(new Event('input'))},ch=['fc','fp'];
 $('#chips').onclick=e=>{const s=e.target.closest('.tag');if(!s)return;if(s.dataset.t){$('#q').value=s.dataset.t;fire()}else{const v=V[+s.dataset.v];$('#q').value=v.q;$('#fc').value=v.cat;$('#fp').value=v.pour;fire()}};
 $('#svv').onclick=async()=>{const nom=prompt('Nom de la vue ?');if(!nom)return;SET.views=[...V,{nom:nom.slice(0,30),q:$('#q').value,cat:$('#fc').value,pour:$('#fp').value}].slice(-12);await saveSettings();toast('Vue enregistrée ✓');vDocs()}};
/* menu « Plus » + recherche globale + navigation */
const PLUS=[['biens','🏷️','Biens'],['ent:veh','🚗','Véhicules'],['ent:inv','📦','Inventaire'],['ent:abo','🔁','Abonnements'],['dos','📁','Dossiers'],['ent:sec','🔑','Coffre d\'infos'],['cal','📆','Agenda & exports'],['rules','🤖','Règles auto'],['set','🛡️','Réglages']];
function vPlus(){const m=$('#m');m.innerHTML=`<input id="gq" type="search" placeholder="🔎 Recherche globale…" autocomplete="off"><div id="gr" class="list"></div><div class="grid">${PLUS.map(([k,i,l])=>`<button class="tile" data-go="${k}"><i>${i}</i>${l}</button>`).join('')}</div><p class="muted"><small>Sous Clé ${APPV}</small></p>`;
 m.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{const k=b.dataset.go;if(k.startsWith('ent:')){EV={kind:k.slice(4),edit:null};tab='ent'}else tab=k;render()});
 let tm=0;$('#gq').oninput=()=>{clearTimeout(tm);tm=setTimeout(async()=>{const q=$('#gq').value,T_=SC.tok(q);if(!T_.length){$('#gr').innerHTML='';return}
  const d=(await searchQ(q,{})).slice(0,8),e=ENT.filter(x=>x.kind!=='tx'&&T_.every(t=>SC.norm(Object.entries(x).filter(([k])=>!['valeur','id','kind','maj'].includes(k)).map(([,v])=>v).join(' ')).includes(t))).slice(0,8);
  $('#gr').innerHTML=d.map(r=>`<div class="card" data-d="${esc(r.id)}">📄 <b>${esc(r.titre)}</b><br><small>${esc(r.cat)} · ${esc(r.date||'')}</small></div>`).join('')+e.map(x=>`<div class="card" data-e="${esc(x.id)}" data-k="${esc(x.kind)}">${KINDS[x.kind].ico} <b>${esc(x.nom||x.bien||x.lib)}</b><br><small>${KINDS[x.kind].nom}</small></div>`).join('')||emptyH('🔎','Aucun résultat.');
  $('#gr').querySelectorAll('[data-d]').forEach(c=>c.onclick=()=>{view={rec:RECS.find(r=>r.id===c.dataset.d)};tab='add';render()});
  $('#gr').querySelectorAll('[data-e]').forEach(c=>c.onclick=()=>{EV={kind:c.dataset.k,edit:c.dataset.e};tab='ent';render()})},160)}}
const MAIN=['home','docs','add','scan','budget','plus'],TABS3=[['home','🏠','Accueil'],['docs','🗂️','Papiers'],['add','➕','Ajouter'],['scan','📷','Scanner'],['budget','💶','Budget'],['plus','☰','Plus']];
render=()=>{const a=$('#app');if(!db){a.innerHTML='<main><div class="card"><div class="spin" style="border-color:#8884;border-top-color:#2457a6"></div></div></main>';return}
 if(!KEY){stopCam();return renderLock(a)}
 const cur=MAIN.includes(tab)?tab:'plus';
 a.innerHTML=`<header><div class="brand"><img src="icon.svg" alt=""><b>Sous Clé</b></div><button class="ghost" id="lk" aria-label="Verrouiller">🔒 Verrouiller</button></header><main id="m"></main><nav aria-label="Navigation">${TABS3.map(([k,i,l])=>`<button data-t="${k}" class="${cur===k?'on':''}" ${cur===k?'aria-current="page"':''}><i>${i}</i>${l}</button>`).join('')}</nav>`;
 $('#lk').onclick=lock;a.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{if(tab==='scan')stopCam();tab=b.dataset.t;view=null;EV.edit=null;render();scrollTo(0,0)});
 ({home:vHome,docs:vDocs,add:()=>vForm(view&&view.rec),scan:vScan,budget:vBudget,plus:vPlus,biens:vBiens,dos:vDossier,set:vSet,ent:()=>vEnt(EV.kind),cal:vCal,rules:vRules})[tab]();
 if(!MAIN.includes(tab)&&!(tab==='ent'&&EV.edit!==null&&KINDS[EV.kind].back)){$('#m').insertAdjacentHTML('afterbegin','<button class="ghost" id="bk">← Plus</button>');$('#bk').onclick=()=>{tab='plus';EV.edit=null;render()}}};
