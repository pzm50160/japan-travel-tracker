// 集章冊：哪些地方可以蓋章，以及印章圖案。只產生文字（SVG），不碰畫面與網路。
import { ll, dist } from './geo.js';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// 看地名猜圖案，由上往下找
const WORDS = [['flag', /道の駅|休息站/], ['spa', /溫泉|温泉|風呂|足湯|砂湯|泡湯/], ['bowl', /麵|らーめん|ラーメン|丼|食堂|燒肉|成吉思汗|餐|咖啡|カフェ|壽司|寿司|居酒屋|亭/], ['fish', /市場|魚|蟹|牡蠣|いか|水族/], ['torii', /神宮|神社|大社|寺/], ['train', /駅|車站|站$|電車|JR/], ['snow', /流冰|流氷|雪|冰/], ['bird', /鶴|鳥|天鵝/], ['paw', /動物|狐|熊|牧場|鹿|貓|狗/],
  ['mount', /山|岳|峠|岬|展望|觀景|纜車|湖|瀑布|滝/], ['ship', /運河|港|船|碼頭|海(?!道)/], ['bag', /商店街|小路|購物|百貨|本舗|本舖|商場|outlet/i], ['hall', /館|監獄|城|塔|公園|中心|センター|遺跡/]];
export const iconOf = n => WORDS.find(([, r]) => r.test(n))?.[0] || 'star';
const ART = {
  flag: '<path d="M14 42V6M14 8h22l-6 7 6 7H14"/>', spa: '<path d="M8 28c0 8 7 13 16 13s16-5 16-13M8 28h32M16 22c-4-5 4-7 0-13M24 22c-4-5 4-7 0-13M32 22c-4-5 4-7 0-13"/>', bowl: '<path d="M6 23h36c0 10-7 17-18 17S6 33 6 23zM14 18c0-6 4-9 10-9s10 3 10 9M33 6l-7 14M39 8l-9 13"/>',
  fish: '<path d="M6 24c8-13 21-13 28 0 -7 13-20 13-28 0zM34 24l9-8v16zM20 15c3 6 3 12 0 18"/><circle cx="13.5" cy="22" r="1.8" fill="currentColor"/>', torii: '<path d="M5 10c12 4 26 4 38 0M9 19h30M14 13v28M34 13v28M24 12v7"/>', train: '<path d="M11 8h26v24H11zM11 21h26M24 8v13M16 41l4-9M32 41l-4-9"/><circle cx="17" cy="26.5" r="1.6" fill="currentColor"/><circle cx="31" cy="26.5" r="1.6" fill="currentColor"/>',
  snow: '<path d="M24 5v38M7.5 14.5l33 19M40.5 14.5l-33 19M19 8l5 5 5-5M19 40l5-5 5 5M8 21l7-2-2-7M40 27l-7 2 2 7M40 21l-7-2 2-7M8 27l7 2-2 7"/>', bird: '<path d="M10 28c0-8 8-12 16-10 4-8 4-12 8-13 4 0 5 3 5 5l5 1-5 2c0 14-6 22-16 22-8 0-13-3-13-7zM22 35l-2 8M29 34l1 9"/><circle cx="35" cy="9.5" r="1.3" fill="currentColor"/>', paw: '<path d="M24 23c7 0 13 8 11 13-2 5-7 2-11 2s-9 3-11-2c-2-5 4-13 11-13z"/><circle cx="10" cy="21" r="4"/><circle cx="19" cy="12" r="4"/><circle cx="30" cy="12" r="4"/><circle cx="39" cy="21" r="4"/>',
  mount: '<path d="M4 38L19 11l9 15 5-7 11 19zM14 20l5 4 4-5"/><circle cx="36" cy="10" r="4"/>', ship: '<path d="M6 28h36l-6 11H12zM13 28V18h20v10M20 18V9h6v9M5 43c4-3 7-3 10 0 4-3 7-3 10 0 4-3 7-3 10 0 3-3 5-3 8-1"/>', bag: '<path d="M9 16h30l3 26H6zM17 20v-6c0-9 14-9 14 0v6"/>', hall: '<path d="M6 19L24 7l18 12zM10 19v17M19 19v17M29 19v17M38 19v17M6 41h36M8 36h32"/>', star: '<path d="M24 5l6 13 14 2-10 10 2 14-12-7-12 7 2-14L4 20l14-2z"/>' };
