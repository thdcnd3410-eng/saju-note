// 사주노트 서비스 워커: 같은 주소의 앱 화면 파일만 캐시하고, Firebase 등 외부 요청은 건드리지 않습니다.
// 앱을 수정해 올릴 때는 아래 버전 번호를 올려 주세요.
const CACHE = 'saju-shell-v10';
const DATA = 'saju-data'; // 대표 사주와 알림 기록 (버전이 바뀌어도 지우지 않음)
const V = '?v=9';
const SHELL = ['./', './index.html', './saju.js', './texts.js', './texts2.js', './regions.js', './fortune.js', './extra.js', './tarot-minor.js', './tarot.js', './extra2.js', './extra3.js', './app.js', './manifest.json', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png'];

// 알림용 운세 계산 엔진 (실패해도 앱 캐시는 정상 동작)
self.window = self;
try { importScripts('./saju.js', './texts.js', './regions.js'); } catch (e) { console.warn('[SW] 엔진 불러오기 실패', e); }

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(f => f.endsWith('.js') ? f + V : f)).catch(() => {})).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== DATA).map(k => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET') return;
  // Firebase SDK(버전 고정 파일)는 한 번 받으면 저장본 사용 → 오프라인에서도 로그인 상태 유지
  if (url.origin === 'https://www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) {
    e.respondWith(caches.open(CACHE).then(c => c.match(req).then(hit => hit || fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; }))));
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/__main.json') || url.pathname.endsWith('/__last.json')) return;
  // 네트워크 우선(최신 화면), 3.5초 안에 응답이 없거나 오프라인이면 저장본 사용
  const fromCache = () => caches.match(req, { cacheName: CACHE }).then(r => r || caches.match('./index.html'));
  // 브라우저 HTTP 캐시(최대 10분)를 거치지 않고 항상 서버에 새 파일이 있는지 확인
  const net = fetch(req.mode === 'navigate' ? req.url : req, { cache: 'no-cache' }).then(res => {
    if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  });
  const slow = new Promise(resolve => setTimeout(() => caches.match(req, { cacheName: CACHE }).then(r => r && resolve(r)), 3500));
  e.respondWith(Promise.race([net.catch(fromCache), slow]));
});

// ---------- 매일 운세 알림 ----------
function longitudeOf(name) {
  const R = self.SajuRegions || [], L = self.SajuRegionLegacy || {};
  const key = R.some(([sd, list]) => list.some(([c]) => name === sd + ' ' + c)) ? name : (L[name] || '서울 서울');
  for (const [sd, list] of R) for (const [c, lon] of list) if (key === sd + ' ' + c) return lon;
  return 127.0;
}
function fortuneFor(p, date) {
  const S = self.Saju, T = self.SajuTexts;
  const r = S.calculate({
    calendar: p.calendar === 'solar' ? 'solar' : 'lunar', isLeap: p.calendar === 'leap',
    year: +p.year, month: +p.month, day: +p.day, hour: p.hour === null || p.hour === undefined || p.hour === '' ? null : +p.hour,
    minute: +(p.minute || 0), gender: p.gender, longitude: longitudeOf(p.city), correct: p.correct !== false
  });
  const dp = S.dayPillarForDate(date.getFullYear(), date.getMonth() + 1, date.getDate());
  const god = S.tenGod(r.pillars.day.stem, dp.stem), info = T.daily[god];
  const rel = S.branchRelation(dp.branch, r.pillars.day.branch);
  let score = info.score + (rel === '합' ? 6 : rel === '충' ? -10 : 0);
  if (S.STEM_EL[dp.stem] === r.luckyEl || S.BRANCH_EL[dp.branch] === r.luckyEl) score += 5;
  score = Math.max(40, Math.min(98, score));
  return { score, title: info.title, body: info.body, day: S.pillarName(dp) };
}
async function dailyNotify(force) {
  const c = await caches.open(DATA);
  const res = await c.match('./__main.json');
  if (!res || !self.Saju) return;
  const p = await res.json();
  const now = new Date();
  const key = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  const last = await c.match('./__last.json');
  if (!force && last && (await last.text()) === key) return; // 오늘은 이미 보냄
  const f = fortuneFor(p, now);
  await self.registration.showNotification(`${p.name}님 오늘의 운세 · ${f.score}점`, {
    body: `${f.title} — ${f.body}`, icon: './icons/icon-192.png', badge: './icons/icon-192.png', tag: 'daily-fortune', data: { url: './' }
  });
  await c.put('./__last.json', new Response(key));
}
self.addEventListener('periodicsync', e => { if (e.tag === 'daily-fortune') e.waitUntil(dailyNotify(false)); });
self.addEventListener('message', e => { if (e.data && e.data.type === 'test-notify') e.waitUntil(dailyNotify(true)); });
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => ws.length ? ws[0].focus() : self.clients.openWindow('./')));
});
