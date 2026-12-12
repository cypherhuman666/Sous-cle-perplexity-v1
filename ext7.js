"use strict";
/* ===== Sous Clé 2.0 : 5 onglets (Accueil en tuiles, Budget prévisionnel, Assistant, Famille, Réglages) ===== */
const APPV7='2.0.0';
(function(){const st=document.createElement('style');st.textContent=`
.tiles{display:grid;grid-template-columns:repeat(2,1fr);gap:12px;margin:10px 0}
@media(min-width:520px){.tiles{grid-template-columns:repeat(3,1fr)}}
.t{--tc:#2457a6;display:flex;flex-direction:column;align-items:flex-start;justify-content:flex-start;gap:4px;min-height:116px;padding:14px;margin:0;border-radius:20px;text-align:left;color:var(--tx);background:linear-gradient(150deg,color-mix(in srgb,var(--tc) 18%,var(--card)),var(--card));border:1px solid color-mix(in srgb,var(--tc) 32%,var(--bd));box-shadow:var(--sh);font-weight:600;width:100%}
.t i{font-style:normal;font-size:28px;width:46px;height:46px;border-radius:14px;display:grid;place-items:center;background:color-mix(in srgb,var(--tc) 24%,transparent);margin-bottom:4px}
.t b{font-size:15px;line-height:1.2}.t small{font-weight:400;line-height:1.25}
.qrow{display:flex;gap:10px;margin:8px 0}
.hero2{background:linear-gradient(150deg,var(--pr),color-mix(in srgb,var(--pr) 50%,#000));color:#fff;border:0}.hero2 small,.hero2 .muted{color:#ffffffcc}.hero2 .big{font-size:40px;font-weight:800;margin:2px 0;font-variant-numeric:tabular-nums}
.kpis{display:flex;gap:10px;margin-top:10px}.kpis>div{flex:1;background:#ffffff22;border-radius:14px;padding:10px}.kpis b{font-size:18px;display:block}
.fabf{position:fixed;right:16px;bottom:calc(var(--nav) + env(safe-area-inset-bottom) + 16px);width:56px;height:56px;border-radius:50%;font-size:30px;padding:0;margin:0;z-index:7;box-shadow:0 8px 22px color-mix(in srgb,var(--pr) 45%,transparent)}
.rowb{display:flex;justify-content:space-between;align-items:center;gap:8px}.hb{display:flex}
.chat{display:flex;flex-direction:column;gap:8px;margin:8px 0}
.msg{max-width:90%;padding:10px 12px;border-radius:16px;background:var(--card);border:1px solid var(--bd);line-height:1.4}.msg.u{align-self:flex-end;background:var(--pr);color:#fff;border-color:transparent}.msg.a{align-self:flex-start}
.its{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.chip{width:auto;min-height:34px;margin:0;padding:4px 12px;font-size:13px;border-radius:999px}
.chatbar{position:sticky;bottom:calc(var(--nav) + env(safe-area-inset-bottom) + 6px);display:flex;gap:8px;background:var(--bg);padding:8px 0}.chatbar input{margin:0}.chatbar button{margin:0}
.tlr{display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--bd)}.tlr:last-child{border:0}.tlr small{min-width:84px;text-align:right}
.tl2{flex:1;min-width:0;display:flex;flex-direction:column}
.wish{display:flex;gap:10px;align-items:center;padding:9px 0;border-bottom:1px solid var(--bd);cursor:pointer}.wish.done{opacity:.55}.occ{padding:8px 0;cursor:pointer}
.warn{background:#ffffff26;border-radius:12px;padding:8px 10px;margin-top:10px;font-weight:600}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0}.grid2 button{margin:0}
`;document.head.appendChild(st)})();
/* ---------- données dérivées ---------- */
const recList=()=>ENT.filter(e=>e.kind==='rec');
const dayShort=d=>{try{return new Date(d+'T12:00:00').toLocaleDateString('fr-FR',{day:'numeric',month:'short'})}catch(e){return d}};
function forecastNow(){return SET.balance?SCA.forecast({today:today(),balance:SET.balance,tx:txs(),rec:recList(),horizon:35}):null}
async function setBalance(v){SET.balance={v:+v,date:today()};await saveSettings();toast('Solde enregistré ✓');render()}
function birthdays(){const o=[];for(const p of SET.persons){const f=(SET.fam||{})[p];if(f&&f.naissance){const d=SC.nextRenew(f.naissance,12);o.push({nom:p,date:d,age:+d.slice(0,4)-+f.naissance.slice(0,4),j:days(d)})}}return o.sort((a,b)=>a.date.localeCompare(b.date))}
const _ag7=agenda;
agenda=()=>{const A=_ag7();birthdays().forEach(b=>A.push({date:b.date,title:'Anniversaire de '+b.nom+' ('+b.age+' ans)',src:'Famille',ico:'🎂'}));
 ENT.filter(e=>e.kind==='occ'&&e.date).forEach(o=>A.push({date:o.date,title:o.nom+(o.budget?' · budget '+eur(o.budget):''),src:'Occasion',ico:'🎁'}));return A.sort((a,b)=>a.date.localeCompare(b.date))};
