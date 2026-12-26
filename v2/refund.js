// 退稅清單：一張收據一筆（海關是看整張收據）。期限、下一步、什麼時候提醒、收到的錢怎麼分。只有計算，不碰畫面與網路。
import { addDay, shares, priced } from './core.js';
/* 日本 2026/11/1 起「先付含稅價，離境時海關確認，之後才退錢」（法定）。同一人、同一家、同一天未稅滿 5,000 日圓才能退；
   記帳記的是含稅價，用食品的 8% 換算，含稅 5,400 以下一定不到門檻 */
const SINCE = '2026-11-01', LOW = 5400;
/* 退稅公司由店家指定。days＝購買日起幾天內要登錄，shop＝當天在店裡辦完，left＝離開日本後幾天內要登錄。
   各家規定會變，2026/12/26 查證；規定有變只要改這裡 */
export const FIRMS = [
  { id: 'jtr', n: 'J-TaxRefund', days: 180, how: '掃收據最下面的 QR 碼，用網頁登錄，不用裝 App' },
  { id: 'jpr', n: 'JPrefund', days: 199, how: '掃店員給的 QR 碼，或把號碼拍下來，之後用網頁登錄' },
  { id: 'pie', n: 'PIE VAT', shop: 1, how: '離開店之前就要用 App 辦完，出了店通常不能補辦' },
  { id: 'gb', n: 'Global Blue', left: 21, how: '掃說明單上的 QR 碼登錄，離開日本三週內要選好怎麼退' },
  { id: 'etc', n: '其他', how: '照收據或說明單上寫的方式登錄' }
];
// 稅金通常拿得回幾成 [少, 多]。店家自己決定手續費，沒有官方統一數字；這是 2026/11～12 旅客回報和店家公告整理的，只用來估算
const KEEP = { jtr: [.83, 1], jpr: [.4, .75], pie: [.66, .82], gb: [.75, .85] };
export const tax = (amt, rate = 10) => Math.round(amt * rate / (100 + rate));   // 含稅價裡面的消費稅
export const guess = (amt, id, rate = 10) => { const k = KEEP[id]; return k && amt > 0 ? k.map(x => Math.round(tax(amt, rate) * x / 10) * 10) : null; };
export const firm = id => FIRMS.find(f => f.id === id);
export const on = T => T.cur === 'JPY' && T.end >= SINCE;
export const can = (T, e) => on(T) && e.amt > 0 && e.date >= SINCE && !['交通', '住宿', '門票'].includes(e.cat);   // 在日本用掉的服務不能退
export const of = (T, id) => T.tax.find(x => x.exp?.includes(id));
// 從一筆花費帶入。同一張收據照片拆成的好幾筆，合成一張
export function from(T, e) {
  const l = e.photo ? T.exps.filter(x => x.photo === e.photo && x.date === e.date && x.amt > 0) : [e], jp = l.every(x => x.cur === 'JPY');
  return { shop: e.store || e.name, d: e.date, amt: jp ? l.reduce((s, x) => s + x.amt, 0) : 0, who: T.members.some(m => m.id === e.by) ? e.by : T.me, firm: '', exp: l.map(x => x.id) };
}
export const due = (T, x) => { const f = firm(x.firm); return f?.shop ? x.d : f?.days ? addDay(x.d, f.days) : f?.left ? addDay(T.end, f.left) : ''; };
const sd = d => `${+d.slice(5, 7)}/${+d.slice(8)}`;
export function status(T, x, today) {
  if (x.got) return { k: 'got', t: '收到了' }; if (x.off) return { k: 'off', t: '沒有退到' }; if (x.used) return { k: 'used', t: '有東西用掉了，不能退' };
  if (!x.cus && today > T.end) return { k: 'miss', t: '回國前沒有刷護照的紀錄' };
  if (!x.reg) { const d = due(T, x), shop = firm(x.firm)?.shop; return d && today > d ? { k: 'late', t: shop ? '沒有在店裡辦完' : '登錄期限過了' } : { k: 'reg', t: shop ? '離開店之前要辦完' : '還沒登錄' + (d ? `，${sd(d)} 前要辦` : '') }; }
  return x.cus ? { k: 'wait', t: '等錢退回來' } : { k: 'cus', t: '回國那天刷護照' };
}
// 還沒到門檻時回傳目前加起來多少，其他情況是 0
export function low(T, x) { const l = T.tax.filter(y => y.who === x.who && y.d === x.d && y.shop === x.shop), s = l.reduce((a, y) => a + (+y.amt || 0), 0); return l.every(y => y.amt > 0) && s < LOW ? s : 0; }
// 現在要提醒什麼：shop 在店裡辦完、air 刷護照再託運（eve＝明天；used＝有東西吃掉用掉的收據，官方規定要先跟海關說，不能直接刷機器）、due 還沒登錄（d＝最近的期限）、wait 錢還沒收到
export function nag(T, me, today) {
  if (!on(T)) return []; const l = T.tax.map(x => ({ x, k: status(T, x, today).k })), my = k => l.filter(y => y.k === k && y.x.who === me).map(y => y.x), out = [];
  const shop = my('reg').filter(x => firm(x.firm)?.shop && x.d === today); if (shop.length) out.push({ k: 'shop', l: shop });
  if (today === T.end || today === addDay(T.end, -1)) { const a = l.filter(y => ['reg', 'cus'].includes(y.k) && !y.x.cus).map(y => y.x), u = l.filter(y => y.k === 'used' && !y.x.cus).map(y => y.x), who = T.members.map(m => ({ id: m.id, l: a.filter(x => x.who === m.id), used: u.filter(x => x.who === m.id) })).filter(w => w.l.length || w.used.length); if (who.length) out.push({ k: 'air', eve: today < T.end, who }); }
  if (today > T.end) { const r = my('reg'), w = my('wait'); if (r.length) out.push({ k: 'due', l: r, d: r.map(x => due(T, x)).filter(Boolean).sort()[0] || '' }); if (w.length) out.push({ k: 'wait', l: w }); }
  return out;
}
// 這筆錢要退給誰：照收據上的花費原本怎麼分。沒有連到花費就是護照本人的
export function split(T, x) {
  const w = {}; T.exps.filter(e => x.exp?.includes(e.id)).forEach(e => { const s = shares(e); for (const k in s) w[k] = (w[k] || 0) + s[k]; });
  const l = Object.entries(w).filter(y => y[1] > .5); return l.length ? l : [[x.who, 1]];
}
// 收到的錢記成一筆退款。錢在護照本人手上，所以算他收的
export function back(T, x, { got, pay = '現金', date, me, id }) {
  const l = split(T, x), all = l.reduce((s, y) => s + y[1], 0), src = T.exps.find(e => x.exp?.includes(e.id)), e = { id, name: '退稅：' + x.shop, amt: -got, cur: 'JPY', rate: T.rate, date, time: '', cat: src?.cat || '購物', pay, store: x.shop, note: '', by: x.who, photo: '', created: me, manual: false };
  if (l.length === 1) return priced({ ...e, mode: 'own', parts: [l[0][0]] });
  if (l.every(y => Math.abs(y[1] - l[0][1]) < .5)) return priced({ ...e, mode: 'equal', parts: l.map(y => y[0]) });
  const c = Object.fromEntries(l.map(([k, v]) => [k, Math.floor(got * v / all)])), rest = got - Object.values(c).reduce((a, b) => a + b, 0), big = l.sort((a, b) => b[1] - a[1])[0][0]; c[big] += rest;   // 除不盡的零頭給買最多的人
  return priced({ ...e, mode: 'custom', custom: c });
}
