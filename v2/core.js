// 純計算：日期、算帳、收據、牌局、資料格式轉換。不碰畫面與網路，tests/ 會直接測這支。

/* ── 日期與金額 ── */
// 不可用 toISOString()，那是 UTC，台灣凌晨會變成前一天
export const local = d => d.toLocaleDateString('en-CA');
export const D = s => new Date(s + 'T00:00:00');
export const addDay = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return local(d); };
export const diffDay = (a, b) => Math.round((D(b) - D(a)) / 864e5);
export const md = s => s ? +s.slice(5, 7) + '/' + +s.slice(8) : '';
export const wd = s => '日一二三四五六'[D(s).getDay()];
export const uid = p => p + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 10);
const toMin = t => { const m = /^(\d{1,2}):(\d{2})$/.exec((t || '').trim()); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null; };
const toTime = v => v == null || isNaN(v) ? '' : String(Math.floor(v / 60)).padStart(2, '0') + ':' + String(Math.floor(v % 60)).padStart(2, '0');
export { toMin, toTime };
// 名稱、符號、建立旅程時預填的概略匯率（使用者可改）、國家
export const CUR = { JPY: ['日圓', '¥', .21], KRW: ['韓元', '₩', .023], THB: ['泰銖', '฿', .93], CNY: ['人民幣', 'CN¥', 4.5], HKD: ['港幣', 'HK$', 4.1], SGD: ['新幣', 'S$', 24], USD: ['美元', 'US$', 32], EUR: ['歐元', '€', 35], GBP: ['英鎊', '£', 41], AUD: ['澳幣', 'A$', 21], TWD: ['台幣', 'NT$', 1] };
export const fmt = (n, c) => (n < 0 ? '−' : '') + (CUR[c]?.[1] ?? c + ' ') + Math.abs(+(+n).toFixed(['JPY', 'KRW', 'TWD'].includes(c) ? 0 : 2)).toLocaleString();

