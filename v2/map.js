// 地圖的顯示與播放。地圖套件（Leaflet）第一次打開地圖頁才載入
import { curve, dist } from './geo.js';
export const DAYC = ['#E8836F', '#E0A92E', '#5AA9CC', '#7DB05E', '#A98BC9', '#DE82A7', '#4FA79B', '#C08A5B'];   // 每一天的顏色，輪流用
const RIDE = {   // 移動中的小圖示
  car: '<path d="M5 26h4a5 5 0 0 0 10 0h10a5 5 0 0 0 10 0h4v-8l-8-2-6-7H15l-5 7-5 2z" fill="#F2A497"/><path d="M16 16l3-5h8l4 5z" fill="#E1F0F6"/><circle cx="14" cy="27" r="4" fill="#3E3A39"/><circle cx="34" cy="27" r="4" fill="#3E3A39"/>',
  train: '<rect x="6" y="7" width="36" height="21" rx="6" fill="#F6D27A"/><path d="M11 12h8v7h-8zM23 12h8v7h-8z" fill="#E1F0F6"/><path d="M6 23h36"/><circle cx="15" cy="31" r="3" fill="#3E3A39"/><circle cx="33" cy="31" r="3" fill="#3E3A39"/>',
  bus: '<rect x="5" y="7" width="38" height="21" rx="4" fill="#B9DAA5"/><path d="M9 11h7v7H9zM19 11h7v7h-7zM29 11h10v7H29z" fill="#E1F0F6"/><circle cx="14" cy="29" r="4" fill="#3E3A39"/><circle cx="34" cy="29" r="4" fill="#3E3A39"/>',
  ship: '<path d="M4 23h40l-6 11H10z" fill="#F2A497"/><path d="M12 23v-8h20l4 8z" fill="#fff"/><path d="M20 15V7h7v8" fill="#F6D27A"/>',
  plane: '<path d="M4 21l14-2L28 5h6l-5 15 11-1 4-5h3l-2 8 2 8h-3l-4-5-11-1 5 14h-6L18 25 4 23z" fill="#fff"/>',
  walk: '<circle cx="24" cy="8" r="5" fill="#F6D27A"/><path d="M24 14v12M24 26l-6 10M24 26l7 9M24 17l-8 5M24 17l8 4" fill="none" stroke-width="4"/>' };