const _ex7=exportAll;
exportAll=async()=>{const b=await _ex7();SET.lastExport=today();saveSettings().catch(()=>{});return b};
/* ---------- charges fixes (alimentent la prévision) ---------- */
KINDS.rec={ico:'🔒',nom:'Charges fixes',def:()=>({sens:'Dépense',cat:'Logement',jour:'1',since:today()}),
 f:[['sens','Type','select',['Dépense','Revenu']],['lib','Libellé * (ex. Loyer, Salaire)','text'],['montant','Montant € *','number'],['cat','Catégorie','select',BCATS],['jour','Jour du mois (1-31) *','number']],
 pre:o=>{o.montant=String(Math.abs(num(o.montant)));if(o.sens==='Revenu')o.cat='Revenus';if(+o.jour<1||+o.jour>31)throw new Error('Jour du mois entre 1 et 31.')},
 row:e=>{const a=SCA.recSigned(e);return`<div class="card" data-id="${esc(e.id)}"><b>${EMO[e.cat]||'✨'} ${esc(e.lib)}</b><br><small>le ${esc(e.jour)} du mois · <span class="${a<0?'late':'ok'}">${a<0?'−':'+'}${eur(Math.abs(a))}</span></small></div>`},
 sum:L=>{const ex=-SCA.sum(L.map(SCA.recSigned).filter(a=>a<0)),inc=SCA.sum(L.map(SCA.recSigned).filter(a=>a>0));return`<div class="card hero2"><small>Charges fixes par mois</small><div class="big">${eur(ex)}</div><small>Revenus fixes : ${eur(inc)} · Reste : ${eur(inc-ex)}</small></div><p class="muted"><small>Ces lignes alimentent votre prévision et se créent seules chaque mois, à leur date.</small></p>`},
 sort:(a,b)=>num(a.jour)-num(b.jour)};
genRec=async()=>{const R=recList();if(!R.length)return;const t=today(),out=[],upd=[];
 for(const r of R){const done=new Set(r.done||[]);let[y,mo]=(r.since||t).slice(0,7).split('-').map(Number),ch=false;const cur=t.slice(0,7);
  for(let k=0;k<600;k++){const key=y+'-'+String(mo).padStart(2,'0');if(key>cur)break;const dim=new Date(y,mo,0).getDate(),d=key+'-'+String(Math.min(Math.max(1,num(r.jour)),dim)).padStart(2,'0');
   if(d<=t&&!done.has(key)){out.push({id:uid(),kind:'tx',date:d,lib:r.lib,montant:String(SCA.recSigned(r)),cat:r.cat,recId:r.id});done.add(key);ch=true}if(++mo>12){mo=1;y++}}
  if(ch)upd.push({...r,done:[...done]})}
 if(out.length){await saveEntBulk(out);for(const u of upd)await saveEnt(u);toast(out.length+' opération(s) récurrente(s) ajoutée(s)')}};
/* ---------- famille ---------- */
let FS={who:'Tous'};
KINDS.wish={ico:'🎁',nom:'Souhait cadeau',back:'fam',def:()=>({pour:FS.who!=='Tous'?FS.who:SET.persons[0],statut:'Souhaité',occasion:'Anniversaire'}),
 get f(){return[['pour','Pour *','select',SET.persons],['nom','Idée de cadeau *','text'],['prix','Prix estimé €','number'],['occasion','Occasion','select',['Anniversaire','Noël','Naissance','Mariage','Autre']],['statut','Statut','select',['Souhaité','Réservé','Offert']],['notes','Notes (taille, couleur, magasin…)','text']]},
 row:e=>`<div class="card" data-id="${esc(e.id)}"><b>🎁 ${esc(e.nom)}</b><br><small>${esc(e.pour)} · ${esc(e.statut)}</small></div>`};
KINDS.occ={ico:'🎉',nom:'Occasion et budget cadeaux',back:'fam',def:()=>({pour:'Tous'}),
 get f(){return[['nom','Occasion * (ex. Noël)','text'],['date','Date *','date'],['pour','Pour','select',['Tous',...SET.persons]],['budget','Budget cadeaux €','number'],['notes','Notes','text']]},
 row:e=>`<div class="card" data-id="${esc(e.id)}"><b>🎉 ${esc(e.nom)}</b><br><small>${esc(e.date||'')} · ${eur(e.budget)}</small></div>`};
KINDS.chat={ico:'💬',nom:'Conversation',f:[['nom','Titre *','text']],row:e=>`<div class="card" data-id="${esc(e.id)}"><b>💬 ${esc(e.nom)}</b></div>`};
function openMember(name){closeSheet();const f=(SET.fam||{})[name]||{},s=document.createElement('div');s.id='sh';s.className='sheet';
 s.innerHTML=`<div class="back"></div><div class="panel"><h3>${esc(name)}</h3><label>Date de naissance<input type="date" id="mn" value="${esc(f.naissance||'')}"></label><label>Notes (tailles, goûts, allergies…)<textarea id="mt" rows="3">${esc(f.notes||'')}</textarea></label><button id="ms">Enregistrer</button><button class="ghost" id="mc">Annuler</button></div>`;document.body.appendChild(s);
 s.querySelector('.back').onclick=closeSheet;$('#mc').onclick=closeSheet;
 $('#ms').onclick=async()=>{SET.fam=SET.fam||{};SET.fam[name]={naissance:$('#mn').value,notes:$('#mt').value.trim().slice(0,300)};try{await saveSettings();closeSheet();toast('Enregistré ✓');render()}catch(e){toast(errMsg(e))}}}
