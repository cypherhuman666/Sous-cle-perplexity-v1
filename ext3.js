"use strict";
/* ===== Sous Clé 1.2 : saisie en 3 secondes, un chiffre qui rassure, un accueil agréable ===== */
const APPV2='1.2.0';
const EMO={Courses:'🛒',Logement:'🏠',Transport:'🚗',Santé:'💊',Loisirs:'🎬',Abonnements:'🔁',Impôts:'🏛️',Enfants:'🧒',Épargne:'🐷',Revenus:'💰',Autre:'✨'};
const PAL=['#2457a6','#e07a1f','#2e9e5b','#c0392b','#8e5bd0','#13a3b5','#d4a017','#7a8699','#d6478f','#5b8c2a','#a0522d'];
const sumO=o=>Object.values(o).reduce((a,b)=>a+b,0),buzz=n=>{try{navigator.vibrate&&navigator.vibrate(n)}catch(e){}};
function toastU(msg,label,fn){const t=document.createElement('div');t.className='toast';t.append(msg+' ');const b=document.createElement('button');b.className='ghost';b.textContent=label;b.style.color='inherit';b.style.textDecoration='underline';
 b.onclick=async()=>{t.remove();try{await fn()}catch(e){}};t.append(b);document.body.appendChild(t);setTimeout(()=>t.remove(),5000)}
const txs=()=>ENT.filter(e=>e.kind==='tx');
function spendBy(m,maxDay){const o={};txs().filter(e=>(e.date||'').startsWith(m)&&num(e.montant)<0&&(!maxDay||+e.date.slice(8,10)<=maxDay)).forEach(e=>{const c=e.cat||'Autre';o[c]=(o[c]||0)-num(e.montant)});return o}
/* récurrentes (Cashew) */
KINDS.rec={ico:'🔄',nom:'Opérations récurrentes',def:()=>({cat:'Logement',jour:'1',since:today()}),
 f:[['lib','Libellé *','text'],['montant','Montant € * (négatif = dépense)','number'],['cat','Catégorie','select',BCATS],['jour','Jour du mois (1-31) *','number']],
 row:e=>`<div class="card" data-id="${esc(e.id)}"><b>${EMO[e.cat]||'✨'} ${esc(e.lib)}</b><br><small>${eur(e.montant)} le ${esc(e.jour)} de chaque mois</small></div>`,
 sum:()=>`<div class="card"><small>Ces opérations se créent toutes seules chaque mois, à l'ouverture de l'app.</small></div>`,sort:(a,b)=>(a.lib||'').localeCompare(b.lib||'')};
PLUS.splice(3,0,['ent:rec','🔄','Récurrentes']);
async function genRec(){const R=ENT.filter(e=>e.kind==='rec');if(!R.length)return;const t=today(),out=[],upd=[];
 for(const r of R){const done=new Set(r.done||[]);let[y,mo]=(r.since||t).slice(0,7).split('-').map(Number),ch=false;const cur=t.slice(0,7);
  for(let k=0;k<600;k++){const key=y+'-'+String(mo).padStart(2,'0');if(key>cur)break;const dim=new Date(y,mo,0).getDate(),d=key+'-'+String(Math.min(Math.max(1,num(r.jour)),dim)).padStart(2,'0');
   if(d<=t&&!done.has(key)){out.push({id:uid(),kind:'tx',date:d,lib:r.lib,montant:String(r.montant),cat:r.cat,recId:r.id});done.add(key);ch=true}if(++mo>12){mo=1;y++}}
  if(ch)upd.push({...r,done:[...done]})}
 if(out.length){await saveEntBulk(out);for(const u of upd)await saveEnt(u);toast(out.length+' opération(s) récurrente(s) ajoutée(s)')}}
