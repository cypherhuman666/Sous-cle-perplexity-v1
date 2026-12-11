"use strict";
/* ===== Sous Clé 1.4 (mise à jour à ajouter par-dessus la 1.3) : revue des opérations, récurrences détectées,
   recherche partout, apparence, confidentialité. Ce fichier est autonome : il injecte son propre style. ===== */
const APPV4='1.4.0';
(function(){const st=document.createElement('style');st.textContent=`
html[data-theme=light]{--bg:#f4f6fa;--card:#fff;--tx:#18212d;--mu:#667386;--pr:#2457a6;--pr2:#e8eefb;--bd:#dde3ec;--rd:#c0332b;--or:#b8650a;--gr:#1d7a3e;--sh:0 1px 2px #0001,0 4px 14px #0001}
html[data-theme=dark]{--bg:#10151c;--card:#1a212b;--tx:#e8edf3;--mu:#98a4b4;--pr:#6b9bf0;--pr2:#223049;--bd:#2c3644;--rd:#ff6b61;--or:#f0a64a;--gr:#58c97f;--sh:0 1px 2px #0006}
body{font-size:calc(16px*var(--fs,1))}
.greet{margin:6px 2px 2px}.greet h2{margin:0}
.strip{display:flex;gap:8px;overflow-x:auto;padding:6px 0;scrollbar-width:none}
.mini{flex:0 0 150px;background:var(--card);border:1px solid var(--bd);border-radius:14px;padding:10px;display:flex;flex-direction:column;gap:3px;cursor:pointer;box-shadow:var(--sh);font-size:14px}
.mini span{font-size:22px}.mini b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dayh{display:flex;justify-content:space-between;margin:14px 4px 4px;color:var(--mu);font-size:13px;font-weight:600;text-transform:capitalize}
.card.tx{display:flex;align-items:center;gap:10px;padding:10px 12px;margin:4px 0}.tx .ti{font-size:22px}.tx .tl{flex:1;min-width:0}
.tx .tl b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hbtns{display:flex;gap:0;align-items:center}.hbtns .ghost{padding:8px;font-size:18px}
.chips.wrap{flex-wrap:wrap;overflow:visible}.sheet.top{align-items:flex-start}.sheet.top .panel{border-radius:0 0 22px 22px;max-height:90vh}
body.priv [data-m]{filter:blur(7px);user-select:none}
.sw{display:inline-block;width:36px;height:36px;border-radius:50%;margin:4px;border:3px solid transparent;padding:0;min-height:0}.sw.on{border-color:var(--tx)}
.hero .big{font-variant-numeric:tabular-nums}
`;document.head.appendChild(st)})();
const CE={'Identité':'🪪','Paie':'💼','Garantie':'🛡️','Contrat':'📝','Assurance':'☂️','Véhicule':'🚗','Logement':'🏠','Santé':'⚕️','Impôts':'🏛️','Facture':'🧾','Autre':'📄'};
const STOPW=new Set(['carte','paiement','virement','prelevement','prlv','achat','facture','sepa','cb','retrait','vir','par','pour','sur','avec','dans','date']);
/* apparence et confidentialité (stockées hors coffre : aucune donnée sensible) */
const UI=(()=>{const d={theme:'auto',accent:'',fs:100,priv:false};try{return Object.assign(d,JSON.parse(localStorage.getItem('sc_ui')||'{}'))}catch(e){return d}})();
function saveUI(){try{localStorage.setItem('sc_ui',JSON.stringify(UI))}catch(e){}}
function applyUI(){try{const h=document.documentElement,st=h.style;h.dataset.theme=UI.theme;if(st.setProperty){if(UI.accent){st.setProperty('--pr',UI.accent);st.setProperty('--pr2','color-mix(in srgb,'+UI.accent+' 16%,var(--card))')}else{st.removeProperty('--pr');st.removeProperty('--pr2')}st.setProperty('--fs',String(UI.fs/100))}
 if(document.body&&document.body.classList)document.body.classList.toggle('priv',!!UI.priv)}catch(e){}}