/* ── 帳目：資料庫欄位 ⇄ 畫面用的格式 ── */
const OLD_RATE = .206;   // 舊版在旅程沒設匯率時的預設值，要一致金額才對得上
const near = (r, a, twd) => r > 0 && Math.abs(Math.round(a * r) - twd) <= 1;
export function expModel(r, trip) {
  const amt = +r.amount || 0, cur = r.currency || 'JPY', tr = +trip.rate || OLD_RATE;
  const twd = +r.amount_twd || (cur === 'TWD' ? amt : Math.round(amt * tr));
  const rate = cur === 'TWD' ? 1 : near(+r.rate, amt, twd) ? +r.rate : near(tr, amt, twd) ? tr : amt ? twd / amt : tr;
  const e = { id: r.id, name: r.name || '', amt, cur, twd, rate, date: r.date, time: toTime(r.time_min), cat: r.cat, pay: r.pay, store: r.store || '', note: r.notes || '', by: r.payer_id, photo: r.photo_url || '', created: r.created_by, ord: r.sort_order ?? null, manual: !!r.sort_manual, at: r.created_at || '' };
  const p = r.participants || {};
  if (r.split_mode === 'custom') { const c = Object.fromEntries(Object.entries(p).filter(([, v]) => parseFloat(v) > 0).map(([k, v]) => [k, parseFloat(v)])); if (Object.keys(c).length) return { ...e, mode: 'custom', custom: c, parts: Object.keys(c) }; }
  const parts = r.split_mode === 'payer' || r.split_mode === 'custom' ? [] : Object.keys(p).filter(k => p[k]);
  return parts.length > 1 ? { ...e, mode: 'equal', parts } : { ...e, mode: 'own', parts: [parts[0] || r.payer_id] };
}
export function expRow(e) {
  const self = e.mode === 'own' && e.parts[0] === e.by;
  return { name: e.name, amount: e.amt, amount_original: e.amt, amount_twd: e.twd, rate: e.rate, currency: e.cur, date: e.date, time_min: toMin(e.time), sort_order: e.ord ?? null, sort_manual: !!e.manual,
    cat: e.cat, pay: e.pay, store: e.store || '', notes: e.note || null, payer_id: e.by, photo_url: e.photo || null, created_by: e.created ?? null,
    split_mode: self ? 'payer' : e.mode === 'custom' ? 'custom' : 'equal', participants: self ? {} : e.mode === 'custom' ? e.custom : Object.fromEntries(e.parts.map(k => [k, true])) };
}
// 存檔前整理：金額轉數字、把台幣金額固定下來（之後改匯率不會影響這筆）
export function priced(e) {
  const amt = +e.amt, rate = e.cur === 'TWD' ? 1 : +e.rate, o = { ...e, amt, rate, twd: e.cur === 'TWD' ? amt : Math.round(amt * rate) };
  if (e.mode === 'custom') { o.custom = Object.fromEntries(Object.entries(e.custom || {}).filter(([, v]) => +v > 0).map(([k, v]) => [k, +v])); o.parts = Object.keys(o.custom); } else delete o.custom;
  return o;
}
// 自訂分攤：沒填的人平均分掉剩下的金額。回傳 null＝加起來不對
export function fillCustom(amt, c, ids) {
  const blank = ids.filter(k => c[k] === '' || c[k] == null), rest = amt - ids.reduce((a, k) => a + (+c[k] || 0), 0), out = Object.fromEntries(ids.map(k => [k, +c[k] || 0]));
  if (!blank.length) return Math.abs(rest) <= 1 ? out : null;
  if (rest < 0) return null;
  const f = Number.isInteger(amt) ? 1 : 100, each = Math.floor(rest / blank.length * f) / f; blank.forEach((k, i) => out[k] = i ? each : +(rest - each * (blank.length - 1)).toFixed(2)); return out;
}
export function shares(e) {
  const r = {};
  // 自訂金額以比例分配台幣總額，各人加起來一定等於這筆
  if (e.mode === 'custom') { const s = Object.values(e.custom).reduce((a, v) => a + v, 0); for (const k in e.custom) r[k] = e.twd * e.custom[k] / s; return r; }
  e.parts.forEach(k => r[k] = e.twd / e.parts.length); return r;
}
export function nets(T) {
  const n = {}, add = (k, v) => n[k] = (n[k] || 0) + v; T.members.forEach(m => n[m.id] = 0);
  T.exps.forEach(e => { add(e.by, e.twd); const s = shares(e); for (const k in s) add(k, -s[k]); });
  T.settles.forEach(s => { add(s.from, s.amt); add(s.to, -s.amt); });
  return n;
}
export function plan(n) {
  const c = [], d = [], out = [];
  for (const k in n) n[k] > .5 ? c.push([k, n[k]]) : n[k] < -.5 && d.push([k, -n[k]]);
  c.sort((a, b) => b[1] - a[1]); d.sort((a, b) => b[1] - a[1]);
  while (c.length && d.length) { const v = Math.min(c[0][1], d[0][1]); if (Math.round(v)) out.push({ from: d[0][0], to: c[0][0], amt: Math.round(v) }); c[0][1] -= v; d[0][1] -= v; if (c[0][1] < .5) c.shift(); if (d[0][1] < .5) d.shift(); }
  return out;
}
export const loc = (e, T) => e.cur === T.cur ? e.amt : e.twd / (T.rate || 1);   // 換成當地貨幣
// 整趟所有雲端照片網址（給出發前離線預載）：封面、頭像、花費（含收據）、集章、動物、日記、牌局，去重。
// 只收存在雲端儲存的照片；內建插畫（art/*.svg）已經在程式快取裡，不必再抓。
export const tripPhotos = T => [...new Set([
  ...(T.covers || []), ...(T.members || []).map(m => m.a), ...(T.exps || []).map(e => e.photo),
  ...(T.stamp || []).map(s => s.ph), ...(T.snap || []).map(s => s.ph), ...(T.wild || []).map(s => s.ph), ...(T.diary || []).flatMap(d => d.ph || []), ...(T.games || []).flatMap(g => (g.players || []).map(p => p.a)),
].filter(u => typeof u === 'string' && u.includes('/storage/v1/object/public/')))];
export const byOrder = (a, b) => (a.ord ?? Infinity) === (b.ord ?? Infinity) ? (b.at || '9').localeCompare(a.at || '9') || b.id.localeCompare(a.id) : (a.ord ?? Infinity) - (b.ord ?? Infinity);