const _la4=loadAll;loadAll=async()=>{await _la4();genRec().catch(()=>plog('rec-fail'))};
/* saisie rapide : feuille avec pavé numérique */
let QA=null;
function closeSheet(){const s=$('#sh');if(s)s.remove()}
function openSheet(){closeSheet();const rec={};txs().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,80).forEach(e=>{const k=e.lib;if(!k)return;(rec[k]=rec[k]||{n:0,cat:e.cat,sg:num(e.montant)<0?-1:1}).n++});
 const recents=Object.entries(rec).sort((a,b)=>b[1].n-a[1].n).slice(0,8);QA={sg:-1,amt:'',cat:'Courses',lib:'',date:today()};
 const s=document.createElement('div');s.id='sh';s.className='sheet';
 s.innerHTML=`<div class="back"></div><div class="panel" role="dialog" aria-label="Ajout rapide"><div class="seg"><button data-s="-1" class="on">Dépense</button><button data-s="1">Revenu</button><button data-s="p">📄 Papier</button><button data-s="c">📷 Scan</button></div>
 <div class="amt"><span id="sg">−</span><span id="av">0</span> €</div><div class="chips" id="cc">${BCATS.filter(c=>c!=='Revenus').map(c=>`<button data-c="${esc(c)}" class="${c===QA.cat?'on':''}">${EMO[c]} ${esc(c)}</button>`).join('')}</div>
 ${recents.length?`<div class="chips" id="rc">${recents.map(([l])=>`<button data-l="${esc(l)}">${esc(l.slice(0,22))}</button>`).join('')}</div>`:''}
 <input id="ql" placeholder="Libellé (facultatif)" maxlength="120" autocomplete="off"><div class="chips" id="dc"><button data-d="0" class="on">Aujourd'hui</button><button data-d="-1">Hier</button><button data-d="x">📅 Autre date</button></div><input type="date" id="qd" class="hidden">
 <div class="pad">${['1','2','3','4','5','6','7','8','9',',','0','⌫'].map(k=>`<button data-k="${k}">${k}</button>`).join('')}</div><button id="qs" disabled>Enregistrer</button></div>`;
 document.body.appendChild(s);
 const upd=()=>{$('#av').textContent=(QA.amt||'0');$('#sg').textContent=QA.sg<0?'−':'+';$('#qs').disabled=!(parseFloat(QA.amt.replace(',','.'))>0)};
 s.querySelector('.back').onclick=closeSheet;
 s.querySelectorAll('.seg button').forEach(b=>b.onclick=()=>{const v=b.dataset.s;if(v==='p'){closeSheet();tab='add';view=null;render();return}if(v==='c'){closeSheet();tab='scan';render();return}
  QA.sg=+v;s.querySelectorAll('.seg button').forEach(x=>x.classList.toggle('on',x===b));$('#cc').style.display=QA.sg<0?'flex':'none';upd()});
 s.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{QA.cat=b.dataset.c;s.querySelectorAll('[data-c]').forEach(x=>x.classList.toggle('on',x===b));buzz(8)});
 s.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>{const l=b.dataset.l;$('#ql').value=l;QA.lib=l;const r=rec[l];if(r){QA.sg=r.sg;s.querySelectorAll('.seg button').forEach(x=>x.classList.toggle('on',x.dataset.s===String(r.sg)));$('#cc').style.display=QA.sg<0?'flex':'none';if(r.sg<0){QA.cat=r.cat;s.querySelectorAll('[data-c]').forEach(x=>x.classList.toggle('on',x.dataset.c===r.cat))}}upd();buzz(8)});
 $('#ql').oninput=e=>{QA.lib=e.target.value;const c=bcatOf(QA.lib,QA.sg);if(QA.sg<0&&c!=='Autre'&&c!=='Revenus'){QA.cat=c;s.querySelectorAll('[data-c]').forEach(x=>x.classList.toggle('on',x.dataset.c===c))}};
 s.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{const v=b.dataset.d;s.querySelectorAll('[data-d]').forEach(x=>x.classList.toggle('on',x===b));if(v==='x'){$('#qd').classList.remove('hidden');$('#qd').value=QA.date;$('#qd').focus()}else{$('#qd').classList.add('hidden');QA.date=SC.addDays(today(),+v)}});
 $('#qd').onchange=e=>{if(e.target.value)QA.date=e.target.value};
 s.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{const k=b.dataset.k;buzz(5);
  if(k==='⌫')QA.amt=QA.amt.slice(0,-1);else if(k===','){if(!QA.amt.includes(','))QA.amt=(QA.amt||'0')+','}else{const[i,d]=QA.amt.split(',');if(d!==undefined?d.length<2:i.length<7)QA.amt+=k}upd()});
 $('#qs').onclick=async()=>{const v=parseFloat(QA.amt.replace(',','.'));if(!(v>0))return;const cat=QA.sg>0?'Revenus':QA.cat,e={id:uid(),kind:'tx',date:QA.date,lib:(QA.lib||'').trim()||cat,montant:(QA.sg*v).toFixed(2),cat};
  try{await saveEnt(e);buzz(15);closeSheet();toastU((QA.sg<0?'Dépense':'Revenu')+' '+eur(v)+' ajouté ✓','Annuler',async()=>{await delEnt(e.id);render()});if(['home','budget'].includes(tab))render()}catch(x){toast(x.message)}};
 upd()}
