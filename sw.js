// Keeps the app working without internet. The app's own files are saved at once; an exercise picture is saved when it is first seen.
const VERSION='cr-21664af1d32d',PICTURES='cr-pictures-2',CORE=["./", "app.css", "app.js", "library.js", "alfa.woff2", "archivo.woff2", "manifest.webmanifest", "icon-180.png", "icon-192.png"];
self.addEventListener('install',e=>e.waitUntil(caches.open(VERSION).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('cr-')&&x!==VERSION&&x!==PICTURES).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  if(u.pathname.includes('/demos/'))return e.respondWith(caches.open(PICTURES).then(async c=>{const hit=await c.match(e.request);if(hit)return hit;const r=await fetch(e.request);if(r.ok)c.put(e.request,r.clone());return r}));
  e.respondWith(caches.open(VERSION).then(async c=>await c.match(e.request.mode==='navigate'?'./':e.request,{ignoreSearch:true})||fetch(e.request)));
});