/* ── 收據 ── */
const qty = i => i.quantity || 1, itemSum = a => a.reduce((s, i) => s + qty(i) * i.price, 0);
// 校正 AI 常見錯誤：把「行小計」當成單價、把交易編號當成日期
export function fixReceipt(p, today) {
  p.items = (p.items || []).filter(i => +i.price); p.items.forEach(i => { i.price = +i.price; i.quantity = +i.quantity || 1; });
  const sum = itemSum(p.items), inc = p.tax_included === true, ref = inc ? p.total || sum : p.subtotal || p.total || sum, want = ref + (p.discount || 0);
  if (p.items.length && ref && sum > want + Math.max(want * .01, 2)) {
    const d = sum - want, multi = p.items.filter(i => i.quantity > 1), one = multi.find(i => Math.abs(i.price * (i.quantity - 1) - d) <= Math.max(d * .03, 3));
    if (one) { one.price = Math.round(one.price / one.quantity); p.priceFixed = true; }
    else if (multi.length && Math.abs(p.items.reduce((s, i) => s + i.price, 0) - want) <= Math.max(want * .02, 3)) { multi.forEach(i => i.price = Math.round(i.price / i.quantity)); p.priceFixed = true; }
    else p.mismatch = true;
  }
  const ok = /^\d{4}-\d{2}-\d{2}$/.test(p.date || '') && Math.abs(diffDay(today, p.date)) <= 365;
  if (!ok) { p.dateFixed = p.date || '沒讀到'; p.date = today; }
  return p;
}
export const receiptTotal = p => { const all = itemSum(p.items), inc = p.items.filter(i => i.owner_id !== 'NONE'), full = p.total || all; return inc.length === p.items.length || all <= 0 ? full : Math.round(full * itemSum(inc) / all); };
// 依「這項是誰的」拆成幾筆帳。owner_id：ALL＝大家平分、NONE＝不列入、其他＝成員；settled＝他已經把錢給我
export function receiptExps(p, { me, members, rate, cur, nowMin, id, photo = '' }) {
  const inc = p.items.filter(i => i.owner_id !== 'NONE'); if (!inc.length) return [];
  const g = {}, sub = itemSum(inc), total = receiptTotal(p), sym = CUR[cur][1], n = v => sym + v.toLocaleString();
  inc.forEach(i => { const o = i.owner_id || me; (g[o !== 'ALL' && i.settled && o !== me ? o + '|s' : o] ??= []).push(i); });
  const E = Object.entries(g); let used = 0;
  const cat = p.category || '購物', time = toMin(p.time);
  return E.map(([k, items], x) => {
    const paid = k.endsWith('|s'), o = paid ? k.slice(0, -2) : k;
    const amt = x < E.length - 1 ? (sub > 0 ? Math.round(total * itemSum(items) / sub) : Math.round(total / E.length)) : total - used; used += amt;   // 最後一組吸收四捨五入的差
    const tax = p.tax && E.length === 1 ? `\n含稅合計 ${n(total)}（稅 ${n(p.tax)}${p.discount ? ' 折扣 −' + n(p.discount) : ''}）` : '';
    const note = items.map(i => qty(i) > 1 ? `${i.name_zh} ${n(i.price)}×${qty(i)} = ${n(qty(i) * i.price)}` : `${i.name_zh} ${n(i.price)}`).join('\n') + tax;
    return priced({ id: id(), name: p.store_name_zh || items[0].name_zh || '收據', amt, cur, rate, date: p.date, time: toTime(time), ord: time ?? nowMin, manual: false, cat, pay: p.payment || '現金', store: p.store_name_zh || '', note, by: paid ? o : me, created: me, photo,
      mode: o === 'ALL' && members.length > 1 ? 'equal' : 'own', parts: o === 'ALL' ? members.map(m => m.id) : [o] });
  });
}

/* ── 排序：順序本來就對的不動，被移動的和沒有值的才用前後內插 ── */
export function reorder(list, moved, key = 'o') {
  let last = -Infinity; const keep = list.map(i => { const v = i[key]; if (i.id !== moved && v != null && v > last) { last = v; return true; } return false; });
  list.forEach((it, i) => {
    if (keep[i]) return;
    const lo = i ? list[i - 1][key] : null, h = keep.indexOf(true, i + 1), hi = h > 0 ? list[h][key] : null;
    it[key] = lo != null && hi != null ? lo + (hi - lo) / (h - i + 1) : lo != null ? lo + 1 : hi != null ? hi - (h - i) : 720 + i;
  });
  return list;
}