export const rideOf = tr => /飛機/.test(tr) ? 'plane' : /船/.test(tr) ? 'ship' : /JR|地下鐵|市電|電車|鐵|纜車/.test(tr) ? 'train' : /巴士|導覽車/.test(tr) ? 'bus' : /步行/.test(tr) ? 'walk' : 'car';
export const legRide = (a, b, tr) => !tr && dist(a, b) > 200 ? 'plane' : rideOf(tr || '');   // 沒寫怎麼去：超過 200 公里當作飛過去
// 出發前預載的執行核心：逐一抓進快取。save(url) 回傳是否「新存了一張」；抓不到就跳過，signal 中止就停。回傳新存張數。
export async function preload(urls, { save, onProgress, signal, limit = 4 } = {}) {
  let i = 0, done = 0, ok = 0; const n = urls.length;
  const work = async () => { while (i < n) { if (signal?.aborted) return; const u = urls[i++]; try { if (await save(u)) ok++; } catch { /* 這張抓不到就跳過 */ } done++; onProgress?.(done, n); } };
  await Promise.all(Array.from({ length: Math.min(limit, n) || 0 }, work));
  return ok;
}
export const rideSvg = k => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 40" stroke="#3E3A39" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">${RIDE[k]}</svg>`;
let lib = null; const load = () => lib ||= new Promise((ok, no) => { const l = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'leaflet.css' }), s = Object.assign(document.createElement('script'), { src: 'leaflet.js', onload: () => ok(window.L), onerror: () => { lib = null; s.remove(); no(new Error('地圖載入失敗')); } }); document.head.append(l, s); });
export async function openMap(el, { tile, esc, onPin, onTap }) {
  const L = await load(), m = L.map(el, { zoomControl: false, zoomSnap: 0, zoomDelta: 1, attributionControl: true }).setView([36, 138], 4), lay = L.layerGroup().addTo(m); let stops = [], my = null, run = null;
  L.control.zoom({ position: 'topright', zoomInTitle: '放大', zoomOutTitle: '縮小' }).addTo(m); m.attributionControl.setPrefix(false); L.tileLayer(tile, { maxZoom: 19, crossOrigin: 'anonymous', attribution: '地圖 © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(m); m.on('click', e => onTap([e.latlng.lat, e.latlng.lng]));
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches, icon = (html, w, h, cls) => L.divIcon({ html, className: cls, iconSize: [w, h], iconAnchor: [w / 2, h] });
  const api = {
    resize: () => m.invalidateSize({ pan: false }), look: p => m.setView(p, 15),
    fit() { if (stops.length) m.fitBounds(L.latLngBounds(stops.map(s => s.p)), { padding: [44, 44], maxZoom: 15, animate: false }); },
    draw(s) {
      const sig = JSON.stringify(s.map(x => [x.k, x.p, x.name, x.day, x.stamp])); if (sig === api.sig) return; api.sig = sig; stops = s; lay.clearLayers(); el.classList.toggle('many', s.length > 15);
      for (let i = 1; i < s.length; i++) { const c = curve(s[i - 1].p, s[i].p); L.polyline(c, { color: '#3E3A39', weight: s.length > 15 ? 4.4 : 6, opacity: .85, smoothFactor: .3, interactive: false }).addTo(lay); L.polyline(c, { color: DAYC[s[i].day % DAYC.length], weight: s.length > 15 ? 2.2 : 3.2, smoothFactor: .3, interactive: false }).addTo(lay); }
      const seen = new Set(); s.forEach((x, i) => { if (seen.has(x.k)) return; seen.add(x.k); L.marker(x.p, { icon: icon(`<i style="background:${DAYC[x.day % DAYC.length]}"></i><span>${x.stamp ? '✓' : i + 1}</span>`, 34, 40, 'pin'), title: x.name, alt: x.name, keyboard: true, zIndexOffset: -i }).on('click', () => onPin(x.k)).addTo(lay); });
    },
    me(p) { my?.remove(); my = L.marker(p, { icon: L.divIcon({ className: 'here', iconSize: [22, 22] }), interactive: false }).addTo(m); m.setView(p, Math.max(m.getZoom(), 12)); },
    pause(v) { if (run) { run.pause = v; if (v) m.stop(); else run.resume?.(); } }, stop() { if (run) { run.dead = true; run.pause = false; m.stop(); run.resume?.(); } },
    // 沿路線走一遍。每到一站呼叫 onStep；回傳的 Promise 在走完或停止時結束
    async play(s, onStep) {
      api.stop(); const r = run = { pause: false, dead: false }, held = () => new Promise(ok => { r.resume = () => { r.resume = null; ok(); }; }), ride = L.marker(s[0].p, { icon: icon(rideSvg('walk'), 58, 48, 'rider'), interactive: false, zIndexOffset: 1000 }).addTo(m); let kind = '';
      const zoomTo = (a, b) => Math.min(14, m.getBoundsZoom(L.latLngBounds([a, b]).pad(.45)));
      const rest = async ms => { let left = ms; while (left > 0 && !r.dead) { if (r.pause) await held(); const t = Math.min(left, 100); await new Promise(k => setTimeout(k, t)); if (!r.pause) left -= t; } };
      m.setView(s[0].p, s[1] ? zoomTo(s[0].p, s[1].p) : 14, { animate: false }); onStep(s[0]); await rest(1300);
      for (let i = 1; i < s.length && !r.dead; i++) {
        const a = s[i - 1], b = s[i], c = curve(a.p, b.p, 80), sec = still() ? 0 : Math.min(3.2, 1 + Math.log1p(dist(a.p, b.p)) / 2.6), k = legRide(a.p, b.p, b.tr || (b.stay ? a.tr : '')); if (k !== kind) { kind = k; ride.setIcon(icon(rideSvg(k), 58, 48, 'rider')); } ride.getElement()?.classList.toggle('flip', b.p[1] < a.p[1]);
        let done = 0, t0 = performance.now(); const z = zoomTo(a.p, b.p), fly = () => m.flyTo(b.p, z, { duration: Math.max(.2, sec * (1 - done)), easeLinearity: .4 }); if (sec) fly(); else m.setView(b.p, z, { animate: false });
        while (sec && done < 1 && !r.dead) { if (r.pause) { await held(); t0 = performance.now() - done * sec * 1000; if (!r.dead) fly(); } await new Promise(k => { let f = 0; const go = () => { if (!f) { f = 1; k(); } }; requestAnimationFrame(go); setTimeout(go, 120); }); if (r.pause) continue; done = Math.min(1, (performance.now() - t0) / 1000 / sec); const e = done < .5 ? 2 * done * done : 1 - (2 - 2 * done) ** 2 / 2; ride.setLatLng(c[Math.round(e * 80)]); }
        ride.setLatLng(b.p); if (!r.dead) { onStep(b); await rest(1500); }
      }
      ride.remove(); if (run === r) run = null;
    }
  };
  return api;
}
