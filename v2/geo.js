// 地圖用的純計算：座標、距離、投影、路線順序。不碰畫面與網路。
import { stayOf, clock, addDay } from './core.js';
// 地點的座標存成文字「緯度,經度」，跟地點的其他欄位一樣可以直接存檔
export function ll(s) { const m = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/.exec(s?.ll || ''); return m && Math.abs(m[1]) <= 85 && Math.abs(m[2]) <= 180 ? [+m[1], +m[2]] : null; }
export const llText = p => p.map(v => +v.toFixed(5)).join(',');
const R = Math.PI / 180;
export function dist([a, b], [c, d]) { const h = Math.sin((c - a) * R / 2) ** 2 + Math.cos(a * R) * Math.cos(c * R) * Math.sin((d - b) * R / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); }   // 公里
export const km = v => v < 1 ? Math.round(v * 100) * 10 + ' 公尺' : v < 10 ? v.toFixed(1) + ' 公里' : Math.round(v).toLocaleString() + ' 公里';

/* ── 找座標 ── */
export function queries(s) {
  const n = (s.name || '').trim(), m = /^(.*?)[（(](.+?)[)）]\s*$/.exec(n), a = (s.addr || '').trim(), near = a.replace(/\s*[\d０-９一二三四五六七八九十]+(?:丁目|番|号|號|[-－‐ー−]).*$/, ''), inner = m && (m[2].length > 3 || /[ぁ-んァ-ヶ]/.test(m[2])) ? m[2] : '';
  return [...new Set([s.q, n, m?.[1], inner, a, near].map(x => (x || '').trim()).filter(x => x.length > 1))];
}
export function choose(res, anchor, max = 120) {   // max：離當天其他行程超過這個公里數，就當作找錯了
  const a = (res || []).map(r => [+r.lat, +r.lon]).filter(p => p.every(isFinite)); if (!a.length) return null; if (!anchor) return a[0];
  const b = a.sort((x, y) => dist(x, anchor) - dist(y, anchor))[0]; return dist(b, anchor) <= max ? b : null;
}
// 打地名查到的結果，整理成給人挑的清單：名稱、從大到小的地址、位置。同名又在 2 公里內的（車站的出口、站牌）只留第一筆
export function found(res) {
  const out = []; for (const r of res || []) {
    const p = [+r.lat, +r.lon], s = String(r.display_name || '').split(', ').map(x => x.split('/').pop()), n = r.name || s[0]; if (!n || !p.every(isFinite)) continue; const k = n.replace(/\s*[（(].*$/, '') || n; if (out.some(x => x.k === k && dist(x.p, p) < 2)) continue;
    const a = s.slice(1, -1); if (/^[\d-]{3,8}$/.test(a.at(-1))) a.pop(); const b = a.filter(x => !/(地方|振[兴興]局|次分區)$/.test(x)); out.push({ k, n, a: /[\u3040-\u9fff]/.test(b.join('')) ? b.reverse().join('') : b.join(', '), p });
  }
  return out.slice(0, 6).map(({ n, a, p }) => ({ n, a, p }));
}
// 查到的跟打的字有沒有連續兩個字一樣；查詢服務找不到時，有時會回一堆無關的地方
export function alike(q, l) { const s = v => v.replace(/台/g, '臺'), k = s(q).match(/[\u3040-\u9fff]+/g)?.flatMap(w => Array.from({ length: w.length - 1 }, (_, i) => w.slice(i, i + 2))) || []; return !k.length || l.some(x => k.some(w => s(x.n + ' ' + x.a).includes(w))); }
const used = T => { const r = new Map(); T.days.forEach((d, i) => { d.items.forEach(x => { if (x.spot && T.spots[x.spot] && !r.has(x.spot)) r.set(x.spot, i); }); const h = stayOf(T, d.date); if (h?.spot && T.spots[h.spot] && !r.has(h.spot)) r.set(h.spot, i); }); return r; };
export const missing = T => [...used(T)].filter(([k]) => !ll(T.spots[k])).map(([k, i]) => ({ k, day: i, area: T.days[i].area || '' }));
// 這個地點大概在哪：同一天已經有位置的地點取平均，沒有就用那個地區的天氣地點，再沒有就看前後一天
export function anchor(T, k) {
  const i = used(T).get(k); if (i == null) return null; const on = d => (d?.items || []).map(x => x.spot).concat(d ? stayOf(T, d.date)?.spot : []).filter(s => s && s !== k).map(s => ll(T.spots[s])).filter(Boolean);
  const avg = a => a.length ? [0, 1].map(j => a.reduce((s, p) => s + p[j], 0) / a.length) : null, w = T.wx.find(x => (x.area || '') === (T.days[i].area || ''));
  return avg(on(T.days[i])) || (w ? [w.lat, w.lon] : null) || (T.days[i].area ? avg(T.days.filter(d => d.area === T.days[i].area).flatMap(on)) : null);
}

/* ── 路線 ── */
export function stops(T, only) {
  const out = [];
  T.days.forEach((d, day) => {
    if (only != null && only !== day) return; let last = null; const put = (k, x) => { const p = ll(T.spots[k]); if (!p || k === last) return; last = k; out.push({ day, date: d.date, k, p, name: T.spots[k].name || '', t: '', txt: '', tr: '', stay: false, ...x }); };
    d.items.forEach(i => { if (i.spot && T.spots[i.spot]) put(i.spot, { t: i.t || '', txt: i.txt, tr: i.tr?.[0] || '', id: i.id, must: !!i.must }); });
    const h = stayOf(T, d.date); if (h?.spot && T.spots[h.spot]) put(h.spot, { stay: true });
  });
  return out;
}
// 一個地區用哪個景點當代表（查天氣用）：離其他景點最近的那一個。移動日常先在上一個城市還車，用第一站會查到別的城市。住宿不算
export function heart(T, area) {
  const a = [...new Map(stops(T).filter(s => (T.days[s.day].area || '') === area && !s.stay && !T.hotels.some(h => h.spot === s.k)).map(s => [s.k, s])).values()], sum = s => a.reduce((v, x) => v + dist(s.p, x.p), 0);
  return a.reduce((b, s) => !b || sum(s) < sum(b) - 1e-6 ? s : b, null);
}
export const pathKm = s => s.reduce((v, x, i) => i ? v + dist(s[i - 1].p, x.p) : 0, 0);
// 兩點之間畫成微微彎的線，來回時不會疊在一起
export function curve(a, b, n = 24, bend = .16) { const c = [(a[0] + b[0]) / 2 + (b[1] - a[1]) * bend, (a[1] + b[1]) / 2 - (b[0] - a[0]) * bend]; return Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return t === 0 ? [...a] : t === 1 ? [...b] : [0, 1].map(j => (1 - t) ** 2 * a[j] + 2 * t * (1 - t) * c[j] + t * t * b[j]); }); }

