"use strict";
/* Assistant intégré de Sous Clé : comprend des questions en français sur vos données, 100 % local, sans modèle à télécharger. */
const SCA={};
SCA.VERSION='1.0';
SCA.MONTHS=['janvier','fevrier','mars','avril','mai','juin','juillet','aout','septembre','octobre','novembre','decembre'];
SCA.CATMAP={Courses:['course','supermarche','alimentation','nourriture','epicerie','leclerc','carrefour','auchan','lidl'],Logement:['loyer','logement','electricite','energie','gaz','internet','charges'],Transport:['transport','essence','carburant','peage','train','navigo','parking'],'Santé':['sante','medecin','pharmacie','mutuelle','dentiste'],Loisirs:['loisir','sortie','restaurant','resto','cinema','sport','vacances'],Abonnements:['abonnement','netflix','spotify'],'Impôts':['impot','taxe'],Enfants:['enfant','ecole','creche','cantine'],'Épargne':['epargne'],Revenus:['revenu','salaire']};
SCA.DOCCAT=[['Facture',/factur/],['Paie',/paie|bulletin/],['Assurance',/assurance/],['Garantie',/garantie/],['Contrat',/contrat/],['Véhicule',/carte grise|vehicule|voiture|controle technique/],['Impôts',/impot|imposition/],['Santé',/mutuelle|sante|ordonnance/],['Logement',/loyer|bail|quittance/],['Identité',/identite|passeport|permis/]];
SCA.STOP=new Set('mes mon ton ton les des une aux dans pour avec sans sont suis est que qui quoi quel quelle quels quelles comment combien trouve trouver cherche chercher recherche montre montrer affiche donne moi peux pouvez dernier derniere dernieres derniers prochain prochaine prochains tous toutes cette ce ces mois annee semaine jour aujourd hui hier depense depenses depenser paye paie achete document documents papier papiers fiche fiches plus moins entre apres avant sur sous chez par il elle nous vous ils elles ont ete etre avoir fait faire avoir tout toute rien oui non merci svp stp'.split(' '));
const _n=x=>Number(x)||0;
SCA.sum=a=>a.reduce((x,y)=>x+y,0);
SCA.eur=n=>(Number(n)||0).toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
SCA.recSigned=r=>{const m=Math.abs(_n(r.montant));if(r.sens==='Revenu')return m;if(r.sens==='Dépense')return -m;return _n(r.montant)};
SCA.lastDay=(y,m)=>new Date(y,m,0).getDate();
SCA.occ=(day,from,to)=>{const out=[];let[y,m]=from.slice(0,7).split('-').map(Number);const endM=to.slice(0,7);
 for(let k=0;k<14;k++){const mm=y+'-'+String(m).padStart(2,'0');if(mm>endM)break;const d=mm+'-'+String(Math.min(Math.max(1,day),SCA.lastDay(y,m))).padStart(2,'0');if(d>from&&d<=to)out.push(d);if(++m>12){m=1;y++}}return out};
SCA.forecast=D=>{if(!D.balance)return null;const t=D.today;
 const bal=_n(D.balance.v)+SCA.sum(D.tx.filter(e=>e.date>D.balance.date&&e.date<=t).map(e=>_n(e.montant)));
 const end=SC.addDays(t,D.horizon||35),items=[];
 for(const r of D.rec){const a=SCA.recSigned(r);if(!a)continue;for(const d of SCA.occ(+r.jour||1,t,end))items.push({date:d,label:r.lib,amount:a})}
 items.sort((a,b)=>a.date.localeCompare(b.date));let run=bal,min={v:bal,date:t};items.forEach(i=>{run+=i.amount;i.run=run;if(run<min.v)min={v:run,date:i.date}});
 const eom=SC.iso(new Date(+t.slice(0,4),+t.slice(5,7),0)),upM=items.filter(i=>i.date<=eom),endMonth=bal+SCA.sum(upM.map(i=>i.amount)),left=+eom.slice(8,10)-(+t.slice(8,10))+1;
 return{bal,items,endMonth,eom,left,perDay:Math.max(0,endMonth)/left,min}};
