// 사주노트 서비스 워커: 같은 주소의 앱 화면 파일만 캐시하고, Firebase 등 외부 요청은 건드리지 않습니다.
// 앱을 수정해 올릴 때는 아래 버전 번호를 올려 주세요.
const CACHE = 'saju-shell-v3';
const SHELL = ['./', './index.html', './saju.js', './texts.js', './regions.js', './fortune.js', './extra.js', './tarot.js', './app.js', './manifest.json', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  // 네트워크 우선: 항상 최신 화면을 받고, 오프라인일 때만 저장본 사용
  e.respondWith(
    fetch(req)
      .then(res => {
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req).then(r => r || caches.match('./index.html')))
  );
});