/* ── 投影（標準的網路地圖圖磚） ── */
export const proj = ([a, o], z) => { const n = 256 * 2 ** z; return [(o + 180) / 360 * n, (1 - Math.asinh(Math.tan(a * R)) / Math.PI) / 2 * n]; };
export const unproj = ([x, y], z) => { const n = 256 * 2 ** z; return [Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) / R, x / n * 360 - 180]; };
export function fit(ps, w, h, pad, max = 14) { const q = ps.map(p => proj(p, 0)), lo = [0, 1].map(j => Math.min(...q.map(p => p[j]))), hi = [0, 1].map(j => Math.max(...q.map(p => p[j]))); const z = Math.min(max, Math.log2((w - 2 * pad) / Math.max(hi[0] - lo[0], 1e-9)), Math.log2((h - 2 * pad) / Math.max(hi[1] - lo[1], 1e-9))); return { c: unproj([(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2], 0), z: Math.max(2, z) }; }
// 出發前要預抓的地圖圖磚 {z,x,y}（去重）。涵蓋兩種看法：
//   概覽級＝塞得下一頁的那個縮放，整片都抓（離線看得到整趟範圍）；細節級＝每一站周邊九宮格（看各站附近）。
export function tiles(ps, { wide = 4, tall = 6, detail = 14, around = 1, cap = 600 } = {}) {
  if (!ps.length) return [];
  const seen = new Map(), add = (z, x, y) => { const n = 2 ** z; if (y < 0 || y >= n) return; x = ((x % n) + n) % n; seen.set(z + '/' + x + '/' + y, { z, x, y }); };
  const span = z => { const q = ps.map(p => proj(p, z).map(v => Math.floor(v / 256))), xs = q.map(p => p[0]), ys = q.map(p => p[1]); return { x0: Math.min(...xs), y0: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs) + 1, h: Math.max(...ys) - Math.min(...ys) + 1 }; };
  let ov = 2; for (let z = 2; z <= detail; z++) { const s = span(z); if (s.w <= wide && s.h <= tall) ov = z; else break; }
  const o = span(ov); for (let x = o.x0; x < o.x0 + o.w; x++) for (let y = o.y0; y < o.y0 + o.h; y++) add(ov, x, y);
  for (const p of ps) { const [px, py] = proj(p, detail).map(v => Math.floor(v / 256)); for (let dx = -around; dx <= around; dx++) for (let dy = -around; dy <= around; dy++) add(detail, px + dx, py + dy); }
  const out = [...seen.values()]; return out.length > cap ? out.slice(0, cap) : out;
}