export const glyph = k => `<g fill="none" stroke="currentColor" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round">${ART[k] || ART.star}</g>`;
const INK = ['#C4392B', '#2C6CA6', '#3A7A48', '#87489C', '#AD5C15', '#AF3468'];
const rnd = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); return () => { h = Math.imul(h ^ h >>> 15, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; };
const wave = (n, r, d) => 'M' + Array.from({ length: n * 2 }, (_, i) => { const a = Math.PI * i / n, q = i % 2 ? r - d : r; return (100 + q * Math.cos(a)).toFixed(1) + ' ' + (100 + q * Math.sin(a)).toFixed(1); }).join('L') + 'Z';
const FRAME = ['<circle cx="100" cy="100" r="92"/><circle cx="100" cy="100" r="83" stroke-width="2"/>', `<path d="${wave(8, 94, 7)}"/><path d="${wave(8, 84, 6)}" stroke-width="2"/>`, `<path d="${wave(28, 94, 6)}"/><circle cx="100" cy="100" r="81" stroke-width="2"/>`, '<rect x="12" y="12" width="176" height="176" rx="26"/><rect x="21" y="21" width="158" height="158" rx="18" stroke-width="2"/>'];
export function stampSvg({ id, n, d, ic }) {
  const r = rnd(id), ink = INK[Math.floor(r() * INK.length)], fr = FRAME[Math.floor(r() * FRAME.length)], rot = (r() * 22 - 11).toFixed(1), name = [...n].length > 10 ? [...n].slice(0, 9).join('') + '…' : n, len = [...name].reduce((s, c) => s + (/[ -~]/.test(c) ? .58 : 1), 0), fs = Math.min(29, 146 / Math.max(len, 1)).toFixed(1), m = 'k' + Math.floor(r() * 1e9).toString(36);
  const dots = Array.from({ length: 26 }, () => `<circle cx="${(r() * 200).toFixed(0)}" cy="${(r() * 200).toFixed(0)}" r="${(r() * 2.2 + .6).toFixed(1)}"/>`).join(''), [y, mo, da] = d.split('-').map(Number);   // 斑駁的小點，像真的印泥
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" role="img" aria-label="${esc(n)}的章" style="color:${ink}"><mask id="${m}"><rect width="200" height="200" fill="#fff"/><g fill="#000">${dots}</g></mask><g transform="rotate(${rot} 100 100)" mask="url(#${m})" fill="none" stroke="${ink}" stroke-width="5">${fr}<g transform="translate(68 28) scale(1.33)">${glyph(ic)}</g><path d="M30 101H170M30 141H170" stroke-width="2.5"/><g fill="${ink}" stroke="none" text-anchor="middle" font-family="Huninn,PingFang TC,Microsoft JhengHei,sans-serif"><text x="100" y="${(121 + fs * .36).toFixed(1)}" font-size="${fs}">${esc(name)}</text><text x="100" y="163" font-size="19">${y}.${mo}.${da}</text></g></g></svg>`;
}
const SKIP = /租車|レンタカー|計程車|ハイヤー|タクシー/, short = s => s.replace(/\s*[（(].*$/, '').trim() || s;
// 每一格：id、名稱、日期、圖案、地點代號；got＝已經蓋的章
export function slots(T) {
  const beds = new Set(T.hotels.map(h => h.spot)), got = new Map(T.stamp.map(s => [s.id, s])), out = [], seen = new Set();
  T.days.forEach(day => day.items.forEach(i => { const s = i.spot && T.spots[i.spot]; if (s ? beds.has(i.spot) || SKIP.test(s.name) : !i.must) return; const id = 'stamp:' + (s ? i.spot : i.id); if (seen.has(id)) return; seen.add(id); const n = short(s ? s.name : i.txt); out.push({ id, n, d: day.date, ic: iconOf(s ? s.name : i.txt), k: s ? i.spot : '', got: got.get(id) || null }); }));
  T.stamp.forEach(s => { if (!seen.has(s.id)) out.push({ id: s.id, n: s.n, d: s.d, ic: s.ic, k: '', got: s }); });
  return out.sort((a, b) => a.d.localeCompare(b.d));
}
// 到站：人在哪個可以蓋章的地點（p 是人的位置，hid 是今天收起來的）。以最近的地點為準，最近的是飯店就不算到了隔壁的景點；相差 100 公尺內分不清楚，先出還沒蓋的
export function arrive(T, p, d, hid = []) {
  if (!p) return null; const far = k => { const q = ll(T.spots[k]); return q ? dist(p, q) : Infinity; }, m = Math.min(...Object.keys(T.spots).map(far)); if (!(m <= 1)) return null;
  const x = slots(T).filter(s => s.k && far(s.k) <= m + .1 && !(s.got?.d < d) && !hid.includes(s.id)).sort((a, b) => !!a.got - !!b.got || far(a.k) - far(b.k))[0]; if (!x) return null;
  const on = T.days.find(y => y.date === d)?.items.find(i => i.spot === x.k); return { ...x, item: on || T.days.flatMap(y => y.items).find(i => i.spot === x.k), on: !!on };
}
export const progress = T => { const l = slots(T); return { got: l.filter(x => x.got).length, all: l.length }; };