function vFam(){const m=$('#m'),P=SET.persons,W=ENT.filter(e=>e.kind==='wish'),O=ENT.filter(e=>e.kind==='occ').sort((a,b)=>(a.date||'').localeCompare(b.date||'')),t=today();
 if(FS.who!=='Tous'&&!P.includes(FS.who))FS.who='Tous';
 const wl=W.filter(w=>FS.who==='Tous'||w.pour===FS.who).sort((a,b)=>(a.statut==='Offert')-(b.statut==='Offert')||(a.nom||'').localeCompare(b.nom||'')),fam=(SET.fam||{})[FS.who]||{},bd=birthdays();
 const planned=o=>SCA.sum(W.filter(w=>w.statut!=='Offert'&&(o.pour==='Tous'||w.pour===o.pour)&&SC.norm(o.nom).includes(SC.norm(w.occasion||'zzz'))).map(w=>num(w.prix)));
 m.innerHTML=`<h2 style="margin:4px 0">👨‍👩‍👧 Famille</h2>
 <div class="chips" id="fw"><button data-w="Tous" class="${FS.who==='Tous'?'on':''}">Tous</button>${P.map(p=>`<button data-w="${esc(p)}" class="${FS.who===p?'on':''}">${esc(p)}</button>`).join('')}</div>
 ${bd.length?`<div class="card"><b>🎂 Anniversaires</b>${bd.slice(0,3).map(b=>`<div>${esc(b.nom)} · ${esc(b.date)} <small class="${b.j<=14?'soon':'muted'}">(${b.age} ans, dans ${b.j} j)</small></div>`).join('')}</div>`:''}
 ${FS.who!=='Tous'?`<div class="card"><b>${esc(FS.who)}</b><p class="muted"><small>${fam.naissance?'Né(e) le '+esc(fam.naissance):'Date de naissance non renseignée'}${fam.notes?' · '+esc(fam.notes):''}</small></p><div class="row"><button class="sec" id="fe">✏️ Modifier la fiche</button><button class="sec" id="fp">📄 Ses papiers</button></div></div>`:''}
 <div class="card"><div class="rowb"><b>🎁 Souhaits${FS.who!=='Tous'?' de '+esc(FS.who):''}</b><button class="ghost" id="fa">＋ Ajouter</button></div>
 ${wl.map(w=>`<div class="wish ${w.statut==='Offert'?'done':''}" data-id="${esc(w.id)}"><span>${w.statut==='Offert'?'✅':w.statut==='Réservé'?'🔖':'🎁'}</span><span class="tl2"><b>${esc(w.nom)}</b><small class="muted">${FS.who==='Tous'?esc(w.pour)+' · ':''}${esc(w.occasion||'')}${w.notes?' · '+esc(w.notes):''}</small></span><span>${w.prix?eur(w.prix):''}</span></div>`).join('')||'<p class="muted">Aucune idée pour l\'instant. Notez ce qui ferait plaisir : plus jamais pris au dépourvu.</p>'}
 ${wl.length?`<small class="muted">À offrir : ${eur(SCA.sum(wl.filter(w=>w.statut!=='Offert').map(w=>num(w.prix))))}</small>`:''}</div>
 <div class="card"><div class="rowb"><b>💰 Budget cadeaux</b><button class="ghost" id="fo">＋ Occasion</button></div>
 ${O.filter(o=>(o.date||'')>=SC.addDays(t,-30)).map(o=>{const pl=planned(o),b=num(o.budget),j=days(o.date),mois=Math.max(1,Math.ceil(j/30)),p=b?Math.min(100,pl/b*100):0;return`<div class="occ" data-oid="${esc(o.id)}"><b>${esc(o.nom)}</b> <small class="muted">${esc(o.date)}${j>=0?' · dans '+j+' j':''}</small><div class="bar"><div class="fill ${b&&pl>b?'over':''}" style="width:${p}%"></div></div><small>Prévu ${eur(pl)} sur ${eur(b)}${j>0&&b?' · à mettre de côté : '+eur(b/mois)+'/mois':''}</small></div>`}).join('')||'<p class="muted">Ajoutez une occasion (Noël, anniversaire…) avec un budget pour savoir combien prévoir.</p>'}</div>`;
 m.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{FS.who=b.dataset.w;vFam()});
 m.querySelectorAll('.wish').forEach(c=>c.onclick=()=>{EV={kind:'wish',edit:c.dataset.id};tab='ent';render()});
 m.querySelectorAll('.occ').forEach(c=>c.onclick=()=>{EV={kind:'occ',edit:c.dataset.oid};tab='ent';render()});
 $('#fa').onclick=()=>{EV={kind:'wish',edit:'new'};tab='ent';render()};$('#fo').onclick=()=>{EV={kind:'occ',edit:'new'};tab='ent';render()};
 if($('#fe'))$('#fe').onclick=()=>openMember(FS.who);if($('#fp'))$('#fp').onclick=()=>{LST={title:'Papiers de '+FS.who,ico:'📄',cats:[],q:'',pour:FS.who};tab='list';render()}}