/* ── 封面跟著人走 ── */
// 人在哪個景點、離下一站多遠；離整趟行程都很遠（例如還在台灣）就不說
export function around(T, p, next) {
  const [n, d] = Object.values(T.spots).reduce((b, s) => { const q = ll(s), d = q && dist(p, q); return q && d < b[1] ? [s.name, d] : b; }, ['', Infinity]); if (d > 150) return null;
  const q = next?.spot && ll(T.spots[next.spot]), k = q && dist(p, q), nm = n.replace(/\s*[（(].*$/, '') || n, s = !q ? '' : k <= .5 ? '下一站就在這裡' : '離下一站直線 ' + km(k);
  return d <= 1 ? { t: '在' + nm, s } : d <= 15 ? { t: `在${nm}附近`, s } : s ? { t: '在路上', s } : null;
}
export const closest = (l, p, max) => l.reduce(([b, m], x) => { const d = dist(p, [x.lat, x.lon]); return d <= m ? [x, d] : [b, m]; }, [null, max])[0];

/* ── 副駕模式 ── */
// 這天要開去的地方，照順序；沒有地點的項目不算，晚上回住宿排最後（m 是預定幾分，沒寫時間就是 null）
export function legs(T, date) {
  const d = T.days.find(x => x.date === date); if (!d) return []; const c = clock(d.items), h = stayOf(T, date)?.spot, out = [], put = x => { if (T.spots[x.k] && x.k !== out.at(-1)?.k) out.push({ ...x, date }); };
  d.items.forEach((i, n) => put({ id: i.id, k: i.spot, m: c[n], t: i.t || '', txt: i.txt, sub: i.sub || '', tr: i.tr?.[0] || '' })); if (h) put({ id: 'stay:' + date, k: h, m: null, t: '', txt: '回住宿', sub: '', tr: '' }); return out;
}
// 現在該往哪一站開。p 是人的位置；keep 是上次看到的那一站 { d, id, min 最後看到的時間, man 自己換的, near 換的時候人就在旁邊 }
// 路上晚到了不能自己跳到再下一站，所以知道人在哪時，畫面開著就一直是同一站，開到 500 公尺內才往下
export function ahead(T, date, min, p, keep) {
  const L = legs(T, date), far = k => { const q = p && ll(T.spots[k]); return q ? dist(p, q) : Infinity; }, here = k => far(k) <= .5, past = x => !!x && x.m != null && x.m <= min;
  let i = Math.min(L.findLastIndex(past) + 1, Math.max(L.length - 1, 0)), at = ''; const k = keep?.d === date && keep.min <= min ? L.findIndex(x => x.id === keep.id) : -1, ago = min - keep?.min, on = L.findLastIndex(x => past(x) && here(x.k)), bed = stayOf(T, addDay(date, -1))?.spot;
  if (k >= 0 && keep.man && ago < 120) i = k; else if (on >= 0) i = on + 1; else if (bed && min < 720 && here(bed)) i = 0; else if (k >= 0 && (p && ago < 30 || !past(L[k + 1]))) i = k;
  if (!(k === i && keep.man && keep.near)) while (i < L.length && here(L[i].k)) at = L[i++].k;
  const x = L[i] || T.days.filter(d => d.date > date).map(d => legs(T, d.date)[0]).find(Boolean) || null, km = x ? far(x.k) : Infinity; return { x, at: at || (on >= 0 ? L[on].k : ''), km: km < Infinity ? km : null, prev: L[i - 1]?.id || '', next: L[i + 1]?.id || '' };
}
