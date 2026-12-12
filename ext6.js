"use strict";
/* ===== Sous Clé 1.5 : diagnostic et activation guidée de l'OCR et du lecteur PDF ===== */
const APPV5='1.5.0';
function testPdfBytes(){const te=new TextEncoder(),parts=[],offs=[];let len=0;const push=s=>{const u=te.encode(s);parts.push(u);len+=u.length};
 const obj=(n,b)=>{offs[n]=len;push(n+' 0 obj\n'+b+'\nendobj\n')};push('%PDF-1.4\n');
 obj(1,'<</Type /Catalog /Pages 2 0 R>>');obj(2,'<</Type /Pages /Count 1 /Kids [3 0 R]>>');
 obj(3,'<</Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Resources <</Font <</F1 4 0 R>>>> /Contents 5 0 R>>');
 obj(4,'<</Type /Font /Subtype /Type1 /BaseFont /Helvetica>>');
 const c='BT /F1 18 Tf 20 100 Td (Facture test 12,50 EUR) Tj ET';obj(5,'<</Length '+c.length+'>>\nstream\n'+c+'\nendstream');
 const xo=len;let x='xref\n0 6\n0000000000 65535 f \n';for(let i=1;i<=5;i++)x+=String(offs[i]).padStart(10,'0')+' 00000 n \n';
 push(x+'trailer\n<</Size 6 /Root 1 0 R>>\nstartxref\n'+xo+'\n%%EOF');const out=new Uint8Array(len);let o=0;for(const p of parts){out.set(p,o);o+=p.length}return out}
const errMsg=e=>(e&&e.message)||String(e);
function engBanner(m){if(!/non install/.test(m))return;const st=$('#st');if(st&&!$('#engb'))st.insertAdjacentHTML('afterend','<div class="card" id="engb"><b>Lecture automatique non activée</b><p class="muted"><small>Installez les moteurs une seule fois (environ 20 Mo), puis tout fonctionne hors ligne.</small></p><a class="btn" href="installer.html" target="_blank" rel="noopener">Installer maintenant</a></div>')}
const _oi=ocrImage,_pt=pdfText;
ocrImage=async(s,p)=>{try{return await _oi(s,p)}catch(e){let m=errMsg(e);if(/non install/.test(m))engBanner(m);else if(navigator.serviceWorker&&!navigator.serviceWorker.controller)m+=' (Le service worker n\'est pas encore actif : utilisez « Actualiser l\'application » puis réessayez.)';throw new Error(m)}};
pdfText=async(b,p)=>{try{return await _pt(b,p)}catch(e){let m=errMsg(e);if(/non install/.test(m))engBanner(m);else if(navigator.serviceWorker&&!navigator.serviceWorker.controller)m+=' (Le service worker n\'est pas encore actif : utilisez « Actualiser l\'application » puis réessayez.)';throw new Error(m)}};
async function diagEngines(say){const L=[],add=(ok,t)=>{L.push((ok===null?'ℹ️ ':ok?'✅ ':'❌ ')+t);say(L)};
 add(!!(navigator.serviceWorker&&navigator.serviceWorker.controller),'Service worker actif sur cette page'+((navigator.serviceWorker&&navigator.serviceWorker.controller)?'':' → utilisez « Actualiser l\'application »'));
 const s=await engStatus();add(s.ocr==='ok','OCR installé : '+s.ocr);add(s.pdf==='ok','Lecteur PDF installé : '+s.pdf);
 try{const c=await caches.open(ENG_CACHE);for(const list of Object.values(ENG_FILES))for(const p of list)if(!(await c.match(p)))add(false,'Fichier manquant : '+p.split('/').pop())}catch(e){}
 if(s.pdf==='ok'){try{const t0=performance.now(),txt=await pdfText(testPdfBytes().buffer);add(/facture/i.test(txt),'Lecture PDF : « '+txt.trim().slice(0,40)+' » ('+Math.round(performance.now()-t0)+' ms)')}catch(e){add(false,'Lecture PDF : '+errMsg(e))}}
 if(s.ocr==='ok'){try{const c=document.createElement('canvas');c.width=640;c.height=160;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,640,160);x.fillStyle='#000';x.font='bold 56px sans-serif';x.fillText('FACTURE 12,50',20,100);
  const t0=performance.now(),txt=await ocrImage(c);add(/factur/i.test(txt),'OCR : « '+txt.trim().slice(0,40)+' » ('+Math.round(performance.now()-t0)+' ms)')}catch(e){add(false,'OCR : '+errMsg(e))}}
 add(null,'Diagnostic terminé.');return L}
const _vS8=vSet;
vSet=()=>{_vS8();$('#m').insertAdjacentHTML('beforeend','<div class="card"><b>🩺 Diagnostic de la lecture automatique</b><p class="muted"><small>Teste le service worker, les fichiers installés, la lecture d\'un PDF et l\'OCR sur une image de test.</small></p><button id="dg">Lancer le diagnostic</button><div id="dgr"></div></div>');
 const b=$('#dg');if(b)b.onclick=async()=>{b.disabled=true;try{await diagEngines(L=>{const r=$('#dgr');if(r)r.innerHTML=L.map(esc).map(x=>'<div>'+x+'</div>').join('')})}catch(e){toast(errMsg(e))}b.disabled=false}};
const _vH8=vHome;
vHome=()=>{_vH8();if(SET.engDismiss)return;engStatus().then(s=>{if(tab!=='home'||s.ocr==='ok'&&s.pdf==='ok'||!$('#m')||$('#engh'))return;
 $('#m').insertAdjacentHTML('afterbegin','<div class="card" id="engh"><b>📷 Activez la lecture automatique</b><p class="muted"><small>Pour lire vos scans et PDF sans rien saisir. Installation unique (environ 20 Mo), ensuite tout est local.</small></p><div class="row"><a class="btn" href="installer.html" target="_blank" rel="noopener">Installer</a><button class="sec" id="engx">Plus tard</button></div></div>');
 const x=$('#engx');if(x)x.onclick=async()=>{SET.engDismiss=true;await saveSettings();const h=$('#engh');if(h)h.remove()}}).catch(()=>{})};
const _rl6=renderLock;
renderLock=async a=>{await _rl6(a);try{a.querySelectorAll('small').forEach(s=>{if(/^Sous Clé \d/.test(s.textContent))s.textContent='Sous Clé '+APPV5})}catch(e){}};
