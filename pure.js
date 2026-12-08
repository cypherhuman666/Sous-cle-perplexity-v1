"use strict";
const SC={};
SC.norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
SC.tok=s=>SC.norm(s).split(/[^a-z0-9]+/).filter(w=>w.length>1);
SC.jacc=(a,b)=>{if(!a.size||!b.size)return 0;let i=0;for(const x of a)if(b.has(x))i++;return i/(a.size+b.size-i)};
SC.iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
SC.num=s=>parseFloat(String(s).replace(/\s/g,'').replace(',','.'));
SC.CATKW=[['Paie',/bulletin de paie|fiche de paie|net a payer|salaire/],['Impôts',/avis d'?imposition|impots?|dgfip/],['Véhicule',/carte grise|immatriculation|controle technique/],['Garantie',/garantie/],['Assurance',/assurance|sinistre|police d/],['Santé',/mutuelle|ordonnance|securite sociale|ameli/],['Logement',/loyer|quittance|bail\b/],['Identité',/carte nationale|passeport|permis de conduire|titre de sejour/],['Facture',/facture|ticket|recu|bon de commande/],['Contrat',/contrat/]];
SC.extract=(text,persons)=>{
 const n=SC.norm(text),out={champs:{},cat:null,pour:null};let m;
 const add=(k,val,mm,conf)=>{out.champs[k]={val,src:{from:mm.index,to:mm.index+mm[0].length},conf,statut:'détecté'}};
 const D='(0?[1-9]|[12]\\d|3[01])[\\/.-](0?[1-9]|1[0-2])[\\/.-](\\d{4})',toIso=x=>x[3]+'-'+x[2].padStart(2,'0')+'-'+x[1].padStart(2,'0');
 const ec=new RegExp("(?:echeance|expire(?:\\s+le)?|valable jusqu'?au|fin de validite|date limite|renouvellement)[^0-9]{0,25}"+D,'i');
 if(m=ec.exec(n)){const x=m.slice(-3);add('echeance',toIso([0,x[0],x[1],x[2]]),m,.75)}
 const dr=new RegExp('\\b'+D+'\\b','g');
 while(m=dr.exec(n)){if(out.champs.echeance&&m.index>=out.champs.echeance.src.from&&m.index<out.champs.echeance.src.to)continue;add('date',toIso(m),m,.6);break}
 const A='(\\d[\\d ]{0,9}[,.]\\d{2})';
 if(m=new RegExp('(?:net a payer|net paye|total ttc|total a payer|total|montant)[^0-9]{0,25}'+A,'i').exec(n))add('montant',SC.num(m[1]),m,.8);
 else if(m=new RegExp(A+'\\s?(?:€|eur)','i').exec(n))add('montant',SC.num(m[1]),m,.5);
 const cr=/(?:contrat|police|reference|ref|numero|n°|no)\s*(?:n°|no|:)?\s*:?\s*([a-z0-9][a-z0-9\-\/]{5,})/gi;
 while(m=cr.exec(n)){if(/\d/.test(m[1])){add('contrat',m[1].toUpperCase(),m,.6);break}}
 for(const [c,re] of SC.CATKW){if(re.test(n)){out.cat={val:c,conf:.6};break}}
 let best=null;for(const p of persons||[]){const i=n.indexOf(SC.norm(p));if(i>=0&&(!best||i<best.i))best={i,p,len:p.length}}
 if(best)out.pour={val:best.p,src:{from:best.i,to:best.i+best.len},conf:.7};
 return out};
SC.nextPrelev=(day,from=new Date())=>{const t=new Date(from.getFullYear(),from.getMonth(),from.getDate());
 for(let k=0;k<2;k++){const y=t.getFullYear(),mo=t.getMonth()+k,dim=new Date(y,mo+1,0).getDate(),c=new Date(y,mo,Math.min(day,dim));if(c>=t)return SC.iso(c)}return null};
SC.DOSSIERS={
 location:{label:'Dossier de location',req:[{l:'Pièce d\'identité',cat:'Identité',min:1},{l:'3 dernières fiches de paie',cat:'Paie',min:3},{l:'Dernier avis d\'imposition',cat:'Impôts',min:1,any:1},{l:'Justificatif de domicile / quittance',cat:'Logement',min:1,any:1}]},
 banque:{label:'Dossier bancaire (crédit)',req:[{l:'Pièce d\'identité',cat:'Identité',min:1},{l:'3 dernières fiches de paie',cat:'Paie',min:3},{l:'Dernier avis d\'imposition',cat:'Impôts',min:1,any:1},{l:'Justificatif de domicile',cat:'Logement',min:1,any:1}]},
 sinistre:{label:'Déclaration de sinistre',req:[{l:'Contrat d\'assurance',cat:'Assurance',min:1,any:1},{l:'Facture / justificatif du bien',cat:'Facture',min:1,any:1},{l:'Pièce d\'identité',cat:'Identité',min:1}]},
 vendeur:{label:'Réclamation vendeur',req:[{l:'Facture d\'achat',cat:'Facture',min:1,any:1},{l:'Garantie',cat:'Garantie',min:1,any:1}]},
 auto:{label:'Dossier auto',req:[{l:'Carte grise',cat:'Véhicule',re:'carte grise|immatriculation',min:1,any:1},{l:'Contrôle technique',cat:'Véhicule',re:'controle',min:1,any:1},{l:'Assurance auto',cat:'Assurance',min:1,any:1},{l:'Permis de conduire',cat:'Identité',re:'permis',min:1}]}};
SC.dossier=(recs,def,pour)=>def.req.map(q=>{let L=recs.filter(r=>r.cat===q.cat&&(q.any||!pour||r.pour===pour)&&(!q.re||new RegExp(q.re,'i').test(SC.norm(r.titre))));
 L=L.sort((a,b)=>(b.date||'').localeCompare(a.date||''));return{req:q,found:L.slice(0,Math.max(q.min,1)),ok:L.length>=q.min,n:L.length}});
SC.buildPDF=pages=>{const parts=[],offs=[];let len=0;const te=new TextEncoder();
 const push=x=>{const u=typeof x==='string'?te.encode(x):x;parts.push(u);len+=u.length};
 const obj=(n,body)=>{offs[n]=len;push(n+' 0 obj\n'+body+'\nendobj\n')};
 const stream=(n,dict,data)=>{offs[n]=len;push(n+' 0 obj\n<<'+dict+' /Length '+data.length+'>>\nstream\n');push(data);push('\nendstream\nendobj\n')};
 push('%PDF-1.4\n');obj(1,'<</Type /Catalog /Pages 2 0 R>>');
 obj(2,'<</Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(3+3*i)+' 0 R').join(' ')+']>>');
 pages.forEach((p,i)=>{const W=595,H=Math.round(595*p.h/p.w),pg=3+3*i,ct=4+3*i,im=5+3*i;
  obj(pg,'<</Type /Page /Parent 2 0 R /MediaBox [0 0 '+W+' '+H+'] /Resources <</XObject <</Im0 '+im+' 0 R>>>> /Contents '+ct+' 0 R>>');
  const c=te.encode('q '+W+' 0 0 '+H+' 0 0 cm /Im0 Do Q');stream(ct,'',c);
  stream(im,'/Type /XObject /Subtype /Image /Width '+p.w+' /Height '+p.h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode',p.jpeg)});
 const N=2+3*pages.length,xo=len;let x='xref\n0 '+(N+1)+'\n0000000000 65535 f \n';
 for(let i=1;i<=N;i++)x+=String(offs[i]).padStart(10,'0')+' 00000 n \n';
 push(x+'trailer\n<</Size '+(N+1)+' /Root 1 0 R>>\nstartxref\n'+xo+'\n%%EOF');
 const out=new Uint8Array(len);let o=0;for(const p of parts){out.set(p,o);o+=p.length}return out};

/* ===== v1.1 : CSV, montants, dates, ICS, abonnements, véhicules ===== */
SC.csv=text=>{text=String(text).replace(/^\uFEFF/,'');const first=text.split(/\r?\n/)[0]||'',cnt=c=>first.split(c).length;const d=cnt(';')>cnt(',')?';':cnt('\t')>cnt(',')?'\t':',';
 const rows=[];let row=[],f='',q=false;
 for(let i=0;i<text.length;i++){const c=text[i];
  if(q){if(c==='"'){if(text[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
  else if(c==='"')q=true;else if(c===d){row.push(f);f=''}
  else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(f);f='';if(row.some(x=>x.trim()!==''))rows.push(row);row=[]}else f+=c}
 row.push(f);if(row.some(x=>x.trim()!==''))rows.push(row);return rows};
SC.amount=s=>{s=String(s==null?'':s).trim();if(!s)return NaN;const neg=/^\(.*\)$/.test(s)||/[-−–]/.test(s);s=s.replace(/[^\d,.]/g,'');
 if(s.includes(',')&&s.includes('.')){if(s.lastIndexOf(',')>s.lastIndexOf('.'))s=s.replace(/\./g,'').replace(',','.');else s=s.replace(/,/g,'')}else if(s.includes(','))s=s.replace(',','.');
 const v=parseFloat(s);return isNaN(v)?NaN:neg?-Math.abs(v):v};
SC.date=s=>{s=String(s||'').trim();let m,y,mo,d;
 if(m=/^(\d{4})-(\d{2})-(\d{2})/.exec(s)){y=+m[1];mo=+m[2];d=+m[3]}else if(m=/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/.exec(s)){d=+m[1];mo=+m[2];y=+m[3];if(y<100)y+=2000}else return '';
 const t=new Date(y,mo-1,d);if(t.getFullYear()!==y||t.getMonth()!==mo-1||t.getDate()!==d)return '';return SC.iso(t)};
SC.toCSV=(headers,rows)=>{const q=v=>{let s=v==null?'':String(v);if(/^[=+\-@\t\r]/.test(s)&&!/^-?\d+([.,]\d+)?$/.test(s))s="'"+s;return /[",;\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
 return '\uFEFF'+[headers,...rows].map(r=>r.map(q).join(';')).join('\r\n')+'\r\n'};
SC.addMonths=(iso,n)=>{const y=+iso.slice(0,4),m=+iso.slice(5,7)-1,d=+iso.slice(8,10),t=m+n,yy=y+Math.floor(t/12),mm=((t%12)+12)%12,dim=new Date(yy,mm+1,0).getDate();return SC.iso(new Date(yy,mm,Math.min(d,dim)))};
SC.addDays=(iso,n)=>SC.iso(new Date(+iso.slice(0,4),+iso.slice(5,7)-1,+iso.slice(8,10)+n));
SC.nextRenew=(iso,step,from=new Date())=>{if(!iso)return '';const t=SC.iso(from);let k=0,c=iso;while(c<t&&k<1200){k+=step;c=SC.addMonths(iso,k)}return c};
SC.vehStats=logs=>{const n=x=>Number(x)||0,withKm=logs.filter(l=>n(l.km)>0).sort((a,b)=>n(a.km)-n(b.km)),cost=logs.reduce((a,l)=>a+n(l.montant),0),
 span=withKm.length>1?n(withKm[withKm.length-1].km)-n(withKm[0].km):0,F=logs.filter(l=>l.type==='Plein'&&n(l.litres)>0&&n(l.km)>0).sort((a,b)=>n(a.km)-n(b.km));let conso=null;
 if(F.length>1){const lit=F.slice(1).reduce((a,l)=>a+n(l.litres),0),km=n(F[F.length-1].km)-n(F[0].km);if(km>0)conso=lit/km*100}
 return{cost,span,costKm:span>0?cost/span:null,conso,lastKm:withKm.length?n(withKm[withKm.length-1].km):null,n:logs.length}};
SC.ics=(events,now=new Date())=>{const e8=s=>String(s||'').replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\r?\n/g,'\\n'),
 fold=l=>{let o='';while(l.length>60){o+=l.slice(0,60)+'\r\n ';l=l.slice(60)}return o+l},
 st=now.toISOString().replace(/[-:]/g,'').slice(0,15)+'Z',L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Sous Cle//FR','CALSCALE:GREGORIAN'];
 for(const e of events){L.push('BEGIN:VEVENT','UID:'+e.uid+'@souscle','DTSTAMP:'+st,'DTSTART;VALUE=DATE:'+e.date.replace(/-/g,''),'DTEND;VALUE=DATE:'+SC.addDays(e.date,1).replace(/-/g,''),'SUMMARY:'+e8(e.title));
  if(e.desc)L.push('DESCRIPTION:'+e8(e.desc));if(e.alarm!=null)L.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+e8(e.title),'TRIGGER:-P'+e.alarm+'D','END:VALARM');L.push('END:VEVENT')}
 L.push('END:VCALENDAR');return L.map(fold).join('\r\n')+'\r\n'};
if(typeof module!=='undefined')module.exports=SC;
