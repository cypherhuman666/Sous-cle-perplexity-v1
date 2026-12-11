"use strict";
document.getElementById('go').onclick=async()=>{const m=document.getElementById('msg');m.textContent='Nettoyage…';let n=0;
 try{const ks=await caches.keys();for(const k of ks)if(k.startsWith('souscle-v')){await caches.delete(k);n++}}catch(e){}
 try{const rs=await navigator.serviceWorker.getRegistrations();for(const r of rs)await r.unregister()}catch(e){}
 m.textContent=n+' cache(s) supprimé(s). Ouverture de l\'application…';setTimeout(()=>location.replace('index.html?r='+Date.now()),700)};