SCA.period=(n,today)=>{const y=+today.slice(0,4),mo=+today.slice(5,7);
 const mk=(Y,M)=>({from:Y+'-'+String(M).padStart(2,'0')+'-01',to:Y+'-'+String(M).padStart(2,'0')+'-'+String(SCA.lastDay(Y,M)).padStart(2,'0'),label:SCA.MONTHS[M-1]+' '+Y});
 if(/aujourd/.test(n))return{from:today,to:today,label:'aujourd\'hui'};
 if(/\bhier\b/.test(n)){const h=SC.addDays(today,-1);return{from:h,to:h,label:'hier'}}
 if(/cette semaine|semaine en cours/.test(n)){const d=new Date(y,mo-1,+today.slice(8,10)),off=(d.getDay()+6)%7;return{from:SC.addDays(today,-off),to:today,label:'cette semaine'}}
 if(/mois (dernier|precedent|passe)/.test(n)){const M=mo===1?12:mo-1,Y=mo===1?y-1:y;return Object.assign(mk(Y,M),{label:'le mois dernier'})}
 for(let i=0;i<12;i++){const m=new RegExp('\\b'+SCA.MONTHS[i]+'\\b(?:\\s+(20\\d\\d))?').exec(n);if(m){const Y=m[1]?+m[1]:(i+1>mo?y-1:y);return mk(Y,i+1)}}
 const ym=/\b(20\d\d)\b/.exec(n);if(/\bannee\b/.test(n)||ym){const Y=ym?+ym[1]:y;return{from:Y+'-01-01',to:Y+'-12-31',label:'l\'année '+Y}}
 return Object.assign(mk(y,mo),{label:'ce mois-ci'})};