/* ── 行程時間 ── */
// 一天裡每項的分鐘數。晚上之後接著凌晨的項目算隔天（22:00 出發 → 04:20 報到），所以可能超過 1440；沒填時間是 null
export function clock(items) {
  let prev = null, day = 0;
  return items.map(i => { const m = toMin(i.t); if (m == null) return null; if (!day && prev != null && prev >= 1080 && m < 360) day = 1440; prev = m; return m + (day && m < 1080 ? day : 0); });
}
// 現在之後的下一項：先看昨天清單裡過了午夜的，再看今天，今天結束了就看明天第一項
export function nextUp(T, date, min) {
  const at = (d, f) => { const items = T.days.find(x => x.date === d)?.items || [], c = clock(items); return items.map((item, i) => ({ item, date: d, m: c[i] })).filter(x => x.m != null && f(x.m)).sort((a, b) => a.m - b.m)[0] || null; };
  return at(addDay(date, -1), m => m - 1440 > min) || at(date, m => m > min) || at(addDay(date, 1), () => true);
}

/* ── 牌局 ── */
export function gstat(players, rounds) {
  return players.map(p => {
    const o = { p, tot: 0, win: 0, lose: 0, n: 0, best: -Infinity, worst: Infinity, streak: 0, now: 0, last: 0 }; let l = 0;
    rounds.forEach(r => {
      if (!(p.id in r.s)) { o.now = l = 0; return; }
      const v = r.s[p.id]; o.n++; o.tot += v; o.best = Math.max(o.best, v); o.worst = Math.min(o.worst, v);
      if (v > 0) { o.win++; o.streak = Math.max(o.streak, ++o.now); } else { o.now = 0; if (v < 0) o.lose++; }
      if (v < 0 && v === Math.min(...Object.values(r.s))) o.last = Math.max(o.last, ++l); else l = 0;
    });
    return o;
  }).sort((a, b) => b.tot - a.tot);
}
// 全部場次合併來算：同一位旅伴（或同名的自訂玩家）視為同一人
export function allGames(games) {
  const ps = new Map(), rounds = [];
  games.forEach(g => { const k = {}; g.players.forEach(p => { k[p.id] = p.ref || '名:' + p.n; if (!ps.has(k[p.id])) ps.set(k[p.id], { ...p, id: k[p.id] }); }); g.rounds.forEach(r => rounds.push({ ...r, s: Object.fromEntries(Object.entries(r.s).map(([a, v]) => [k[a] || a, v])) })); });
  return { id: 'all', name: '全部場次', players: [...ps.values()], rounds };
}
// 舊版牌局（trips.game_data，含更早沒有場次的格式）。編號固定，重複轉入會是同一筆
export function importGames(gd, pre = '') {
  const ss = gd?.sessions?.length ? gd.sessions : gd?.players?.length || gd?.rounds?.length ? [{ id: 'sess_1', name: '第 1 場', players: gd.players, rounds: gd.rounds }] : [];
  return ss.map(s => ({ id: `g:${pre}${s.id}`, name: s.name || '牌局', date: s.date || s.rounds?.[0]?.date || '', players: (s.players || []).map(p => ({ id: p.id, ref: p.ref_id || '', n: p.name || '', e: p.emoji || '', a: p.avatar_url || '' })), rounds: (s.rounds || []).map(r => ({ id: `r:${pre}${r.id}`, date: r.date || '', s: Object.fromEntries(Object.entries(r.scores || {}).map(([k, v]) => [k, +v || 0])) })) }));
}