applyUI();
let _mk=false;
function maskAmounts(root){if(!UI.priv||_mk||typeof NodeFilter==='undefined'||!document.createTreeWalker||!root)return;_mk=true;
 try{const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),L=[],re=/(-?\d[\d\s\u00a0\u202f]*(?:[.,]\d+)?\s?€)/;let n;
  while(n=w.nextNode()){const p=n.parentElement;if(re.test(n.nodeValue)&&p&&!p.closest('[data-m],textarea,input,script,style,#sh'))L.push(n)}
  for(const n of L){const f=document.createDocumentFragment();n.nodeValue.split(re).forEach((s,i)=>{if(!s)return;if(i%2){const sp=document.createElement('span');sp.dataset.m='1';sp.textContent=s;f.appendChild(sp)}else f.appendChild(document.createTextNode(s))});n.replaceWith(f)}}catch(e){}_mk=false}
function decorateDocs(){try{document.querySelectorAll('#l .card[data-id]').forEach(c=>{if(c.dataset.ce||c.classList.contains('tx'))return;const b=c.querySelector('b'),t=c.querySelector('.tag');if(!b||!t)return;c.dataset.ce='1';b.textContent=(CE[t.textContent]||'📄')+' '+b.textContent})}catch(e){}}
try{if(typeof MutationObserver!=='undefined'){let q=0;new MutationObserver(()=>{if(q)return;q=requestAnimationFrame(()=>{q=0;decorateDocs();if(UI.priv)maskAmounts(document.getElementById('app'))})}).observe(document.getElementById('app')||document.body,{childList:true,subtree:true})}}catch(e){}
function togglePriv(){UI.priv=!UI.priv;saveUI();applyUI();if(UI.priv)maskAmounts(document.getElementById('app'));toast(UI.priv?'Montants masqués':'Montants visibles')}
/* utilitaires */
const kw=l=>(SC.norm(l).split(/[^a-z]+/).filter(w=>w.length>=4&&!STOPW.has(w))[0])||'';
const recKey=l=>SC.norm(l).replace(/[0-9]+/g,'').replace(/\s+/g,' ').trim().slice(0,20);
const dayLabel=d=>{const t=today();if(d===t)return'Aujourd\'hui';if(d===SC.addDays(t,-1))return'Hier';try{return new Date(d+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'})}catch(e){return d}};
const entText=e=>SC.norm(Object.entries(e).filter(([k])=>!['valeur','id','kind','maj','done','recId'].includes(k)).map(([,v])=>v).join(' '));
/* revue des opérations (Copilot, Monarch) : un tap par opération, l'app apprend */
function openReview(){const L=txs().filter(e=>e.cat==='Autre'&&num(e.montant)<0).sort((a,b)=>b.date.localeCompare(a.date));if(!L.length)return toast('Rien à catégoriser 🎉');
 closeSheet();let i=0,done=0;const s=document.createElement('div');s.id='sh';s.className='sheet';document.body.appendChild(s);
 const skip=()=>{do{i++}while(i<L.length&&L[i].cat!=='Autre')};
 const draw=()=>{if(i>=L.length){s.innerHTML=`<div class="back"></div><div class="panel"><div class="empty"><b>🎉</b>Terminé : ${done} opération(s) classée(s).</div><button id="rvx">Fermer</button></div>`;$('#rvx').onclick=()=>{closeSheet();render()};return}
  const e=L[i],k=kw(e.lib);
  s.innerHTML=`<div class="back"></div><div class="panel"><small class="muted">${i+1} / ${L.length}</small><div class="bar"><div class="fill" style="width:${Math.round(i/L.length*100)}%"></div></div><div class="amt" style="font-size:38px">${eur(e.montant)}</div><p style="text-align:center"><b>${esc(e.lib)}</b><br><small class="muted">${esc(e.date)}</small></p>
  <div class="chips wrap">${BCATS.filter(c=>c!=='Revenus'&&c!=='Autre').map(c=>`<button data-c="${esc(c)}">${EMO[c]} ${esc(c)}</button>`).join('')}</div>${k?`<label><input type="checkbox" id="rvr" checked> Toujours classer « ${esc(k)} » ainsi</label>`:''}<div class="row"><button class="sec" id="rvs">Passer</button><button class="sec" id="rvx">Fermer</button></div></div>`;
  s.querySelectorAll('[data-c]').forEach(b=>b.onclick=async()=>{const c=b.dataset.c,rule=k&&$('#rvr')&&$('#rvr').checked;buzz(10);
   try{e.cat=c;await saveEnt(e);done++;if(rule){SET.brules=[...(SET.brules||[]).filter(r=>r.mot!==k),{mot:k,cat:c}];await saveSettings();for(const o of L)if(o!==e&&o.cat==='Autre'&&SC.norm(o.lib).includes(k)){o.cat=c;await saveEnt(o);done++}}}catch(x){toast(x.message)}skip();draw()});
  $('#rvs').onclick=()=>{skip();draw()};$('#rvx').onclick=()=>{closeSheet();render()}};
 draw()}
/* récurrences détectées (Monarch, Copilot) */
function detectRec(){const g={};txs().filter(e=>num(e.montant)<0&&!e.recId).forEach(e=>{const k=recKey(e.lib);if(k.length>=3)(g[k]=g[k]||[]).push(e)});const have=new Set(ENT.filter(e=>e.kind==='rec').map(e=>recKey(e.lib))),out=[];
 for(const[k,L]of Object.entries(g)){if(have.has(k)||L.length<3)continue;if(new Set(L.map(e=>e.date.slice(0,7))).size<3)continue;const am=L.map(e=>-num(e.montant)),avg=am.reduce((a,b)=>a+b,0)/am.length;
  if(!(avg>0)||!am.every(a=>Math.abs(a-avg)/avg<=.1))continue;const dd=L.map(e=>+e.date.slice(8,10)),day=Math.round(dd.reduce((a,b)=>a+b,0)/dd.length);if(!dd.every(d=>Math.abs(d-day)<=4))continue;
  out.push({key:k,lib:L[0].lib,montant:avg,cat:L[0].cat||'Autre',jour:day})}return out.slice(0,5)}
async function createRec(r){const done=[...new Set(txs().filter(e=>recKey(e.lib)===r.key).map(e=>e.date.slice(0,7)))].sort();
 await saveEnt({id:uid(),kind:'rec',lib:r.lib,montant:(-r.montant).toFixed(2),cat:r.cat,jour:String(r.jour),since:done[0]+'-01',done});toast('Récurrence créée ✓')}
/* budget : navigation mensuelle, liste par jour, suggestions */
const _vB5=vBudget;
vBudget=()=>{_vB5();const m=$('#m'),mo=$('#mo');
 if(mo)mo.insertAdjacentHTML('beforebegin','<div class="row"><button class="sec" id="mp">‹ Précédent</button><button class="sec" id="mn">Suivant ›</button></div>');
 const shift=n=>{BV.m=SC.addMonths(BV.m+'-01',n).slice(0,7);vBudget()};if($('#mp'))$('#mp').onclick=()=>shift(-1);if($('#mn'))$('#mn').onclick=()=>shift(1);
 const toRev=txs().filter(e=>e.cat==='Autre'&&num(e.montant)<0).length,rec=detectRec();let html='';
 if(toRev)html+=`<div class="card"><b>🧐 ${toRev} opération(s) à catégoriser</b><p class="muted"><small>Un tap par opération. Sous Clé retient vos choix et classe les suivantes tout seul.</small></p><button id="rv">Commencer</button></div>`;
 if(rec.length)html+=`<div class="card"><b>🔁 Récurrences détectées</b>${rec.map((r,i)=>`<div class="row" style="align-items:center"><span>${esc(r.lib)}<br><small class="muted">${eur(r.montant)} vers le ${r.jour}</small></span><button class="sec" data-rc="${i}" style="flex:0 0 90px">Créer</button></div>`).join('')}</div>`;
 const c0=m.querySelectorAll('.card')[0];if(c0&&html)c0.insertAdjacentHTML('afterend',html);
 if($('#rv'))$('#rv').onclick=openReview;m.querySelectorAll('[data-rc]').forEach(b=>b.onclick=async()=>{try{await createRec(rec[+b.dataset.rc]);vBudget()}catch(e){toast(e.message)}});
 const list=m.querySelector('.list');if(list){const L=txs().filter(e=>(e.date||'').startsWith(BV.m)),by={};L.forEach(e=>(by[e.date]=by[e.date]||[]).push(e));
  list.innerHTML=Object.keys(by).sort().reverse().map(d=>{const tot=by[d].reduce((a,e)=>a+num(e.montant),0);return`<div class="dayh"><span>${esc(dayLabel(d))}</span><span>${eur(tot)}</span></div>`+by[d].map(e=>`<div class="card tx" data-id="${esc(e.id)}"><span class="ti">${EMO[e.cat]||'✨'}</span><span class="tl"><b>${esc(e.lib)}</b><small class="muted">${esc(e.cat)}</small></span><span class="${num(e.montant)<0?'':'ok'}">${eur(e.montant)}</span></div>`).join('')}).join('')||emptyH('💶','Aucune opération ce mois-ci. Touchez ＋ pour en ajouter.');
  list.querySelectorAll('.card').forEach(c=>c.onclick=()=>{EV={kind:'tx',edit:c.dataset.id};tab='ent';render()})}};
/* papiers : échéances proches et filtres par catégorie */
const _vD6=vDocs;
vDocs=()=>{_vD6();const q=$('#q');if(!q)return;const soon=RECS.filter(r=>r.echeance&&days(r.echeance)<=60&&days(r.echeance)>=-30).sort((a,b)=>a.echeance.localeCompare(b.echeance)).slice(0,8),cats=[...new Set(RECS.map(r=>r.cat))];
 q.insertAdjacentHTML('afterend',(soon.length?`<div class="strip">${soon.map(r=>{const j=days(r.echeance);return`<div class="mini" data-id="${esc(r.id)}"><span>${CE[r.cat]||'📄'}</span><b>${esc(r.titre)}</b><small class="${j<0?'late':j<=14?'soon':'muted'}">${j<0?'dépassé':j===0?'aujourd\'hui':'dans '+j+' j'}</small></div>`}).join('')}</div>`:'')+(cats.length>1?`<div class="chips" id="cchips"><button data-cc="" class="on">Tout</button>${cats.map(c=>`<button data-cc="${esc(c)}">${CE[c]||'📄'} ${esc(c)}</button>`).join('')}</div>`:''));
 $('#m').querySelectorAll('.mini').forEach(c=>c.onclick=()=>{view={rec:RECS.find(r=>r.id===c.dataset.id)};tab='add';render()});
 const cc=$('#m').querySelectorAll('[data-cc]');cc.forEach(b=>b.onclick=()=>{cc.forEach(x=>x.classList.toggle('on',x===b));const f=$('#fc');f.value=b.dataset.cc;f.dispatchEvent(new Event('change'))})};
/* recherche partout */
function openSearch(){closeSheet();const s=document.createElement('div');s.id='sh';s.className='sheet top';
 s.innerHTML='<div class="back"></div><div class="panel"><input id="gs" type="search" placeholder="🔎 Papiers, opérations, véhicules, objets…" autocomplete="off"><div id="gsr" class="list"></div></div>';document.body.appendChild(s);
 s.querySelector('.back').onclick=closeSheet;const inp=$('#gs');if(inp.focus)inp.focus();let tm=0;
 const go=async()=>{const q=inp.value,T_=SC.tok(q),out=$('#gsr');if(!T_.length){out.innerHTML='';return}
  const d=(await searchQ(q,{})).slice(0,6),o=ENT.filter(e=>e.kind!=='tx'&&e.kind!=='rec'&&T_.every(t=>entText(e).includes(t))).slice(0,6),x=txs().filter(e=>T_.every(t=>entText(e).includes(t))).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,8);
  out.innerHTML=d.map(r=>`<div class="card" data-d="${esc(r.id)}">${CE[r.cat]||'📄'} <b>${esc(r.titre)}</b><br><small class="muted">${esc(r.cat)} · ${esc(r.date||'')}</small></div>`).join('')
   +o.map(e=>`<div class="card" data-e="${esc(e.id)}" data-k="${esc(e.kind)}">${KINDS[e.kind].ico} <b>${esc(e.nom||e.bien||e.qui||e.lib||'')}</b><br><small class="muted">${esc(KINDS[e.kind].nom)}</small></div>`).join('')
   +x.map(e=>`<div class="card" data-e="${esc(e.id)}" data-k="tx">${EMO[e.cat]||'💶'} <b>${esc(e.lib)}</b> <span>${eur(e.montant)}</span><br><small class="muted">${esc(e.date)} · ${esc(e.cat)}</small></div>`).join('')||emptyH('🔎','Aucun résultat.');
  out.querySelectorAll('[data-d]').forEach(c=>c.onclick=()=>{view={rec:RECS.find(r=>r.id===c.dataset.d)};closeSheet();tab='add';render()});
  out.querySelectorAll('[data-e]').forEach(c=>c.onclick=()=>{EV={kind:c.dataset.k,edit:c.dataset.e};closeSheet();tab='ent';render()})};
 inp.oninput=()=>{clearTimeout(tm);tm=setTimeout(go,150)}}
/* accueil : salutation et raccourcis */
const _vH7=vHome;
vHome=()=>{_vH7();const n=new Date(),h=n.getHours(),g=h<6?'Bonne nuit':h<12?'Bonjour':h<18?'Bon après-midi':'Bonsoir';let dt='';try{dt=n.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'})}catch(e){}
 $('#m').insertAdjacentHTML('afterbegin',`<div class="greet"><h2>${g} ${esc(SET.persons[0]||'')} 👋</h2><small class="muted">${esc(dt)}</small></div><div class="chips" id="qa"><button data-qa="spend">➕ Dépense</button><button data-qa="scan">📷 Scanner</button><button data-qa="search">🔍 Rechercher</button><button data-qa="rev">🧐 À catégoriser</button><button data-qa="agenda">📆 Agenda</button></div>`);
 $('#m').querySelectorAll('[data-qa]').forEach(b=>b.onclick=()=>{const k=b.dataset.qa;if(k==='spend')return openSheet();if(k==='search')return openSearch();if(k==='rev')return openReview();if(k==='scan')tab='scan';if(k==='agenda')tab='cal';render()})};
/* en-tête : recherche, masquer les montants */
const _r5=render;
render=()=>{_r5();try{if(!KEY)return;const lk=$('#lk');if(!lk||!lk.parentNode||!lk.parentNode.insertBefore||(lk.dataset&&lk.dataset.dec))return;lk.dataset.dec='1';const w=document.createElement('div');w.className='hbtns';
 const mk=(id,t,l,f)=>{const b=document.createElement('button');b.className='ghost';b.id=id;b.textContent=t;b.setAttribute('aria-label',l);b.onclick=f;return b};
 lk.parentNode.insertBefore(w,lk);w.append(mk('hs','🔍','Rechercher',openSearch),mk('hp','👁️','Masquer les montants',togglePriv),lk);lk.textContent='🔒';maskAmounts(document.getElementById('app'))}catch(e){plog('hdr-fail',e.message)}};
/* numéro de version sur l'écran de déverrouillage */
const _rl5=renderLock;
renderLock=async a=>{await _rl5(a);try{a.querySelectorAll('small').forEach(s=>{if(/^Sous Clé \d/.test(s.textContent))s.textContent='Sous Clé '+APPV4})}catch(e){}};
/* réglages : apparence */
const _vS7=vSet;
vSet=()=>{_vS7();const AC=['','#2e9e5b','#8e5bd0','#e07a1f','#d6478f','#13a3b5'];
 $('#m').insertAdjacentHTML('afterbegin',`<div class="card"><b>🎨 Apparence</b><label>Thème<select id="ui_t"><option value="auto">Automatique</option><option value="light">Clair</option><option value="dark">Sombre</option></select></label>
 <label>Couleur</label><div>${AC.map(c=>`<button class="sw ${UI.accent===c?'on':''}" data-ac="${c}" style="background:${c||'#2457a6'}" aria-label="Couleur"></button>`).join('')}</div>
 <label>Taille du texte : <span id="ui_fv">${UI.fs}</span> %<input id="ui_f" type="range" min="90" max="130" step="5" value="${UI.fs}"></label>
 <label><input type="checkbox" id="ui_p" ${UI.priv?'checked':''}> Masquer les montants (œil en haut)</label></div>`);
 const t=$('#ui_t');if(t){t.value=UI.theme;t.onchange=()=>{UI.theme=t.value;saveUI();applyUI()}}
 $('#m').querySelectorAll('[data-ac]').forEach(b=>b.onclick=()=>{UI.accent=b.dataset.ac;saveUI();applyUI();vSet()});
 const f=$('#ui_f');if(f)f.oninput=()=>{UI.fs=+f.value;$('#ui_fv').textContent=UI.fs;saveUI();applyUI()};
 const p=$('#ui_p');if(p)p.onchange=()=>{UI.priv=p.checked;saveUI();applyUI();if(UI.priv)maskAmounts(document.getElementById('app'))}};