SCA.catOf=n=>{for(const[c,ws]of Object.entries(SCA.CATMAP))for(const w of ws)if(new RegExp('\\b'+w).test(n))return c;return null};
SCA.keywords=(q,extra)=>SC.tok(q).filter(w=>w.length>=3&&!SCA.STOP.has(w)&&!(extra&&extra.test(w)));
SCA.answer=async(q,D)=>{const E=SCA.eur,L=a=>a.join('\n'),n=SC.norm(q).replace(/[’']/g,' ').trim(),T=SC.tok(q),today=D.today,F=SCA.forecast({today,balance:D.balance,tx:D.tx,rec:D.rec,horizon:35});
 const R=(t,items)=>({t,items:items||[]}),doc=r=>({k:'doc',id:r.id,label:r.titre+' · '+r.cat+(r.date?' · '+r.date:'')});
 const spendIn=(p,filt)=>D.tx.filter(e=>e.date>=p.from&&e.date<=p.to&&(!filt||filt(e)));
 const noBal='Je ne connais pas encore votre solde. Renseignez-le dans l\'onglet Budget : une seule fois, puis je calcule vos prévisions.';
 if(/^(bonjour|salut|coucou|hello|bonsoir|hey)\b/.test(n)&&n.split(' ').length<=3)return R('Bonjour ! Je suis l\'assistant de Sous Clé. Tout reste sur votre téléphone. Posez-moi une question sur votre budget, vos papiers ou vos échéances.');
 if(/\b(aide|aider|que sais|que peux|capable|exemples?)\b/.test(n))return R(L(['Voici ce que je sais faire :','• **Budget** : « combien puis-je dépenser aujourd\'hui ? », « quelle est ma prévision de fin de mois ? », « combien j\'ai dépensé en courses ce mois-ci ? »','• **Papiers** : « trouve ma dernière facture », « où est mon contrat d\'assurance ? »','• **Échéances** : « quelles sont mes prochaines échéances ? »','• **Autres** : charges fixes, abonnements, véhicule, objectifs, cadeaux de la famille','• **Analyse** : « analyse mon budget »']));
 if(/(analyse|bilan|synthese|resume|conseil|economis|diagnostic)/.test(n)){
  const p=SCA.period('',today),mine=spendIn(p),inc=SCA.sum(mine.filter(e=>_n(e.montant)>0).map(e=>_n(e.montant))),exp=-SCA.sum(mine.filter(e=>_n(e.montant)<0).map(e=>_n(e.montant))),by={};
  mine.filter(e=>_n(e.montant)<0).forEach(e=>{by[e.cat||'Autre']=(by[e.cat||'Autre']||0)-_n(e.montant)});const top=Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,3);
  const fixed=-SCA.sum(D.rec.map(SCA.recSigned).filter(a=>a<0)),fixedInc=SCA.sum(D.rec.map(SCA.recSigned).filter(a=>a>0)),lines=['**Bilan de '+p.label+'**'];
  if(!mine.length&&!D.rec.length)return R('Je n\'ai pas encore assez de données : notez vos dépenses (bouton +) et saisissez vos charges fixes, puis redemandez-moi une analyse.');
  lines.push('• Revenus : '+E(inc)+' · Dépenses : '+E(exp)+' · Solde du mois : '+E(inc-exp));
  if(top.length)lines.push('• Postes principaux : '+top.map(([c,v])=>c+' '+E(v)+(exp?' ('+Math.round(v/exp*100)+' %)':'')).join(', '));
  if(D.rec.length)lines.push('• Charges fixes : '+E(fixed)+' par mois'+(fixedInc?' pour '+E(fixedInc)+' de revenus fixes ('+Math.round(fixed/fixedInc*100)+' %)':''));
  if(F){lines.push('• Prévision fin de mois : '+E(F.endMonth)+' · reste à vivre : '+E(F.perDay)+' par jour');if(F.min.v<0)lines.push('• ⚠ Votre solde devrait passer en négatif le '+F.min.date+' ('+E(F.min.v)+'). Anticipez ce moment.')}
  const tips=[];if(top[0]&&exp&&top[0][1]/exp>.4)tips.push('« '+top[0][0]+' » pèse plus de 40 % de vos dépenses : c\'est là que l\'effort sera le plus utile.');
  if(fixedInc&&fixed/fixedInc>.6)tips.push('Vos charges fixes dépassent 60 % de vos revenus fixes : la marge de manœuvre est faible.');
  const ab=D.abo.reduce((a,e)=>a+_n(e.montant)/({Mensuel:1,Trimestriel:3,Annuel:12}[e.periode]||1),0);if(ab>0)tips.push('Vos abonnements coûtent '+E(ab)+' par mois ('+E(ab*12)+' par an) : vérifiez ceux que vous n\'utilisez plus.');
  if(!F)tips.push('Renseignez votre solde dans l\'onglet Budget pour obtenir une prévision.');
  if(tips.length){lines.push('');lines.push('**Pistes :**');tips.forEach(x=>lines.push('• '+x))}return R(L(lines))}
 if(/(reste a vivre|puis[- ]?je depenser|par jour|depenser aujourd|budget du jour)/.test(n)){if(!F)return R(noBal);
  return R('Vous pouvez dépenser environ **'+E(F.perDay)+' par jour** jusqu\'au '+F.eom+' ('+F.left+' jour(s)), une fois vos charges fixes à venir déduites.'+(F.endMonth<0?'\n⚠ Attention : vos charges à venir dépassent votre solde.':''))}
 if(/(prevision|previsionnel|fin de mois|vais avoir|decouvert|negatif)/.test(n)){if(!F)return R(noBal);const nx=F.items.slice(0,5);
  return R(L(['Solde estimé aujourd\'hui : **'+E(F.bal)+'**','Prévision au '+F.eom+' : **'+E(F.endMonth)+'**',F.min.v<0?'⚠ Solde négatif prévu le '+F.min.date+' ('+E(F.min.v)+').':'Aucun passage en négatif prévu dans les 5 semaines.',nx.length?'Prochaines charges fixes :':'Aucune charge fixe à venir : saisissez-les dans l\'onglet Charges fixes.',...nx.map(i=>'• '+i.date+' · '+i.label+' · '+E(i.amount)+' → solde '+E(i.run))]),[{k:'tab',tab:'budget',label:'Ouvrir le budget'}])}
 if(/(solde|il me reste|disponible|sur mon compte|combien .*reste)/.test(n)&&!/depens/.test(n)){if(!F)return R(noBal);return R('Votre solde estimé est de **'+E(F.bal)+'** (solde saisi le '+D.balance.date+' + vos opérations depuis).',[{k:'tab',tab:'budget',label:'Ouvrir le budget'}])}
 if(/(charges? fixes?|prelevements?|mensualites?|depenses? fixes?)/.test(n)){if(!D.rec.length)return R('Vous n\'avez pas encore saisi de charges fixes. Ajoutez loyer, crédit, assurances, salaire… : je m\'en servirai pour vos prévisions.',[{k:'ent',kind:'rec',label:'Saisir mes charges fixes'}]);
  const ex=D.rec.filter(r=>SCA.recSigned(r)<0),inc=D.rec.filter(r=>SCA.recSigned(r)>0);
  return R(L(['Charges fixes : **'+E(-SCA.sum(ex.map(SCA.recSigned)))+' par mois**'+(inc.length?' · Revenus fixes : **'+E(SCA.sum(inc.map(SCA.recSigned)))+'**':''),...ex.sort((a,b)=>_n(a.jour)-_n(b.jour)).map(r=>'• le '+r.jour+' · '+r.lib+' · '+E(-SCA.recSigned(r)))]),[{k:'ent',kind:'rec',label:'Gérer les charges fixes'}])}
 if(/abonnement/.test(n)){if(!D.abo.length)return R('Aucun abonnement enregistré.',[{k:'ent',kind:'abo',label:'Ajouter un abonnement'}]);
  const mo=e=>_n(e.montant)/({Mensuel:1,Trimestriel:3,Annuel:12}[e.periode]||1),tot=SCA.sum(D.abo.map(mo));
  return R(L(['Vos abonnements : **'+E(tot)+' par mois** ('+E(tot*12)+' par an).',...D.abo.sort((a,b)=>mo(b)-mo(a)).map(e=>'• '+e.nom+' · '+E(mo(e))+'/mois')]),[{k:'ent',kind:'abo',label:'Voir les abonnements'}])}
 if(/(objectif|epargne|vacances|projet)/.test(n)&&!/depens/.test(n)){if(!D.goals.length)return R('Aucun objectif enregistré. Créez par exemple « Vacances » avec un montant visé.',[{k:'ent',kind:'goal',label:'Créer un objectif'}]);
  return R(L(['Vos objectifs :',...D.goals.map(g=>'• '+g.nom+' : '+E(g.verse)+' / '+E(g.cible)+' ('+Math.round(_n(g.cible)?_n(g.verse)/_n(g.cible)*100:0)+' %)'+(g.date?' · pour le '+g.date:''))]),[{k:'ent',kind:'goal',label:'Voir les objectifs'}])}
 if(/(dette|doit|dois|prete|emprunt)/.test(n)){if(!D.dettes.length)return R('Aucune dette ou prêt enregistré.');const d=SCA.sum(D.dettes.filter(e=>e.sens==='Je dois').map(e=>_n(e.montant))),c=SCA.sum(D.dettes.filter(e=>e.sens!=='Je dois').map(e=>_n(e.montant)));
  return R(L(['Vous devez **'+E(d)+'** · On vous doit **'+E(c)+'**',...D.dettes.map(e=>'• '+(e.sens==='Je dois'?'à ':'de ')+e.qui+' : '+E(e.montant)+(e.date?' (échéance '+e.date+')':''))]),[{k:'ent',kind:'dette',label:'Voir les dettes et prêts'}])}
 if(/(cadeau|souhait|anniversaire|noel|liste d envie|wish)/.test(n)){
  const who=D.persons.find(p=>n.includes(SC.norm(p))),W=D.wishes.filter(w=>w.statut!=='Offert'&&(!who||w.pour===who)),lines=[];
  if(D.birthdays.length)lines.push('Prochains anniversaires : '+D.birthdays.slice(0,3).map(b=>b.nom+' ('+b.date+')').join(', '));
  if(W.length){lines.push('Souhaits'+(who?' de '+who:'')+' à offrir ('+E(SCA.sum(W.map(w=>_n(w.prix))))+' au total) :');W.slice(0,8).forEach(w=>lines.push('• '+w.pour+' · '+w.nom+(w.prix?' · '+E(w.prix):'')+' · '+w.statut))}else lines.push('Aucun souhait enregistré'+(who?' pour '+who:'')+'.');
  D.occs.filter(o=>o.date>=today).slice(0,3).forEach(o=>lines.push('• Occasion : '+o.nom+' le '+o.date+(o.budget?' · budget '+E(o.budget):'')));
  return R(L(lines),[{k:'tab',tab:'fam',label:'Ouvrir Famille'}])}
 if(/(voiture|vehicule|\bauto\b|clio|kilometr|consommation|carburant|entretien)/.test(n)&&D.veh.length){const by={};D.veh.forEach(e=>(by[e.bien]=by[e.bien]||[]).push(e));const names=Object.keys(by).filter(b=>!SC.norm(q).includes('xx')||true),pick=names.filter(b=>n.includes(SC.norm(b)));
  const use=pick.length?pick:names;return R(L(use.map(b=>{const s=SC.vehStats(by[b]);return '**'+b+'** : coût total '+E(s.cost)+(s.costKm!=null?' · '+s.costKm.toFixed(3)+' €/km':'')+(s.conso!=null?' · '+s.conso.toFixed(1)+' L/100 km':'')+(s.lastKm!=null?' · dernier relevé '+s.lastKm+' km':'')})),[{k:'tab',tab:'veh',label:'Ouvrir Véhicules'}])}
 if(/(echeance|expire|expir|renouvel|a venir|a surveiller|agenda|rappel|prochain)/.test(n)){const kw=SCA.keywords(q,/echeance|expire|renouvel|venir|surveiller|agenda|rappel|prochain|quelles?|quand/);
  let A=D.agenda.filter(a=>a.j>=-30&&a.j<=120);if(kw.length)A=A.filter(a=>kw.some(w=>SC.norm(a.title+' '+a.src).includes(w)));A=A.slice(0,8);
  if(!A.length)return R(kw.length?'Je ne vois aucune échéance correspondant à « '+kw.join(' ')+' » dans les 4 prochains mois.':'Aucune échéance dans les 4 prochains mois. 🎉');
  return R(L(['Prochaines échéances :',...A.map(a=>'• '+a.ico+' '+a.title+' · '+a.date+' ('+(a.j<0?'dépassé':a.j===0?'aujourd\'hui':'dans '+a.j+' j')+')')]),[{k:'tab',tab:'cal',label:'Ouvrir l\'agenda'}])}
 if(/(revenu|gagne|salaire|rentre|recu)/.test(n)&&!/depens/.test(n)){const p=SCA.period(n,today),inc=spendIn(p,e=>_n(e.montant)>0);if(!inc.length)return R('Aucun revenu enregistré pour '+p.label+'.');
  return R('Revenus de '+p.label+' : **'+E(SCA.sum(inc.map(e=>_n(e.montant))))+'** ('+inc.length+' opération(s)).')}
 if(/(depens|paye|paie|achete|coute|cout\b|frais|combien)/.test(n)&&!/(trouve|cherche|ou est)/.test(n)){const p=SCA.period(n,today),cat=SCA.catOf(n),terms=cat?[]:SCA.keywords(q,/^$/).filter(w=>w.length>=4&&!SCA.MONTHS.includes(w)&&!/^(20\d\d|dernier|combien|paye|paie|achete|coute|frais)$/.test(w));
  let list=spendIn(p,e=>_n(e.montant)<0);if(cat)list=list.filter(e=>e.cat===cat);else if(terms.length){const f=list.filter(e=>terms.some(w=>SC.norm(e.lib).includes(w)));if(f.length)list=f}
  const lbl=cat?' en '+cat.toLowerCase():terms.length&&list.length?' pour « '+terms.join(' ')+' »':'';
  if(!list.length)return R('Je ne trouve aucune dépense'+lbl+' pour '+p.label+'. Notez vos dépenses avec le bouton + pour que je puisse les compter.');
  const tot=-SCA.sum(list.map(e=>_n(e.montant))),top=[...list].sort((a,b)=>_n(a.montant)-_n(b.montant)).slice(0,4),lines=['Vous avez dépensé **'+E(tot)+'**'+lbl+' pour '+p.label+' ('+list.length+' opération(s)).'];
  if(!cat&&!terms.length){const by={};list.forEach(e=>by[e.cat||'Autre']=(by[e.cat||'Autre']||0)-_n(e.montant));lines.push('Par catégorie : '+Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,4).map(([c,v])=>c+' '+E(v)).join(', '))}
  lines.push('Plus grosses dépenses :');top.forEach(e=>lines.push('• '+e.date+' · '+e.lib+' · '+E(-_n(e.montant))));return R(L(lines),[{k:'tab',tab:'ops',label:'Voir les opérations'}])}
 const cats=SCA.DOCCAT.filter(([c,re])=>re.test(n)).map(([c])=>c),kw=SCA.keywords(q,/trouve|cherche|recherche|montre|affiche|retrouve|factur|contrat|assurance|garantie|paie|bulletin/);
 let docs=[];const wantLast=/(dernier|derniere|recent)/.test(n);
 if(kw.length)docs=await D.searchDocs(kw.join(' '));
 if(!docs.length&&kw.length>1){const sc=new Map();for(const w of kw){for(const r of await D.searchDocs(w))sc.set(r.id,{r,n:(sc.get(r.id)?sc.get(r.id).n:0)+1})}docs=[...sc.values()].sort((a,b)=>b.n-a.n).map(x=>x.r)}
 if(cats.length){if(!kw.length||!docs.length)docs=D.docs.filter(r=>cats.includes(r.cat));else{const f=docs.filter(r=>cats.includes(r.cat));if(f.length)docs=f}}
 if(docs.length){docs=[...docs].sort((a,b)=>(b.date||'').localeCompare(a.date||''));if(wantLast)docs=docs.slice(0,1);const shown=docs.slice(0,6);
  return R((wantLast?'Voici le document le plus récent :':'J\'ai trouvé '+docs.length+' document(s)'+(docs.length>6?' (les 6 plus récents) :':' :')),shown.map(doc))}
 const ents=D.ent.filter(e=>!['tx','rec','chat'].includes(e.kind)&&kw.length&&kw.every(w=>SC.norm([e.nom,e.bien,e.qui,e.lib,e.marque,e.modele,e.notes,e.lieu].join(' ')).includes(w))).slice(0,5);
 if(ents.length)return R('J\'ai trouvé '+ents.length+' élément(s) :',ents.map(e=>({k:'ent',kind:e.kind,id:e.id,label:(e.nom||e.bien||e.qui||e.lib)})));
 return R('Je n\'ai pas bien compris, ou je ne trouve rien. Essayez par exemple : « combien puis-je dépenser aujourd\'hui ? », « trouve ma dernière facture », « mes prochaines échéances » ou « analyse mon budget ».')};
if(typeof module!=='undefined')module.exports=SCA;