/* ---------- accueil : tuiles ---------- */
let LST={title:'',ico:'',cats:[],q:'',pour:''};
const docSub=cats=>{const L=RECS.filter(r=>cats.includes(r.cat)),nx=L.filter(r=>r.echeance&&days(r.echeance)>=0).sort((a,b)=>a.echeance.localeCompare(b.echeance))[0];return L.length?L.length+' document'+(L.length>1?'s':'')+(nx?' · échéance '+dayShort(nx.echeance):''):'Rien pour l\'instant'};
const entGo=k=>()=>{EV={kind:k,edit:null};tab='ent'};
function tileDefs(){const cust=(SET.tiles||[]).map(c=>({id:'c_'+c.id,ico:c.ico||'📌',label:c.label,tc:'#7a8699',cats:c.cats,sub:()=>docSub(c.cats)}));
 const mk=today().slice(0,7),F=recList(),fx=-SCA.sum(F.map(SCA.recSigned).filter(a=>a<0)),nEnt=k=>ENT.filter(e=>e.kind===k).length;
 return[{id:'adm',ico:'📄',label:'Papiers administratifs',tc:'#2457a6',cats:['Identité','Impôts','Logement','Santé','Contrat','Autre'],sub:()=>docSub(['Identité','Impôts','Logement','Santé','Contrat','Autre'])},
 {id:'paie',ico:'💼',label:'Fiches de paie',tc:'#2e9e5b',cats:['Paie'],sub:()=>docSub(['Paie'])},
 {id:'ass',ico:'☂️',label:'Contrats d\'assurance',tc:'#e07a1f',cats:['Assurance'],sub:()=>docSub(['Assurance'])},
 {id:'gar',ico:'🛡️',label:'Garanties',tc:'#8e5bd0',cats:['Garantie'],sub:()=>docSub(['Garantie'])},
 {id:'fac',ico:'🧾',label:'Factures',tc:'#d6478f',cats:['Facture'],sub:()=>docSub(['Facture'])},
 {id:'veh',ico:'🚗',label:'Véhicules',tc:'#13a3b5',go:()=>{tab='veh'},sub:()=>{const n=new Set(ENT.filter(e=>e.kind==='veh').map(e=>e.bien)).size;return n?n+' véhicule'+(n>1?'s':''):'Entretien, carburant'}},
 {id:'fix',ico:'🔒',label:'Charges fixes',tc:'#c0392b',go:entGo('rec'),sub:()=>F.length?eur(fx)+' par mois':'Loyer, crédit, salaire…'},
 {id:'dep',ico:'🛒',label:'Dépenses du mois',tc:'#d4a017',go:()=>{BV.m=mk;tab='ops'},sub:()=>eur(-SCA.sum(txs().filter(e=>(e.date||'').startsWith(mk)&&num(e.montant)<0).map(e=>num(e.montant))))+' ce mois-ci'},
 {id:'proj',ico:'🏝️',label:'Vacances et projets',tc:'#13a3b5',go:entGo('goal'),sub:()=>nEnt('goal')?nEnt('goal')+' objectif(s)':'Épargner pour un projet'},
 {id:'mai',ico:'🏠',label:'Maison et objets',tc:'#5b8c2a',go:entGo('inv'),sub:()=>nEnt('inv')?nEnt('inv')+' objet(s)':'Inventaire, garanties'},
 {id:'abo',ico:'🔁',label:'Abonnements',tc:'#8e5bd0',go:entGo('abo'),sub:()=>{const m=SCA.sum(ENT.filter(e=>e.kind==='abo').map(e=>num(e.montant)/({Mensuel:1,Trimestriel:3,Annuel:12}[e.periode]||1)));return m?eur(m)+' par mois':'Aucun'}},
 {id:'cof',ico:'🔑',label:'Coffre d\'infos',tc:'#7a8699',go:entGo('sec'),sub:()=>nEnt('sec')?nEnt('sec')+' info(s)':'IBAN, codes, wifi'},
 {id:'age',ico:'📆',label:'Agenda',tc:'#e07a1f',go:()=>{tab='cal'},sub:()=>{const a=agenda().find(x=>x.date>=today());return a?dayShort(a.date)+' · '+a.title.slice(0,22):'Rien à venir'}},
 {id:'dos',ico:'📁',label:'Dossiers',tc:'#2457a6',go:()=>{tab='dos'},sub:()=>'Location, banque, sinistre'},
 {id:'syn',ico:'📊',label:'Synthèse et alertes',tc:'#2e9e5b',go:()=>{tab='synth'},sub:()=>'Vue d\'ensemble'},...cust]}
function vTiles(){const m=$('#m'),defs=tileDefs(),A=agenda().map(a=>({...a,j:days(a.date)})).filter(a=>a.j<=14&&a.j>=-30).slice(0,3),h=new Date().getHours();
 m.innerHTML=`<div class="greet"><h2>${h<6?'Bonne nuit':h<12?'Bonjour':h<18?'Bon après-midi':'Bonsoir'} ${esc(SET.persons[0]||'')} 👋</h2></div>
 ${A.length?`<div class="card">${A.map(a=>`<div>${a.ico} ${esc(a.title)} <small class="${a.j<0?'late':a.j<=7?'soon':'muted'}">· ${a.j<0?'dépassé':a.j===0?'aujourd\'hui':'dans '+a.j+' j'}</small></div>`).join('')}</div>`:''}
 <div class="qrow"><button id="qp">＋ Papier</button><button class="sec" id="qs">📷 Scanner</button></div>
 <div class="tiles">${defs.map(t=>`<button class="t" data-id="${esc(t.id)}" style="--tc:${t.tc}"><i>${t.ico}</i><b>${esc(t.label)}</b><small class="muted">${esc(t.sub())}</small></button>`).join('')}</div>
 <button class="ghost" id="nt">＋ Nouvelle tuile</button>`;
 m.querySelectorAll('.t').forEach(b=>b.onclick=()=>{const t=defs.find(x=>x.id===b.dataset.id);if(!t)return;EV.edit=null;if(t.cats){LST={title:t.label,ico:t.ico,cats:t.cats,q:'',pour:''};tab='list'}else t.go();render();scrollTo(0,0)});
 $('#qp').onclick=()=>{view={ret:'home'};tab='add';render()};$('#qs').onclick=()=>{tab='scan';render()};$('#nt').onclick=openTileForm}
function openTileForm(){closeSheet();const s=document.createElement('div');s.id='sh';s.className='sheet';const C=SET.tiles||[];
 s.innerHTML=`<div class="back"></div><div class="panel"><h3>Nouvelle tuile</h3><label>Nom<input id="tn" maxlength="30" placeholder="ex. Santé, École, Impôts"></label><label>Emoji<input id="te" maxlength="4" value="📌"></label><label>Type de papiers<select id="tc">${CATS.map(c=>`<option>${c}</option>`).join('')}</select></label><button id="ts">Créer la tuile</button>
 ${C.length?'<b>Mes tuiles</b>'+C.map(c=>`<div class="rowb"><span>${esc(c.ico)} ${esc(c.label)}</span><button class="ghost" data-x="${esc(c.id)}">Supprimer</button></div>`).join(''):''}<button class="ghost" id="tx">Fermer</button></div>`;document.body.appendChild(s);
 s.querySelector('.back').onclick=closeSheet;$('#tx').onclick=closeSheet;
 $('#ts').onclick=async()=>{const n=$('#tn').value.trim();if(!n)return toast('Donnez un nom à la tuile');SET.tiles=[...C,{id:uid(),label:n.slice(0,30),ico:$('#te').value.trim()||'📌',cats:[$('#tc').value]}];try{await saveSettings();closeSheet();toast('Tuile créée ✓');render()}catch(e){toast(errMsg(e))}};
 s.querySelectorAll('[data-x]').forEach(b=>b.onclick=async()=>{SET.tiles=C.filter(c=>c.id!==b.dataset.x);await saveSettings();closeSheet();render()})}