/* graphiques SVG légers */
function donut(by){const tot=sumO(by);if(!tot)return'';let off=25;const E=Object.entries(by).sort((a,b)=>b[1]-a[1]);
 const arcs=E.map(([c,v],i)=>{const p=v/tot*100,s=`<circle r="15.9155" cx="21" cy="21" fill="none" stroke="${PAL[i%PAL.length]}" stroke-width="6" stroke-dasharray="${p.toFixed(2)} ${(100-p).toFixed(2)}" stroke-dashoffset="${off.toFixed(2)}"/>`;off-=p;return s}).join('');
 return`<div class="row" style="align-items:center"><svg viewBox="0 0 42 42" width="132" height="132" role="img" aria-label="Répartition des dépenses">${arcs}<text x="21" y="22.5" text-anchor="middle" font-size="5" font-weight="700" fill="currentColor">${Math.round(tot)} €</text></svg>
 <div>${E.slice(0,6).map(([c,v],i)=>`<div><span class="dot" style="background:${PAL[i%PAL.length]}"></span>${EMO[c]||''} ${esc(c)} <small>${eur(v)}</small></div>`).join('')}</div></div>`}
function bars6(){const t=today(),ms=[];for(let i=5;i>=0;i--)ms.push(SC.addMonths(t.slice(0,7)+'-01',-i).slice(0,7));const v=ms.map(m=>sumO(spendBy(m))),mx=Math.max(...v,1);
 return`<svg viewBox="0 0 120 54" width="100%" role="img" aria-label="Dépenses des 6 derniers mois">${v.map((x,i)=>{const h=x/mx*36;return`<rect x="${i*20+3}" y="${42-h}" width="14" height="${Math.max(h,.5)}" rx="3" fill="${i===5?'var(--pr)':'var(--pr2)'}"/><text x="${i*20+10}" y="51" text-anchor="middle" font-size="5" fill="currentColor">${esc(ms[i].slice(5))}</text>${x?`<text x="${i*20+10}" y="${40-h}" text-anchor="middle" font-size="4.2" fill="currentColor">${Math.round(x)}</text>`:''}`}).join('')}</svg>`}
function insights(){const t=today(),d=+t.slice(8,10),cur=spendBy(t.slice(0,7)),prev=spendBy(SC.addMonths(t,-1).slice(0,7),d),L=[],a=sumO(cur),b=sumO(prev);
 if(a>0&&b>0){const p=Math.round((a-b)/b*100);L.push(p<=0?`📉 ${-p} % de moins que le mois dernier à la même date. Bravo.`:`📈 ${p} % de plus que le mois dernier à la même date.`)}
 let best=null;for(const c of Object.keys(cur)){const df=cur[c]-(prev[c]||0);if(df>20&&(!best||df>best[1]))best=[c,df]}if(best)L.push(`${EMO[best[0]]||'•'} ${best[0]} : +${Math.round(best[1])} € vs. le mois dernier.`);
 const days=new Set(txs().map(e=>e.date));let n=0,k=days.has(t)?t:SC.addDays(t,-1);while(days.has(k)&&n<400){n++;k=SC.addDays(k,-1)}if(n>=2)L.push(`🔥 ${n} jours de suite à jour. Continuez !`);return L.slice(0,3)}
function hero(){const now=new Date(),dim=new Date(now.getFullYear(),now.getMonth()+1,0).getDate(),left=dim-now.getDate()+1,spent=sumO(spendBy(today().slice(0,7))),budget=num(SET.budget)||sumO(SET.envs||{});
 if(!budget)return`<div class="card hero"><small>Pour démarrer : votre budget du mois</small><div class="row"><input id="hb" type="number" inputmode="decimal" placeholder="ex. 2000"><button id="hbs">Valider</button></div><small>Un seul chiffre suffit. Sous Clé calcule ce que vous pouvez dépenser par jour.</small></div>`;
 const rest=budget-spent,per=rest/left,p=Math.max(0,Math.min(100,spent/budget*100));
 return`<div class="card hero"><small>Vous pouvez dépenser aujourd'hui</small><div class="big ${per<0?'late':'ok'}">${eur(Math.max(per,0))}</div><div class="bar"><div class="fill ${spent>budget?'over':''}" style="width:${p}%"></div></div>
 <small>${eur(spent)} dépensés sur ${eur(budget)} · ${left} jour(s) restants${rest<0?' · <span class="late">dépassé de '+eur(-rest)+'</span>':''}</small> <button class="ghost" id="hbe">Modifier</button></div>`}
