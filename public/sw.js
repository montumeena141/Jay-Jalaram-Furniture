self.addEventListener('install',event=>{
  event.waitUntil(caches.open('jj-offline-v1').then(cache=>cache.put('/offline',new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Offline</title><h1>You are offline</h1><p>Reconnect and reload to open the workspace.</p>',{headers:{'Content-Type':'text/html; charset=utf-8'}}))));
});
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
  if (event.request.mode==='navigate'&&event.request.method==='GET') event.respondWith(fetch(event.request).catch(()=>caches.match('/offline')));
});