function vList(){const m=$('#m');m.innerHTML=`<h2 style="margin:4px 0">${esc(LST.ico)} ${esc(LST.title)}</h2><input id="lq" type="search" placeholder="Rechercher…" autocomplete="off" value="${esc(LST.q)}"><button id="la">＋ Ajouter</button><div id="ll" class="list"></div>`;
 let tm=0,seq=0;const draw=async()=>{const s=++seq;LST.q=$('#lq').value;const L0=LST.q.trim()?await searchQ(LST.q,{}):RECS.slice();if(s!==seq)return;
  const L=L0.filter(r=>(!LST.cats.length||LST.cats.includes(r.cat))&&(!LST.pour||r.pour===LST.pour)).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  $('#ll').innerHTML=L.map(r=>{const j=r.echeance?days(r.echeance):null;return`<div class="card" data-id="${esc(r.id)}"><b>${CE[r.cat]||'📄'} ${esc(r.titre)}</b><br><span class="tag">${esc(r.cat)}</span><span class="tag">${esc(r.pour)}</span><small>${esc(r.date||'')}${r.montant?' · '+eur(r.montant):''}${j!=null?' · <span class="'+(j<0?'late':j<=30?'soon':'muted')+'">échéance '+esc(r.echeance)+'</span>':''}${r.file?' · 📎':''}</small></div>`}).join('')||emptyH(LST.ico||'📄','Rien ici pour l\'instant. Touchez « Ajouter » ou scannez un papier.');
  $('#ll').querySelectorAll('.card').forEach(c=>c.onclick=()=>{view={rec:RECS.find(r=>r.id===c.dataset.id),ret:'list'};tab='add';render()})};
 $('#lq').oninput=()=>{clearTimeout(tm);tm=setTimeout(draw,150)};$('#la').onclick=()=>{view={preset:{cat:LST.cats[0],pour:LST.pour},ret:'list'};tab='add';render()};draw()}
const _vF7=vForm;
vForm=async rec=>{const p=!rec&&view&&view.preset;await _vF7(rec);if(p){const c=$('#f_cat');if(c&&p.cat)c.value=p.cat;const q=$('#f_pour');if(q&&p.pour)q.value=p.pour}};
function vVeh(){const m=$('#m'),L=ENT.filter(e=>e.kind==='veh');
 m.innerHTML=`<h2 style="margin:4px 0">🚗 Véhicules</h2>${L.length?KINDS.veh.sum(L):'<div class="card muted">Aucun relevé. Notez un plein ou un entretien pour suivre le coût au kilomètre.</div>'}<button id="vj">⛽ Journal : plein, entretien, rappels</button><button class="sec" id="vp">📄 Papiers du véhicule (carte grise, contrôle…)</button><button class="sec" id="vb">🏷️ Coût annuel par bien</button>`;
 $('#vj').onclick=()=>{EV={kind:'veh',edit:null};tab='ent';render()};$('#vp').onclick=()=>{LST={title:'Papiers du véhicule',ico:'🚗',cats:['Véhicule','Assurance'],q:'',pour:''};tab='list';render()};$('#vb').onclick=()=>{tab='biens';render()}}
/* ---------- budget : solde, prévision, charges fixes ---------- */
function vBudgetHome(){const m=$('#m');
 if(!SET.balance){m.innerHTML=`<h2 style="margin:4px 0">💶 Budget</h2><div class="card hero2"><b>Bienvenue dans votre budget</b><p class="muted">Quel est le solde actuel de votre compte ?</p><input id="bs" type="text" inputmode="decimal" placeholder="ex. 1 250,00"><button id="bsv" style="background:#fff;color:#2457a6">Valider</button><small>Ensuite, Sous Clé calcule votre prévision et ce que vous pouvez dépenser par jour, grâce à vos charges fixes (loyer, crédit, salaire…). Vous pourrez corriger ce solde à tout moment.</small></div><button class="sec" id="bcf">🔒 Saisir mes charges fixes</button>`;
  $('#bsv').onclick=()=>{const v=SC.amount($('#bs').value);if(isNaN(v))return toast('Indiquez un montant, par exemple 1250,50');setBalance(v)};$('#bs').onkeydown=e=>{if(e.key==='Enter')$('#bsv').click()};$('#bcf').onclick=()=>{EV={kind:'rec',edit:null};tab='ent';render()};return}
 const F=forecastNow(),t=today(),mk=t.slice(0,7),mt=txs().filter(e=>(e.date||'').startsWith(mk)),inc=SCA.sum(mt.filter(e=>num(e.montant)>0).map(e=>num(e.montant))),by=spendBy(mk),exp=sumO(by),toRev=txs().filter(e=>e.cat==='Autre'&&num(e.montant)<0).length;
 m.innerHTML=`<h2 style="margin:4px 0">💶 Budget</h2>
 <div class="card hero2"><small>Solde estimé aujourd'hui</small><div class="big">${eur(F.bal)}</div><small>Mis à jour avec vos opérations · <button class="ghost" id="bfix" style="color:#fff;text-decoration:underline">corriger</button></small>
 <div class="kpis"><div><small>Prévision fin de mois</small><b>${eur(F.endMonth)}</b></div><div><small>Reste à vivre / jour</small><b>${eur(F.perDay)}</b></div></div>
 ${F.min.v<0?`<div class="warn">⚠ Solde négatif prévu le ${esc(dayShort(F.min.date))} (${eur(F.min.v)})</div>`:''}</div>
 <div class="card"><div class="rowb"><b>🔒 À venir (charges fixes)</b><button class="ghost" id="bcf">Gérer</button></div>
 ${F.items.length?F.items.slice(0,8).map(i=>`<div class="tlr"><span>${esc(dayShort(i.date))}</span><span class="tl2">${esc(i.label)}</span><b class="${i.amount<0?'late':'ok'}">${i.amount<0?'−':'+'}${eur(Math.abs(i.amount))}</b><small class="muted">→ ${eur(i.run)}</small></div>`).join(''):'<p class="muted">Aucune charge fixe à venir. Saisissez votre loyer, vos crédits, assurances et votre salaire pour obtenir une vraie prévision.</p>'}</div>
 <div class="card"><b>Ce mois-ci</b><div class="row"><div><small>Revenus</small><br><b class="ok">${eur(inc)}</b></div><div><small>Dépenses</small><br><b class="late">${eur(exp)}</b></div></div>${exp?donut(by):''}</div>
 <div class="grid2"><button id="b1">＋ Dépense</button><button class="sec" id="b2">📑 Toutes les opérations</button><button class="sec" id="b3">🧐 À catégoriser${toRev?' ('+toRev+')':''}</button><button class="sec" id="b4">📥 Importer un relevé</button></div>`;
 $('#bfix').onclick=()=>{const v=prompt('Solde actuel de votre compte (€)',String(Math.round(F.bal*100)/100).replace('.',','));if(v===null)return;const a=SC.amount(v);if(isNaN(a))return toast('Montant invalide');setBalance(a)};
 $('#bcf').onclick=()=>{EV={kind:'rec',edit:null};tab='ent';render()};$('#b1').onclick=openSheet;$('#b2').onclick=()=>{tab='ops';render()};$('#b3').onclick=openReview;$('#b4').onclick=()=>{tab='ops';render()}}