vHome=()=>{_vHome3();const old=$('#m').innerHTML,A=agenda().map(a=>({...a,j:days(a.date)})).filter(a=>a.j<=14&&a.j>=-90).slice(0,6),E=essentiel(),by=spendBy(today().slice(0,7)),ins=insights(),has=txs().length>0;
 $('#m').innerHTML=hero()+(has?`<div class="card"><b>Ce mois-ci</b>${donut(by)||'<p class="muted">Pas encore de dépense ce mois-ci.</p>'}</div><div class="card"><b>6 derniers mois</b>${bars6()}</div>`:`<div class="card empty"><b>💶</b>Touchez le bouton <b style="display:inline">+</b> pour noter votre première dépense : 3 secondes.</div>`)
 +(ins.length?`<div class="card">${ins.map(esc).join('<br>')}</div>`:'')
 +`<div class="card"><b>🔔 À surveiller</b>${A.map(a=>`<div>${a.ico} ${esc(a.title)}<br><small class="${a.j<0?'late':a.j<=7?'soon':'muted'}">${esc(a.src)} · ${esc(a.date)} · ${a.j<0?'dépassé':a.j===0?'aujourd\'hui':'dans '+a.j+' j'}</small></div>`).join('')||'<p class="ok">Rien d\'urgent. 🎉</p>'}</div>`
 +`<div class="card"><b>Dossier essentiel</b> <span class="pill ${E.pct>=80?'ok':E.pct>=50?'mid':'no'}">${E.pct} %</span><div class="bar"><div class="fill" style="width:${E.pct}%"></div></div><small>${E.miss.length?'Manque : '+E.miss.map(esc).join(', '):'Tout est là.'}</small></div>`
 +`<details class="card"><summary><b>Tous les détails</b></summary>${old}</details>`;
 const sb=async()=>{const v=+$('#hb').value;if(v>0){SET.budget=v;await saveSettings();toast('Budget enregistré ✓');vHome()}};if($('#hbs'))$('#hbs').onclick=sb;
 if($('#hbe'))$('#hbe').onclick=async()=>{const v=prompt('Budget mensuel total (€)',SET.budget||'');if(v!==null&&+v>0){SET.budget=+v;await saveSettings();vHome()}}};
const _vBudget4=vBudget;
vBudget=()=>{_vBudget4();const by=spendBy(BV.m),c=$('#m').querySelectorAll('.card')[0];if(c&&sumO(by))c.insertAdjacentHTML('afterend',`<div class="card"><b>Répartition</b>${donut(by)}</div>`);
 $('#m').querySelector('h2').insertAdjacentHTML('afterend','<button class="sec" id="gr2">🔄 Opérations récurrentes</button>');$('#gr2').onclick=()=>{EV={kind:'rec',edit:null};tab='ent';render()}};
/* navigation : bouton + central */
const TABS5=[['home','🏠','Accueil'],['docs','🗂️','Papiers'],['fab','＋','Ajouter'],['budget','📊','Budget'],['plus','☰','Plus']],MAIN5=['home','docs','add','scan','budget','plus'];
render=()=>{const a=$('#app');if(!db){a.innerHTML='<main><div class="card"><div class="spin" style="border-color:#8884;border-top-color:#2457a6"></div></div></main>';return}
 if(!KEY){stopCam();closeSheet();return renderLock(a)}
 const cur=['home','docs','budget','plus'].includes(tab)?tab:(tab==='add'||tab==='scan')?'fab':'plus';
 a.innerHTML=`<header><div class="brand"><img src="icon.svg" alt=""><b>Sous Clé</b></div><button class="ghost" id="lk" aria-label="Verrouiller">🔒 Verrouiller</button></header><main id="m"></main><nav aria-label="Navigation">${TABS5.map(([k,i,l])=>`<button data-t="${k}" class="${k==='fab'?'fab':''} ${cur===k?'on':''}" aria-label="${l}" ${cur===k?'aria-current="page"':''}><i>${i}</i>${k==='fab'?'':l}</button>`).join('')}</nav>`;
 $('#lk').onclick=lock;a.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{if(b.dataset.t==='fab')return openSheet();if(tab==='scan')stopCam();tab=b.dataset.t;view=null;EV.edit=null;render();scrollTo(0,0)});
 ({home:vHome,docs:vDocs,add:()=>vForm(view&&view.rec),scan:vScan,budget:vBudget,plus:vPlus,biens:vBiens,dos:vDossier,set:vSet,ent:()=>vEnt(EV.kind),cal:vCal,rules:vRules})[tab]();
 if(!MAIN5.includes(tab)&&!(tab==='ent'&&EV.edit!==null&&KINDS[EV.kind].back)){$('#m').insertAdjacentHTML('afterbegin','<button class="ghost" id="bk">← Plus</button>');$('#bk').onclick=()=>{tab='plus';EV.edit=null;render()}}};
const _lock5=lock;lock=()=>{closeSheet();QA=null;_lock5()};
