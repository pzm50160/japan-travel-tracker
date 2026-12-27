// 離線快取：程式檔案全部存在手機裡，打開時直接用；背景檢查到新版才整批換掉。
// 新增程式檔案時，要加進這個清單。
const FILES = ['./', 'app.css', 'app.js', 'api.js', 'backup.js', 'config.js', 'core.js', 'data.js', 'say.js', 'geo.js', 'map.js', 'stamp.js', 'scene.js', 'place.js', 'play.js', 'push.js', 'badge.png', 'cards.js', 'film.js', 'leaflet.js', 'leaflet.css', 'sync.js', 'tools.js', 'warn.js', 'wild.js', 'refund.js', 'guide.js', 'deal.js', 'poker.js', 'supabase.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'art/hokkaido.svg', 'art/live.svg'];
const APP = 'trip-v2-app', FONT = 'trip-v2-font', PHOTO = 'trip-v2-photo', TILE = 'trip-v2-tile', MAX = 300;   // TILE：看過的地圖留在手機裡，沒網路也看得到
const fresh = () => Promise.all(FILES.map(async f => { const r = await fetch(f, { cache: 'no-cache' }); if (!r.ok) throw new Error(f + ' ' + r.status); return [f, r]; }));
const save = async a => { const c = await caches.open(APP); for (const [f, r] of a) await c.put(f, r); };
// 手機裡存著看不懂邀請連結的舊版時，換好新版就幫他重開那個連結，不會停在舊的登入畫面
let old = false; const stale = async () => { const r = await (await caches.open(APP)).match('app.js'); old = !!r && !(await r.text()).includes('&join='); };
// 這個檔案自己也更新時，換檔案的是 install；開著的畫面還是舊的，要在這裡通知，不然沒有人知道有新版
let swapped = false; const compare = async a => { const c = await caches.open(APP); for (const [f, r] of a) { const had = await c.match(f); if (had && await had.text() !== await r.clone().text()) { swapped = true; break; } } return a; };
self.addEventListener('install', e => e.waitUntil(stale().then(fresh).then(compare).then(save).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim().then(async () => { if (old) for (const w of await self.clients.matchAll({ type: 'window' })) if (/[?&]join=/.test(w.url)) w.navigate(w.url).catch(() => {}); if (swapped) for (const w of await self.clients.matchAll({ type: 'window' })) w.postMessage('new'); })));   // 不能等它：重開的網頁要等這裡結束才拿得到檔案
// 全部下載成功才替換，避免新舊程式混在一起
async function check() {
  const c = await caches.open(APP), a = await fresh(); let diff = false;
  for (const [f, r] of a) { const old = await c.match(f); if (!old || await old.text() !== await r.clone().text()) { diff = true; break; } }
  if (diff) { await save(a); for (const w of await self.clients.matchAll()) w.postMessage('new'); }
  return diff ? 'new' : 'same';
}
// 手機裡存的是哪一版：日期是網站發布的時間，代號由所有檔案的內容算出來，內容一樣代號就一樣
async function ver() {
  const c = await caches.open(APP), l = await Promise.all(FILES.map(async f => { const r = await c.match(f); if (!r) throw new Error(f); return [Date.parse(r.headers.get('last-modified')) || 0, await r.arrayBuffer()]; }));
  const h = new Uint8Array(await crypto.subtle.digest('SHA-1', await new Blob(l.map(x => x[1])).arrayBuffer())); return { at: Math.max(...l.map(x => x[0])), code: [h[0], h[1]].map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase() };
}
self.addEventListener('message', e => { const f = { check, ver }[e.data], say = x => e.ports[0]?.postMessage(x); if (f) e.waitUntil(f().then(say, () => say(null))); });
// 手機通知：內容由雲端的 push 程式送來。每一則都一定要顯示，不然 iPhone 會取消這支手機的通知
self.addEventListener('push', e => { let d = {}; try { d = e.data.json(); } catch { /* 內容看不懂就顯示一般文字 */ } e.waitUntil(self.registration.showNotification(d.title || '旅遊記帳', { body: d.body || '打開看看', icon: 'icon-192.png', badge: 'badge.png', tag: d.tag || [d.hash, d.trip].join(':'), renotify: true, data: d })); });
// 點通知：先把要去的地方記在手機裡，App 打開或醒來時自己來拿（app.js 的 goNow）。iPhone 可能不照網址開、只打開首頁，App 睡著時也會漏掉訊息
self.addEventListener('notificationclick', e => {
  e.notification.close(); const d = { ...e.notification.data, at: Date.now() };
  e.waitUntil(caches.open('trip-v2-go').then(c => c.put('go', new Response(JSON.stringify(d)))).catch(() => { /* 記不下來就只靠網址和訊息 */ }).then(() => self.clients.matchAll({ type: 'window', includeUncontrolled: true })).then(l => { const w = l.find(x => new URL(x.url).pathname.startsWith(new URL('./', location).pathname)); if (!w) return self.clients.openWindow('./' + (d.trip ? '?' + new URLSearchParams({ trip: d.trip, area: d.area || '' }) : '') + '#' + (d.hash || '')); w.postMessage({ go: d }); return w.focus().catch(() => {}); }));
});
async function keep(name, req, max) {
  const c = await caches.open(name), hit = await c.match(req.url); if (hit) return hit;
  const r = await fetch(req.url, { mode: 'cors', credentials: 'omit' });
  if (r.ok) { await c.put(req.url, r.clone()); if (max) { const k = await c.keys(); if (k.length > max) await c.delete(k[0]); } }
  return r;
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  if (u.origin === location.origin) { if (!u.pathname.startsWith(new URL('./', location).pathname)) return; return e.respondWith(caches.open(APP).then(c => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request))); }
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return e.respondWith(keep(FONT, e.request));
  if (u.hostname === 'tile.openstreetmap.org') return e.respondWith(keep(TILE, e.request, 600));
  if (e.request.destination === 'image' && u.pathname.includes('/storage/v1/object/public/')) e.respondWith(keep(PHOTO, e.request, MAX).catch(() => fetch(e.request)));
});