/* ---------- assistant ---------- */
let CH={id:null,msgs:[]};
const fmtMsg=t=>esc(t).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\n/g,'<br>');
const SUGG=['Combien puis-je dépenser aujourd\'hui ?','Mes prochaines échéances','Dépenses en courses ce mois-ci','Analyse mon budget','Trouve ma dernière facture','Idées cadeaux de la famille'];
function ctxIA(){const ag=agenda().map(a=>({...a,j:days(a.date)})),k=x=>ENT.filter(e=>e.kind===x);
 return{today:today(),persons:SET.persons,balance:SET.balance||null,tx:txs(),rec:recList(),abo:k('abo'),goals:k('goal'),dettes:k('dette'),wishes:k('wish'),occs:k('occ'),veh:k('veh'),docs:RECS,ent:ENT,agenda:ag,birthdays:birthdays(),searchDocs:q=>searchQ(q,{})}}
function openItem(it){if(!it)return;if(it.k==='doc'){const r=RECS.find(x=>x.id===it.id);if(r){view={rec:r,ret:'ia'};tab='add';render()}}
 else if(it.k==='ent'){EV={kind:it.kind,edit:it.id||null};tab='ent';render()}else if(it.k==='tab'){tab=it.tab;EV.edit=null;render()}}
function vIA(){const m=$('#m');
 m.innerHTML=`<div class="rowb"><h2 style="margin:4px 0">🤖 Assistant</h2><div class="hb"><button class="ghost" id="ch">🕘 Historique</button><button class="ghost" id="cf">✔ Terminer</button></div></div><div id="cb" class="chat"></div><div class="chips" id="cs">${SUGG.map(s=>`<button data-s="${esc(s)}">${esc(s)}</button>`).join('')}</div>
 <div class="chatbar"><input id="ci" placeholder="Posez votre question…" maxlength="500" autocomplete="off"><button id="cg" style="width:64px">➤</button></div><p class="muted"><small>Assistant intégré : il lit vos données sur cet appareil, sans Internet.</small></p>`;
 const draw=()=>{const b=$('#cb');b.innerHTML=(CH.msgs.length?'':`<div class="msg a">${fmtMsg('Bonjour ! Posez-moi une question sur votre **budget**, vos **papiers** ou vos **échéances**. Touchez une suggestion ci-dessous pour essayer.')}</div>`)
  +CH.msgs.map((x,i)=>`<div class="msg ${x.r}">${fmtMsg(x.t)}${(x.items||[]).length?'<div class="its">'+x.items.map((it,j)=>`<button class="chip" data-i="${i}:${j}">${esc(it.label||'Ouvrir')}</button>`).join('')+'</div>':''}</div>`).join('');
  b.querySelectorAll('[data-i]').forEach(btn=>btn.onclick=()=>{const[i,j]=btn.dataset.i.split(':').map(Number);openItem(CH.msgs[i].items[j])});if(CH.msgs.length)scrollTo(0,document.body.scrollHeight)};
 const send=async txt=>{txt=String(txt||'').trim();if(!txt)return;$('#ci').value='';CH.msgs.push({r:'u',t:txt});draw();let a;try{a=await SCA.answer(txt,ctxIA())}catch(e){plog('ia-fail',errMsg(e));a={t:'Désolé, je n\'ai pas pu répondre : '+errMsg(e),items:[]}}CH.msgs.push({r:'a',t:a.t,items:a.items||[]});draw()};
 $('#cg').onclick=()=>send($('#ci').value);$('#ci').onkeydown=e=>{if(e.key==='Enter')send($('#ci').value)};
 $('#cs').querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>send(b.dataset.s));$('#ch').onclick=()=>{tab='chats';render()};$('#cf').onclick=finishChat;draw()}
