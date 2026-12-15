const name='tenth-shell-1.0.1',files=['./','index.html','style.css','engine.mjs','app.mjs','cloud.mjs','manifest.webmanifest','180.png','192.png','512.png'].map(f=>new URL(f,self.registration.scope).href)
self.oninstall=e=>e.waitUntil(caches.open(name).then(c=>c.addAll(files.map(url=>new Request(url,{cache:'reload'})))))
self.onmessage=e=>{if(e.data==='apply')self.skipWaiting()}
self.onactivate=e=>e.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('tenth-shell-')&&key!==name)await caches.delete(key);await clients.claim()})())
self.onfetch=e=>{if(e.request.method==='GET'&&files.includes(e.request.url))e.respondWith(caches.open(name).then(c=>c.match(e.request)).then(r=>r||fetch(e.request)))}