/* ── 旅程：資料列 ⇄ 畫面用的整份資料 ── */
const clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== false && !(Array.isArray(v) && !v.length)));
const canon = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(k => [k, x[k]])) : x);
const same = (a, b) => canon(a) === canon(b);
const clone = v => structuredClone(v);
export const LISTS = ['flights', 'hotels', 'jp', 'sos', 'local', 'packx', 'wish', 'vote', 'diary', 'wx', 'stamp', 'cam', 'cap', 'bet', 'pick', 'quest', 'snap', 'luck', 'sky', 'poll', 'wild', 'tax', 'poker', 'table'];   // 單純的清單，種類名稱就是欄位名稱
const KIND = { flights: 'flight', hotels: 'hotel', jp: 'jp', sos: 'sos', local: 'local', packx: 'packx', wish: 'wish', vote: 'vote', diary: 'diary', wx: 'wx', stamp: 'stamp', cam: 'cam', cap: 'cap', bet: 'bet', pick: 'pick', quest: 'quest', snap: 'snap', luck: 'luck', sky: 'sky', poll: 'poll', wild: 'wild', tax: 'tax', poker: 'poker', table: 'table' };   // wish 想去、vote 投票、diary 日記、wx 天氣地點、stamp 集章、cam 現場畫面、cap 給未來的信、bet 打賭題目、pick 押了哪個、quest 祕密任務、snap 同一刻的照片、luck 搖過的運勢、sky 那天的實際天氣、poll 排進行程時的投票結果、wild 遇到的動物（sp 哪一種）、tax 要退稅的收據
// 行前：出發日前幾天內的安排（例如前一晚的機場接送）。照樣顯示，但不編第幾天、不算在天數裡
export const PRE = 3;
export const nDays = T => T.days.filter(d => !d.pre).length, firstDay = T => T.days.find(d => !d.pre);
export const dayNo = (T, d) => d.pre ? '行前' : `第 ${T.days.filter(x => !x.pre).indexOf(d) + 1} 天`;
export const canPlan = (T, date) => !!date && date >= addDay(T.start, -PRE) && date <= T.end;
export function dayAt(T, date) {   // 排在出發日前幾天的，需要時才多出那一天
  const has = T.days.find(d => d.date === date); if (has || !canPlan(T, date)) return has;
  const d = { title: '', area: '', move: '', tips: [], risks: [], date, items: [], pre: true }; T.days.push(d); T.days.sort((a, b) => a.date.localeCompare(b.date)); return d;
}
export const nearDay = (T, d) => T.days.some(x => x.date === d) ? d : d < T.start ? T.start : d > T.end ? T.end : d;   // 今天不在旅程裡，就用最近的一天
export function build(b) {
  const t = b.trip, T = { id: t.id, name: t.name || '', start: t.start_date || local(new Date()), end: t.end_date || t.start_date || local(new Date()), memoir: t.memoir_text || '', rate: +t.rate || OLD_RATE, budget: +t.budget || 0, cur: t.currency || 'JPY', code: t.invite_code || '', archived: !!t.archived, covers: t.cover_photos || null, me: b.me };
  T.members = Object.values(b.mem || {}).sort((x, y) => x.id.localeCompare(y.id)).map(m => ({ id: m.id, n: m.name || '', e: m.emoji || '', a: m.avatar_url || '' }));
  T.exps = Object.values(b.exp || {}).map(r => expModel(r, t));
  const k = {}; for (const id in b.doc || {}) { const d = b.doc[id]; if (!d.deleted) (k[d.kind] ??= []).push({ ...clone(d.data), id }); }
  const get = n => (k[n] || []).sort((x, y) => (x.o ?? 0) - (y.o ?? 0) || x.id.localeCompare(y.id));
  const n = Math.max(0, Math.min(diffDay(T.start, T.end), 400)) + 1 || 1;
  const on = (date, x) => ({ title: '', area: '', move: '', tips: [], risks: [], ...(k.day || []).find(d => d.id === 'day:' + date), date, items: [], ...x });
  T.days = [...new Set(get('item').map(i => i.d).filter(d => d && d < T.start && canPlan(T, d)))].sort().map(d => on(d, { pre: true })).concat(Array.from({ length: n }, (_, i) => on(addDay(T.start, i))));
  T.lost = [];   // 縮短日期後落在範圍外的行程，不顯示但不能弄丟
  get('item').forEach(({ d, ...i }) => { const day = T.days.find(x => x.date === d); if (day) day.items.push({ tr: [], sub: '', ...i }); else T.lost.push({ d, ...i }); });
  (k.day || []).forEach(d => { if (!T.days.some(x => 'day:' + x.date === d.id)) T.lost.push({ day: d }); });
  T.spots = Object.fromEntries((k.spot || []).map(({ id, ...s }) => [id.slice(5), s]));
  LISTS.forEach(l => T[l] = get(KIND[l]));
  T.todo = get('todog').map(g => ({ ...g, items: get('todo').filter(i => i.g === g.id).map(({ g: _, ...i }) => ({ done: false, ...i })) }));
  T.settles = get('settle').sort((x, y) => (x.date || '').localeCompare(y.date || ''));
  T.games = get('game').map(g => ({ players: [], ...g, rounds: get('round').filter(r => r.g === g.id).map(({ g: _, ...r }) => ({ s: {}, ...r })) }));
  T.pack = { st: {}, ...(k.pack || [])[0] };
  return T;
}
// 攤平成「一項一列」，拿來比對哪些列有變
export function flat(T) {
  const m = new Map(), doc = (kind, { id, ...data }, owner) => m.set('doc|' + id, { kind, data: clean(data), ...(owner ? { owner } : {}) });
  m.set('trip|' + T.id, { name: T.name, start_date: T.start, end_date: T.end, budget: T.budget, rate: T.rate, currency: T.cur, archived: T.archived, cover_photos: T.covers, memoir_text: T.memoir || null });
  T.members.forEach(x => m.set('mem|' + x.id, { name: x.n, emoji: x.e, avatar_url: x.a || null }));
  T.exps.forEach(e => m.set('exp|' + e.id, expRow(e)));
  T.days.forEach(({ date, items, id, pre, ...d }) => { if (Object.keys(clean(d)).length) doc('day', { id: 'day:' + date, ...d }); reorder(items).forEach(i => doc('item', { ...i, d: date })); });
  T.lost.forEach(({ day, ...i }) => day ? doc('day', day) : doc('item', i));
  for (const s in T.spots) doc('spot', { id: 'spot:' + s, ...T.spots[s] });
  LISTS.forEach(l => reorder(T[l]).forEach(x => doc(KIND[l], x)));
  reorder(T.todo).forEach(({ items, ...g }) => { doc('todog', g); reorder(items).forEach(i => doc('todo', { ...i, g: g.id })); });
  T.settles.forEach(s => doc('settle', s));
  reorder(T.games).forEach(({ rounds, ...g }) => { doc('game', g); reorder(rounds).forEach(r => doc('round', { ...r, g: g.id })); });
  if (T.pack.id) doc('pack', T.pack, T.pack.owner);
  return m;
}
// 把自己改的（was → now）套到現在的內容 cur 上，沒動過的欄位保留別人改的。有編號的清單（牌局玩家）逐個比對
const obj = v => !!v && typeof v === 'object' && !Array.isArray(v), listed = v => Array.isArray(v) && v.every(x => obj(x) && x.id);
export function merge(was, now, cur, deep = true) {
  const out = { ...cur };
  for (const k of new Set([...Object.keys(was), ...Object.keys(now)])) {
    const a = was[k], b = now[k], c = cur[k]; if (same(a, b)) continue;
    if (deep && obj(b) && obj(c)) out[k] = merge(obj(a) ? a : {}, b, c);
    else if (deep && [a, b, c].every(x => listed(x ?? []))) { const [A, B, C] = [a, b, c].map(x => new Map((x ?? []).map(i => [i.id, i]))); out[k] = [...[...C.values()].filter(i => B.has(i.id) || !A.has(i.id)).map(i => A.has(i.id) ? merge(A.get(i.id), B.get(i.id), i) : i), ...[...B.values()].filter(i => !A.has(i.id) && !C.has(i.id))]; }
    else if (b === undefined) delete out[k]; else out[k] = b;
  }
  return out;
}
export const mergeDoc = (cur, op) => merge(op.was, op.row.data, cur, op.row.kind !== 'round');   // 一局的分數要整局一起，總和才會是 0
const MONEY = ['amount', 'amount_original', 'amount_twd', 'rate', 'currency', 'payer_id', 'split_mode', 'participants'];   // 互相牽連，有一個變就一起送
// 比對前後，產生要送出的修改。帳目、成員、旅程只送有變的欄位；其他資料附上改之前的內容（was），送出時才知道自己改了哪幾格
export function diff(A, B) {
  const a = flat(A), b = flat(B), ops = [];
  for (const [k, r] of b) {
    const i = k.indexOf('|'), t = k.slice(0, i), id = k.slice(i + 1), o = a.get(k);
    if (t === 'doc') { if (!o || !same(o, r)) ops.push({ t, a: 'up', id, row: r, ...(o ? { was: o.data } : {}) }); }
    else if (!o) ops.push({ t, a: 'ins', id, row: r });
    else { const ch = f => !same(o[f], r[f]), money = t === 'exp' && MONEY.some(ch), c = Object.fromEntries(Object.entries(r).filter(([f]) => ch(f) || money && MONEY.includes(f))); if (Object.keys(c).length) ops.push({ t, a: 'upd', id, row: c }); }
  }
  for (const k of a.keys()) if (!b.has(k)) { const i = k.indexOf('|'); ops.push({ t: k.slice(0, i), a: 'del', id: k.slice(i + 1) }); }
  return ops;
}
export function applyOp(b, op) {
  if (op.t === 'trip') Object.assign(b.trip, op.row);
  else if (op.t === 'doc') { if (op.a === 'del') { if (b.doc[op.id]) b.doc[op.id] = { ...b.doc[op.id], deleted: true }; } else { const c = b.doc[op.id]; b.doc[op.id] = { ...op.row, ...(op.was && c && !c.deleted ? { data: mergeDoc(c.data, op) } : {}), id: op.id, deleted: false }; } }
  else if (b[op.t]) { if (op.a === 'del') delete b[op.t][op.id]; else if (op.a === 'ins') b[op.t][op.id] = { ...op.row, id: op.id }; else if (b[op.t][op.id]) b[op.t][op.id] = { ...b[op.t][op.id], ...op.row }; }
  return b;
}
// 復原用：只針對自己動過的那幾列，不影響別人中間改的東西
export function invert(b, ops) {
  return ops.filter(o => o.a !== 'del' || o.t === 'doc' || b[o.t]?.[o.id]).map(op => {   // 別人已經先刪掉的，不用復原
    const { t, a, id, row } = op;
    const old = t === 'trip' ? b.trip : b[t]?.[id];
    if (t === 'doc') return old && !old.deleted ? { t, a: 'up', id, row: { kind: old.kind, data: old.data, ...(old.owner ? { owner: old.owner } : {}) }, ...(op.was ? { was: mergeDoc(old.data, op) } : {}) } : { t, a: 'del', id };
    if (a === 'ins') return { t, a: 'del', id };
    if (a === 'del') { const { updated_at, id: _, ...r } = old; return { t, a: 'ins', id, row: r }; }
    return { t, a: 'upd', id, row: Object.fromEntries(Object.keys(row).map(f => [f, old?.[f] ?? null])) };
  }).reverse();
}
export const stayOf = (T, date) => T.hotels.find(h => h.from && h.from <= date && date < addDay(h.from, +h.n || 1));
// 複製旅程／行程檔：日期整批平移，不帶帳目、還款、牌局、航班、行李勾選
export function copyDocs(src, start, end, keepFlights) {
  const by = diffDay(src.start, start), out = [], skip = ['settle', 'game', 'round', 'pack', 'vote', 'diary', 'stamp', 'cap', 'bet', 'pick', 'quest', 'snap', 'luck', 'sky', 'poll', 'wild', 'tax', 'poker', 'table', ...(keepFlights ? [] : ['flight'])];
  for (const [k, r] of flat(clone(src))) {
    if (!k.startsWith('doc|') || skip.includes(r.kind)) continue;
    let id = k.slice(4); const data = clone(r.data), mv = f => { data[f] = addDay(data[f], by); return data[f] <= end; };
    if (r.kind === 'item') { if (!mv('d')) continue; id = uid('i') + out.length; }
    if (r.kind === 'day') { const d = addDay(id.slice(4), by); if (d > end) continue; id = 'day:' + d; }
    if (r.kind === 'hotel' && data.from && !mv('from')) continue;
    if (r.kind === 'flight' && data.date) mv('date');
    if (r.kind === 'todo') delete data.done;
    out.push({ id, kind: r.kind, data });
  }
  return out;
}