function finishChat(){if(CH.msgs.length<2){CH={id:null,msgs:[]};toast('Nouvelle conversation');return vIA()}
 closeSheet();const s=document.createElement('div');s.id='sh';s.className='sheet';
 s.innerHTML=`<div class="back"></div><div class="panel"><h3>Terminer la conversation</h3><p class="muted">Voulez-vous l'enregistrer dans votre historique (chiffré) ?</p><button id="cy">💾 Enregistrer</button><button class="sec" id="cn">Ne pas enregistrer</button><button class="ghost" id="cc">Annuler</button></div>`;document.body.appendChild(s);
 s.querySelector('.back').onclick=closeSheet;$('#cc').onclick=closeSheet;$('#cn').onclick=()=>{closeSheet();CH={id:null,msgs:[]};vIA()};
 $('#cy').onclick=async()=>{try{const first=CH.msgs.find(x=>x.r==='u');await saveEnt({id:CH.id||uid(),kind:'chat',nom:(first?first.t:'Conversation').slice(0,50),date:today(),msgs:CH.msgs.slice(0,200).map(x=>({r:x.r,t:x.t,items:x.items||[]}))});closeSheet();CH={id:null,msgs:[]};toast('Conversation enregistrée ✓');vIA()}catch(e){toast(errMsg(e))}}}
function vChats(){const m=$('#m'),L=ENT.filter(e=>e.kind==='chat').sort((a,b)=>(b.maj||0)-(a.maj||0));
 m.innerHTML=`<h2 style="margin:4px 0">🕘 Historique</h2>${L.map(c=>`<div class="card"><b>💬 ${esc(c.nom)}</b><br><small class="muted">${esc(c.date)} · ${(c.msgs||[]).length} message(s)</small><div class="row"><button class="sec" data-o="${esc(c.id)}">Rouvrir</button><button class="danger" data-d="${esc(c.id)}">Supprimer</button></div></div>`).join('')||emptyH('🕘','Aucune conversation enregistrée. Terminez une conversation pour la conserver.')}`;
 m.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>{const c=ENT.find(e=>e.id===b.dataset.o);if(c){CH={id:c.id,msgs:(c.msgs||[]).map(x=>({...x}))};tab='ia';render()}});
 m.querySelectorAll('[data-d]').forEach(b=>b.onclick=async()=>{if(confirm('Supprimer cette conversation ?')){await delEnt(b.dataset.d);vChats()}})}
/* ---------- réglages ---------- */
const _vS10=vSet;
vSet=()=>{_vS10();const nchat=ENT.filter(e=>e.kind==='chat').length;
 $('#m').insertAdjacentHTML('afterbegin',`<h2 style="margin:4px 0">⚙️ Réglages</h2>
 <div class="card"><b>🩺 État de fonctionnement</b><div id="st7" class="muted">Vérification…</div></div>
 <div class="card"><b>📷 Lecture des scans et PDF (OCR)</b><div id="ocr7" class="muted">…</div><div class="row"><a class="btn" href="installer.html" target="_blank" rel="noopener">Installer / mettre à jour</a><button class="danger" id="ocru">Désinstaller</button></div><button class="sec" id="ocrt">Tester le fonctionnement</button><div id="ocrr"></div></div>
 <div class="card"><b>🤖 Assistant (IA locale)</b><p>Assistant intégré <span class="pill ok">actif</span><br><small class="muted">Version ${esc(SCA.VERSION)} · fonctionne hors ligne, sans téléchargement : il lit vos données sur l'appareil.</small></p><p><small class="muted">Modèle de langage avancé (conversation libre) : non disponible dans cette version.</small></p><small>${nchat} conversation(s) enregistrée(s)</small><div class="row"><button class="sec" id="ia1">🕘 Historique</button><button class="danger" id="ia2">Effacer l'historique</button></div></div>
 <div class="card"><b>📖 Aide et règles</b><div class="row"><button class="sec" id="lh">Aide</button><button class="sec" id="lr">Règles automatiques</button></div></div>
 <h3 style="margin:18px 4px 4px">Paramètres généraux</h3>`);
 const eng=async()=>{const s=await engStatus();let d='';try{const h=JSON.parse(localStorage.getItem('sc_eng')||'{}'),ds=Object.values(h).map(x=>x.date).filter(Boolean).sort();if(ds.length)d=' · installé le '+ds[ds.length-1]}catch(e){}
  const pill=v=>`<span class="pill ${v==='ok'?'ok':v==='partiel'?'mid':'no'}">${v==='ok'?'installé':v}</span>`;const o=$('#ocr7');if(o)o.innerHTML=`OCR (Tesseract, français) ${pill(s.ocr)}<br>Lecture PDF (PDF.js) ${pill(s.pdf)}<small>${esc(d)}</small>`;return s};
 eng().then(async s=>{let q='';try{const e=await navigator.storage.estimate();q=Math.round((e.usage||0)/1e6)+' Mo utilisés sur '+Math.round((e.quota||0)/1e6)+' Mo'}catch(x){}
  const ex=SET.lastExport,ago=ex?-days(ex):null,rows=[[true,'Coffre chiffré (AES-256-GCM) · fichiers : '+SET.mode],[!!ex&&ago<=60,'Dernière sauvegarde : '+(ex?(ago===0?'aujourd\'hui':'il y a '+ago+' j'):'jamais — pensez à exporter')],[!!(navigator.serviceWorker&&navigator.serviceWorker.controller),'Mode hors ligne (service worker)'],[null,'Données : '+RECS.length+' papier(s) · '+txs().length+' opération(s) · '+recList().length+' charge(s) fixe(s)'],[null,'Stockage : '+(q||'inconnu')],[s.ocr==='ok','OCR : '+s.ocr],[s.pdf==='ok','Lecture PDF : '+s.pdf],[true,'Assistant intégré : actif']];
  const e=$('#st7');if(e)e.innerHTML=rows.map(([ok,t])=>`<div>${ok===null?'ℹ️':ok?'✅':'⚠️'} ${esc(t)}</div>`).join('')}).catch(()=>{});
 const u=$('#ocru');if(u)u.onclick=async()=>{if(!confirm('Désinstaller OCR et lecture PDF ? Vous pourrez les réinstaller à tout moment. Vos papiers ne sont pas touchés.'))return;try{await caches.delete('souscle-engines');localStorage.removeItem('sc_eng')}catch(e){}toast('Moteurs désinstallés');vSet()};
 const t=$('#ocrt');if(t)t.onclick=async()=>{t.disabled=true;try{await diagEngines(L=>{const r=$('#ocrr');if(r)r.innerHTML=L.map(esc).map(x=>'<div>'+x+'</div>').join('')})}catch(e){toast(errMsg(e))}t.disabled=false};
 const a1=$('#ia1');if(a1)a1.onclick=()=>{tab='chats';render()};
 const a2=$('#ia2');if(a2)a2.onclick=async()=>{if(!confirm('Effacer toutes les conversations enregistrées ?'))return;for(const c of ENT.filter(e=>e.kind==='chat'))await delEnt(c.id);toast('Historique effacé');vSet()};
 const h=$('#lh');if(h)h.onclick=()=>{tab='help';render()};const r=$('#lr');if(r)r.onclick=()=>{tab='rules';render()}};
