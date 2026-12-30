const PREFIX = 'hanson-';
const CACHE = 'hanson-v24-13';
const ASSETS = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './favicon.ico'];
self.addEventListener('install', e => {
  // cache:'reload' — 브라우저에 남은 예전 파일 말고 서버의 새 파일을 받는다
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const old = (await caches.keys()).filter(k => k.startsWith(PREFIX) && k !== CACHE);
    await Promise.all(old.map(k => caches.delete(k)));
    await self.clients.claim();
    // 예전 버전 화면이 떠 있으면 새 버전으로 한 번만 바꿔 준다 (기록은 localStorage라 그대로)
    if (old.length) {
      const wins = await self.clients.matchAll({ type: 'window' });
      wins.forEach(w => { w.navigate(w.url).catch(() => {}); });
    }
  })());
});
// 화면(HTML)은 새 버전을 먼저 확인하고, 인터넷이 없거나 3초 넘게 느리면 저장해 둔 화면을 쓴다
async function page(req) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match('./index.html');
  const net = fetch(req, { cache: 'no-cache' }).then(async r => {
    if (r && r.ok && r.type === 'basic') await cache.put('./index.html', r.clone());
    return r;
  });
  if (!saved) return net;
  net.catch(() => {});
  const slow = new Promise(res => setTimeout(() => res(saved), 3000));
  return Promise.race([net.then(r => (r && r.ok ? r : saved)).catch(() => saved), slow]);
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  if (e.request.mode === 'navigate') { e.respondWith(page(e.request)); return; }
  e.respondWith(
    caches.open(CACHE).then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => {
      if (r && r.ok && r.type === 'basic') c.put(e.request, r.clone());
      return r;
    })))
  );
});
