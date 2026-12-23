
const V='xb-00a6d2e435', FILES=["./","./index.html","./manifest.webmanifest","./icon-192.png","./icon-512.png","./assets/mountains-of-christmas-latin-700-normal-DMJf4AbR.woff2","./assets/inter-latin-400-normal-C38fXH4l.woff2","./assets/inter-latin-600-normal-LgqL8muc.woff2","./assets/inter-latin-800-normal-BYj_oED-.woff2","./assets/index-CO6LmDIx.css","./assets/index-CD3Cl4H9.js"];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('xb-')&&n!==V).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
e.respondWith(caches.match(r,{ignoreSearch:r.mode==="navigate",ignoreVary:true}).then(hit=>hit||fetch(r)));});