/* ---------- navigation ---------- */
const MAINT=[['home','🏠','Accueil'],['budget','💶','Budget'],['ia','🤖','Assistant'],['fam','👨‍👩‍👧','Famille'],['set','⚙️','Réglages']],MAINK=MAINT.map(x=>x[0]);
function parentTab(){if(MAINK.includes(tab))return tab;if(tab==='ops')return'budget';if(tab==='chats')return'ia';if(tab==='ent'){const k=EV.kind;if(k==='wish'||k==='occ')return'fam';if(k==='rec'||k==='tx')return'budget';if(k==='chat')return'ia'}if(tab==='help'||tab==='rules')return'set';return'home'}
function goBack(){if(tab==='ent'&&EV.edit!==null){EV.edit=null;return render()}if(tab==='add'){tab=(view&&view.ret)||'home';view=null}else tab=parentTab()===tab?'home':parentTab();EV.edit=null;render();scrollTo(0,0)}
const _lock7=lock;lock=()=>{CH={id:null,msgs:[]};FS={who:'Tous'};LST={title:'',ico:'',cats:[],q:'',pour:''};_lock7()};
render=()=>{const a=$('#app');if(!db){a.innerHTML='<main><div class="card"><div class="spin" style="border-color:#8884;border-top-color:#2457a6"></div></div></main>';return}
 if(!KEY){stopCam();closeSheet();return renderLock(a)}
 const cur=parentTab();
 a.innerHTML=`<header><div class="brand"><img src="icon.svg" alt=""><b>Sous Clé</b></div><button class="ghost" id="lk" aria-label="Verrouiller">🔒 Verrouiller</button></header><main id="m"></main><nav aria-label="Navigation">${MAINT.map(([k,i,l])=>`<button data-t="${k}" class="${cur===k?'on':''}" ${cur===k?'aria-current="page"':''}><i>${i}</i>${l}</button>`).join('')}</nav>${['home','budget','ops'].includes(tab)?'<button class="fabf" id="fabf" aria-label="Noter une dépense">＋</button>':''}`;
 $('#lk').onclick=lock;a.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{if(tab==='scan')stopCam();tab=b.dataset.t;view=null;EV.edit=null;render();scrollTo(0,0)});const fb=$('#fabf');if(fb)fb.onclick=openSheet;
 try{const V={home:vTiles,budget:vBudgetHome,ops:vBudget,ia:vIA,chats:vChats,fam:vFam,set:vSet,list:vList,docs:vDocs,add:()=>vForm(view&&view.rec),scan:vScan,biens:vBiens,dos:vDossier,ent:()=>vEnt(EV.kind),cal:vCal,rules:vRules,veh:vVeh,synth:vHome,help:()=>{$('#m').innerHTML=HELP+'<button class="sec" id="rf3">🔄 Actualiser l\'application</button>';const r3=$('#rf3');if(r3)r3.onclick=refreshApp}}[tab];
  if(!V)throw new Error('Écran inconnu : '+tab);V();
  if(!MAINK.includes(tab)){$('#m').insertAdjacentHTML('afterbegin','<button class="ghost" id="bk">← Retour</button>');const bk=$('#bk');if(bk)bk.onclick=goBack}}
 catch(e){plog('render-fail',errMsg(e));const html=`<div class="card"><h3>Cet écran n'a pas pu s'afficher</h3><p class="muted">${esc(errMsg(e))}</p><button id="rt">Retour à l'accueil</button><button class="sec" id="rf4">🔄 Actualiser l'application</button></div>`,m=$('#m');if(m)m.innerHTML=html;const b=$('#rt');if(b)b.onclick=()=>{tab='home';view=null;EV.edit=null;render()};const r4=$('#rf4');if(r4)r4.onclick=refreshApp}
 try{const lk=$('#lk');if(lk&&lk.parentNode&&lk.parentNode.insertBefore&&!(lk.dataset&&lk.dataset.dec)){lk.dataset.dec='1';const w=document.createElement('div');w.className='hbtns';
  const mk=(id,t,l,f)=>{const b=document.createElement('button');b.className='ghost';b.id=id;b.textContent=t;b.setAttribute('aria-label',l);b.onclick=f;return b};
  lk.parentNode.insertBefore(w,lk);w.append(mk('hs','🔍','Rechercher',openSearch),mk('hp','👁️','Masquer les montants',togglePriv),lk);lk.textContent='🔒';maskAmounts(document.getElementById('app'))}}catch(e){plog('hdr-fail',errMsg(e))}
 if(KEY&&SET&&!SET.onboarded&&!WZ_SHOWN){WZ_SHOWN=true;wizard()}};
const _rl7=renderLock;
renderLock=async a=>{await _rl7(a);try{a.querySelectorAll('small').forEach(s=>{if(/^Sous Clé \d/.test(s.textContent))s.textContent='Sous Clé '+APPV7})}catch(e){}};
