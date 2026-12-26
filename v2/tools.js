// 匯出、分享文字、算式、公費、搜尋等純計算。不碰畫面與網路，tests/tools.test.mjs 直接測這支。
import { D, addDay, diffDay, md, wd, local, fmt, loc, nets, plan, shares, clock, stayOf, gstat, toMin, toTime, nDays } from './core.js';
import { dist } from './geo.js';
const nt = n => fmt(n, 'TWD'), sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const FUND = 'fund';   // 公費：不是成員，是付款人與還款對象的固定代號
export const nameOf = (T, id) => id === FUND ? '公費' : T.members.find(m => m.id === id)?.n || '已移除的旅伴';

/* ── 金額算式 ── */
export function calc(s) {
  s = String(s ?? '').normalize('NFKC').replace(/[,\s]/g, '').replace(/[×xX]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-'); if (!s || !/^[\d.+\-*/()]+$/.test(s)) return null;
  let i = 0, bad = false;
  const num = () => { if (s[i] === '-') { i++; return -num(); } if (s[i] === '(') { i++; const v = add(); if (s[i++] !== ')') bad = true; return v; } const m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i)); if (!m) { bad = true; return 0; } i += m[0].length; return +m[0]; };
  const mul = () => { let v = num(); while (!bad && (s[i] === '*' || s[i] === '/')) v = s[i++] === '*' ? v * num() : v / num(); return v; };
  const add = () => { let v = mul(); while (!bad && (s[i] === '+' || s[i] === '-')) v = s[i++] === '+' ? v + mul() : v - mul(); return v; };
  const v = add(); return bad || i < s.length || !isFinite(v) ? null : +v.toFixed(2);
}

/* ── 帳務 ── */
export function fund(T) { const i = sum(T.settles, s => s.to === FUND ? s.amt : s.from === FUND ? -s.amt : 0), out = sum(T.exps, e => e.by === FUND ? e.twd : 0); return { on: T.settles.some(s => s.to === FUND || s.from === FUND) || T.exps.some(e => e.by === FUND), in: i, out, left: i - out }; }
export function settleText(T) {
  const p = plan(nets(T)); return `【${T.name}】結算\n總花費 ${nt(sum(T.exps, e => e.twd))}，共 ${T.exps.length} 筆\n\n${p.map(x => `${nameOf(T, x.from)} → ${nameOf(T, x.to)}：${nt(x.amt)}`).join('\n') || '大家都結清了'}`;
}
const cell = v => { v = String(v ?? ''); if (/^[=+\-@\t]/.test(v) && isNaN(v)) v = "'" + v; return /[",\r\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v; };   // 公式開頭的文字加上單引號，避免試算表把它當公式執行
export function csv(T) {
  const how = e => T.members.map(m => Math.round(shares(e)[m.id] || 0));
  return '\uFEFF' + [['日期', '時間', '項目', '分類', '金額', '幣別', '台幣', '付款人', '付款方式', '店家', '備註', ...T.members.map(m => m.n + '分攤')], ...[...T.exps].sort((a, b) => a.date.localeCompare(b.date) || (a.ord ?? 1e9) - (b.ord ?? 1e9)).map(e => [e.date, e.time, e.name, e.cat, e.amt, e.cur, e.twd, nameOf(T, e.by), e.pay, e.store, e.note, ...how(e)])].map(r => r.map(cell).join(',')).join('\r\n');
}
// 自己記過的項目，次數多的在前；分類、付款方式用最近一次的
export function often(exps, me, n = 6) {
  const g = new Map(); [...exps].filter(e => e.created === me && e.amt > 0).sort((a, b) => a.date.localeCompare(b.date) || a.at.localeCompare(b.at)).forEach(e => g.set(e.name, { name: e.name, cat: e.cat, pay: e.pay, store: e.store, c: (g.get(e.name)?.c || 0) + 1 }));
  return [...g.values()].sort((a, b) => b.c - a.c).slice(0, n);
}
export const twin = (exps, e) => exps.find(x => x.id !== e.id && x.date === e.date && x.cur === e.cur && x.amt === e.amt && x.created !== e.created);
export function daily(T, today) { if (!T.budget || today > T.end) return null; const from = today < T.start ? T.start : today, left = diffDay(from, T.end) + 1; return (T.budget * T.rate - sum(T.exps, e => e.date < today ? e.twd : 0)) / left - sum(T.exps, e => e.date === today ? e.twd : 0); }
export const mine = (exps, id) => exps.map(e => { const v = shares(e)[id] || 0; return { ...e, twd: v, amt: e.twd ? e.amt * v / e.twd : 0 }; }).filter(e => Math.abs(e.twd) > .5);

/* ── 行程 ── */
export function shift(T, by) {
  T.start = addDay(T.start, by); T.end = addDay(T.end, by); T.days.forEach(d => { d.date = addDay(d.date, by); }); T.hotels.forEach(h => { if (h.from) h.from = addDay(h.from, by); }); T.flights.forEach(f => { if (f.date) f.date = addDay(f.date, by); });
  T.lost = T.lost.map(({ day, ...i }) => day ? { day: { ...day, id: 'day:' + addDay(day.id.slice(4), by) } } : { ...i, d: addDay(i.d, by) });
}
export function dayText(T, date) {
  const d = T.days.find(x => x.date === date), h = stayOf(T, date);
  return [`${md(date)}（${wd(date)}）${d.title || T.name}`, ...(d.move ? [d.move] : []), '', ...d.items.map(i => `${i.t || '未定'} ${i.txt}${i.must ? '（必去）' : ''}${i.sub ? '\n　' + i.sub : ''}`), ...(h ? ['', '住宿：' + (T.spots[h.spot]?.name || '')] : [])].join('\n');
}
export function route(T, date) {
  const q = k => { const s = T.spots[k]; return s && (s.addr || s.q || s.name); }, d = T.days.find(x => x.date === date), a = [stayOf(T, addDay(date, -1))?.spot, ...d.items.map(i => i.spot), stayOf(T, date)?.spot].map(q).filter(Boolean).filter((x, i, l) => x !== l[i - 1]);
  if (a.length < 2) return ''; const mid = a.slice(1, -1).slice(0, 9);
  return 'https://www.google.com/maps/dir/?' + new URLSearchParams({ api: '1', origin: a[0], destination: a.at(-1), ...(mid.length ? { waypoints: mid.join('|') } : {}) });
}
// 直接開始帶路。自己取的地點名稱可能查不到，所以排在標好的位置後面
export const goUrl = (s, ride) => { const m = { car: 'driving', walk: 'walking', train: 'transit', bus: 'transit' }[ride]; return 'https://www.google.com/maps/dir/?' + new URLSearchParams({ api: '1', destination: s.q || s.addr || s.ll || s.name, ...(m && { travelmode: m }), dir_action: 'navigate' }); };
export function ics(T) {
  const x = s => String(s || '').replace(/[\\;,]/g, c => '\\' + c).replace(/\r?\n/g, '\\n'), day = s => s.replaceAll('-', ''), enc = new TextEncoder(), out = [];
  const at = (date, m) => day(addDay(date, Math.floor(m / 1440))) + 'T' + toTime(m % 1440).replace(':', '') + '00';
  const ev = (id, sm, s, e, more = {}) => out.push('BEGIN:VEVENT', `UID:${id}@${T.id}`, 'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d+/g, ''), s, ...(e ? [e] : []), 'SUMMARY:' + x(sm), ...(more.loc ? ['LOCATION:' + x(more.loc)] : []), ...(more.note ? ['DESCRIPTION:' + x(more.note)] : []), ...(e ? ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + x(sm), `TRIGGER:-PT${more.alarm || 30}M`, 'END:VALARM'] : []), 'END:VEVENT');
  T.days.forEach(d => { const c = clock(d.items); d.items.forEach((i, k) => { const s = T.spots[i.spot], m = { loc: s && (s.addr || s.name), note: i.sub }; c[k] == null ? ev(i.id, i.txt, 'DTSTART;VALUE=DATE:' + day(d.date), '', m) : ev(i.id, i.txt, 'DTSTART:' + at(d.date, c[k]), 'DTEND:' + at(d.date, c[k] + 60), m); }); });
  T.flights.filter(f => f.date && f.ft).forEach(f => { const a = toMin(f.ft); let b = toMin(f.tt) ?? a + 60; if (b < a) b += 1440; ev(f.id, `${f.no || ''} ${f.from || ''} → ${f.to || ''}`.trim(), 'DTSTART:' + at(f.date, a), 'DTEND:' + at(f.date, b), { note: f.note, alarm: 180 }); });
  // 規格要求每行最多 75 位元組，超過要折行；中文字不能從中間切開
  const fold = l => { const r = []; let s = '', n = 0; for (const ch of l) { const b = enc.encode(ch).length; if (n + b > 74) { r.push(s); s = ' '; n = 1; } s += ch; n += b; } return [...r, s]; };
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//trip//ZH', 'X-WR-CALNAME:' + x(T.name), ...out, 'END:VCALENDAR'].flatMap(fold).join('\r\n');
}
export function find(T, q) {
  const w = q.trim().toLowerCase().split(/\s+/).filter(Boolean); if (!w.length) return []; const r = [], put = (kind, t, s, go, ...more) => { const all = [t, s, ...more].join(' ').toLowerCase(); if (w.every(x => all.includes(x))) r.push({ kind, t, s, go }); };
  T.days.forEach(d => d.items.forEach(i => put('行程', i.txt, `${md(d.date)} ${i.t || ''}`, { a: 'goDay', v: d.date }, i.sub)));
  Object.entries(T.spots).forEach(([k, s]) => put('地點', s.name, s.addr || s.tel || '', { a: 'spotShow', k }, s.note, s.mc, s.tel));
  T.todo.forEach(g => g.items.forEach(i => put('待辦', i.t, g.title, { a: 'go', v: 'todo' }, i.s))); T.wish.forEach(i => put('想去', i.t, i.note || '', { a: 'go', v: 'wish' }));
  T.exps.forEach(e => put('帳目', e.name, `${md(e.date)}・${fmt(e.amt, e.cur)}`, { a: 'exp', id: e.id }, e.store, e.note, e.cat)); T.local.forEach(g => g.items.forEach(([a, b]) => put('當地資料', a, b || g.title, { a: 'go', v: 'local' }, g.title))); T.diary.forEach(x => put('日記', x.txt, md(x.d), { a: 'go', v: 'memoir' }));
  return r;
}
const SKY = [[[0], '☀️', '晴'], [[1, 2], '🌤️', '晴時多雲'], [[3], '☁️', '陰'], [[45, 48], '🌫️', '起霧'], [[51, 53, 55, 56, 57], '🌦️', '毛毛雨'], [[61, 63, 66, 80, 81], '🌧️', '下雨'], [[65, 67, 82], '🌧️', '大雨'], [[71, 73, 77, 85], '🌨️', '下雪'], [[75, 86], '❄️', '大雪'], [[95, 96, 99], '⛈️', '雷雨']];
export const sky = c => { const x = SKY.find(s => s[0].includes(c)); return x ? [x[1], x[2]] : ['', '']; };

export const addYear = (d, n) => { const s = +d.slice(0, 4) + n + d.slice(4); return s.endsWith('-02-29') && local(D(s)) !== s ? s.slice(0, -2) + '28' : s; };
// 十六天內查預報；更遠的查最近一個「已經有紀錄」的同月同日
export function wxPlan(dates, today) {
  const a = dates.filter(d => d >= today).sort(), lim = addDay(today, 15), n = a.filter(d => d <= lim), f = a.filter(d => d > lim); let y = f.length ? 1 : 0; while (y && addYear(f.at(-1), -y) > addDay(today, -7)) y++;
  return { now: n.length ? [n[0], n.at(-1)] : null, past: y ? [addYear(f[0], -y), addYear(f.at(-1), -y)] : null, years: y };
}

/* ── 日本氣象廳測站的實測積雪（測站表：elems 第六碼是 1 才有積雪計，座標是度、分） ── */
export const snowSites = t => Object.entries(t).filter(([, v]) => v.elems?.[5] === '1').map(([id, v]) => [id, v.lat[0] + v.lat[1] / 60, v.lon[0] + v.lon[1] / 60]);
export function nearSite(sites, p, max = 15) { let id = null; for (const [k, a, o] of sites) { const d = dist([a, o], p); if (d <= max) { max = d; id = k; } } return id; }   // 超過 15 公里，雪量可能差很多，寧可用推估
export const siteFiles = (id, ms) => [9, 6].map(h => { const s = new Date(ms + h * 3600e3).toISOString(); return `${id}/${s.slice(0, 10).replace(/-/g, '')}_${String(s.slice(11, 13) - s.slice(11, 13) % 3).padStart(2, '0')}.json`; });   // 日本時間，三小時一份：這一份和前一份
export const snowOf = j => Object.keys(j || {}).sort().reverse().map(k => j[k].snow).find(s => s && s[0] != null && s[1] === 0)?.[0] ?? null;   // 第二個數字是品質，0 才是正常
export function snowText(now, fall) { const real = now.snow != null, cm = Math.round(real ? now.snow : (now.depth || 0) * 100), f = Math.round(fall || 0); return [cm && `積雪${real ? ' ' : '約 '}${cm} 公分`, f && `今天新雪 ${f} 公分`].filter(Boolean); }

/* ── 日落倒數、明天預告 ── */
export const span = m => { m = Math.max(1, Math.round(m)); const h = Math.floor(m / 60), r = m % 60; return [h && h + ' 小時', r && r + ' 分'].filter(Boolean).join(' '); };
// 晚上六點後，或今天的行程都結束了（下一站已經是明天）才預告。up 是 nextUp 的結果
export function eve(T, date, min, up) {
  const next = addDay(date, 1), day = T.days.find(d => d.date === next); if (!day || !(min >= 1080 || up?.date === next)) return null;
  const a = stayOf(T, date), b = stayOf(T, next), k = day.items.findIndex(i => toMin(i.t) != null), drive = /自駕|開車/.test(day.move + day.items.flatMap(i => i.tr || []).join());
  return { day, first: day.items.slice(0, k < 0 ? 1 : k + 1), way: day.fuel?.sum || day.move || '', drive, out: !!a && a !== b, stay: b && b !== a ? b : null };
}
export const snowDrive = (w, drive) => drive && w?.s >= 5 ? `會下大約 ${Math.round(w.s)} 公分的雪，開車多留一點時間` : '';   // 五公分以上路面就會明顯變慢；去年的資料沒有 s，不會誤報

/* ── 當地現況：直播網址、測站實測、開車提醒 ── */
// YouTube 的影片（v）和頻道（c）可以在 App 裡播；其他攝影機只能開連結（url）。看不懂的回 null
export function camOf(text) {
  let u; const s = text.trim(); try { u = new URL(/^[\w-]+(\.[\w-]+)+\//.test(s) ? 'https://' + s : s); } catch { return null; } if (u.protocol !== 'https:') return null;
  const h = u.hostname.replace(/^(www|m)\./, ''), p = u.pathname.split('/'); if (!['youtube.com', 'youtu.be', 'youtube-nocookie.com'].includes(h)) return { url: u.href };
  const v = h === 'youtu.be' ? p[1] : u.searchParams.get('v') || (['live', 'embed', 'shorts'].includes(p[1]) ? p[2] : ''); if (/^[\w-]{11}$/.test(v || '')) return { v };
  return p[1] === 'channel' && /^UC[\w-]{22}$/.test(p[2] || '') ? { c: p[2] } : null;
}
// YouTube 官方查詢服務的回覆 → 每支影片還在播嗎、哪個頻道、叫什麼；找到的直播清單
export const liveInfo = j => Object.fromEntries((j?.items || []).map(x => [x.id, { live: x.snippet.liveBroadcastContent === 'live', ch: x.snippet.channelId, ti: x.snippet.title }]));
const unesc = s => s.replace(/&(amp|lt|gt|quot|#39);/g, (_, k) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[k]);
export const liveHits = j => (j?.items || []).filter(x => x.id?.videoId).map(x => ({ v: x.id.videoId, ch: x.snippet.channelId, ti: unesc(x.snippet.title), by: unesc(x.snippet.channelTitle || '') }));
// 同一個頻道常有好幾個地方的直播，所以名稱要一樣才自動換；日期時間、符號、全形半形不算。名稱改了就讓人自己挑
const liveName = s => (s || '').normalize('NFKC').toLowerCase().replace(/\d{2,4}[/.年-]\d{1,2}[/.月-]\d{1,2}日?|\d{1,2}:\d{2}/g, '').replace(/[^\p{L}\p{N}]/gu, '');
export const sameLive = (l, ti) => { const n = liveName(ti); return n && l.find(x => liveName(x.ti) === n) || null; };
const WIND = ['北', '北北東', '東北', '東北東', '東', '東南東', '東南', '南南東', '南', '南南西', '西南', '西南西', '西', '西北西', '西北', '北北西'];
export const windDir = d => d == null ? '' : WIND[Math.round(d / 22.5) % 16];
export const obsSites = t => Object.entries(t).filter(([, v]) => v.elems?.[0] === '1').map(([id, v]) => [id, v.lat[0] + v.lat[1] / 60, v.lon[0] + v.lon[1] / 60, v.kjName]);   // 第一碼是 1 才有量氣溫
export function obsOf(j) {   // 測站最新一筆；每項是 [數值, 品質]，品質 0 才能用
  const ks = Object.keys(j || {}).sort(), k = ks.at(-1), r = k && j[k], ok = (x, n) => x[n]?.[1] === 0 && x[n][0] != null, g = n => ok(r, n) ? r[n][0] : undefined, last = n => { const h = ks.findLast(x => ok(j[x], n)); return h && j[h][n][0]; }; if (!r || g('temp') == null) return null;
  const d = g('windDirection'), o = { at: k.slice(8, 10) + ':' + k.slice(10, 12), t: g('temp'), hum: g('humidity'), wind: g('wind'), dir: d ? windDir(d * 22.5) : undefined, vis: g('visibility'), snow: last('snow'), snow24: last('snow24h') /* 積雪整點才量 */ }; return Object.fromEntries(Object.entries(o).filter(x => x[1] !== undefined));
}
// 接下來 12 小時要注意的事。標準：能見度 1 公里以下算霧、200 公尺以下幾乎看不到路；陣風每秒 15 公尺以上走路和開車都會受影響；雪量和 snowDrive 一致
export function wxWarn(now, hours) {
  const h = hours.slice(0, 12), out = [], top = (f, s) => h.filter(x => x[f] != null).reduce((b, x) => !b || (x[f] - b[f]) * s > 0 ? x : b, null), v0 = top('vis', -1), v = now.vis != null && !(v0?.vis < now.vis) ? { vis: now.vis, h: '現在' } : v0, at = v?.h === '現在' ? '現在' : `${v?.h} 左右`, g = top('gust', 1), s = Math.round(h.reduce((a, x) => a + (x.s || 0), 0)), n = x => String(Math.round(x)).replace('-', '−');
  if (v?.vis < 200) out.push(`${at}能見度不到 200 公尺，看不清楚路就先停到安全的地方`); else if (v?.vis < 1000) out.push(`${at}能見度${at === '現在' ? '很差' : '最差'}，約 ${Math.round(v.vis / 100) * 100} 公尺，開車要開燈、放慢`);
  if (g?.gust >= 15) out.push(`${g.h} 左右陣風最強，每秒 ${n(g.gust)} 公尺，開車門要抓好，海邊和橋上開慢一點`);
  if (s >= 5) out.push(`接下來 12 小時會下大約 ${s} 公分的雪，開車多留一點時間`); if (now.feel <= -15) out.push(`體感 ${n(now.feel)} 度，手套、帽子、口罩都要戴`); return out;
}
export function areasOf(T) { const a = [...new Set([...T.days, ...T.cam].map(x => x.area).filter(Boolean))]; return !a.length || T.cam.some(c => !c.area) || T.wx?.some(w => !w.area) ? [...a, ''] : a; }

/* ── 想去清單的投票：v 是 ok（都可以）或 no（不想去），沒寫就是想去（舊的票都是這樣）；say 是投票的人寫的意見 ── */
export const tally = T => T.wish.map(w => {
  const r = { w, yes: [], ok: [], no: [], wait: [], says: [] }, by = new Map(T.vote.filter(v => v.w === w.id).map(v => [v.by, v])); for (const m of T.members) { const b = by.get(m.id), v = b?.v || 'yes', txt = b?.say?.trim(); r[b ? v : 'wait'].push(m.id); if (txt) r.says.push({ by: m.id, v, txt }); }
  r.state = r.no.length ? 'no' : r.wait.length === T.members.length ? 'none' : r.wait.length ? 'wait' : r.ok.length ? 'ok' : 'yes'; return r;
}).sort((a, b) => b.yes.length - a.yes.length || a.no.length - b.no.length);
// 等我投票的地方：自己提的不算；旅程結束或封存就不再提醒
export const toVote = (T, me, d) => T.archived || d > T.end || !T.members.some(m => m.id === me) ? [] : T.wish.filter(w => w.by !== me && !T.vote.some(v => v.w === w.id && v.by === me));
export const wishText = (T, w) => `「${T.name}」${T.members.find(m => m.id === w.by)?.n || '旅伴'}想去「${w.t}」，打開 App 投票：想去、都可以，還是不想去`;
export function voteText(T) {   // 只提醒誰還沒投，不把誰反對傳到群組
  const a = tally(T), l = T.members.map(m => [m.n, a.filter(r => r.wait.includes(m.id)).map(r => r.w.t)]).filter(x => x[1].length); return `「${T.name}」想去的地方，還沒投票的：\n` + l.map(([n, w]) => `${n}：${w.join('、')}`).join('\n');
}

/* ── 換頁方向、左右滑、金額跳動 ── */
const ORD = ['today', 'plan', 'money', 'more'], rank = v => ORD.includes(v) ? ORD.indexOf(v) : ORD.length;   // 選單由左到右，其他細項頁都排在「更多」後面
export function motion(a, b) {
  if (!a) return ''; if (a.v !== b.v) return rank(a.v) > rank(b.v) ? 'back' : 'fwd'; if (a.seg !== b.seg) return 'fade';
  return b.v !== 'plan' || a.day === b.day ? '' : a.day < b.day ? 'dfwd' : 'dback';
}
export const swipe = (dx, dy, ms) => Math.abs(dx) > 1.5 * Math.abs(dy) && (Math.abs(dx) > 70 || Math.abs(dx) > 30 && Math.abs(dx) / ms > .3) ? dx < 0 ? 1 : -1 : 0;   // 1 是後一天
export function tween(a, b, k) {   // 金額從 a 跑到 b 的中途樣子；幣別、正負不同就直接給結果
  const re = /^(\D*)([\d,]*\d(?:\.\d+)?)$/, x = re.exec(a || ''), y = re.exec(b); if (k >= 1 || !x || !y || x[1] !== y[1]) return b;
  const n = s => +s.replace(/,/g, ''), d = (y[2].split('.')[1] || '').length; return y[1] + (n(x[2]) + (n(y[2]) - n(x[2])) * k).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
}

/* ── 回憶錄 ── */
export function recap(T) {
  const by = f => Object.entries(T.exps.reduce((o, e) => { const k = f(e); if (k) o[k] = (o[k] || 0) + e.twd; return o; }, {})).sort((a, b) => b[1] - a[1]);
  return { days: nDays(T), n: T.exps.length, twd: sum(T.exps, e => e.twd), cats: by(e => e.cat), pays: by(e => e.pay), store: by(e => e.store)[0]?.[0] || '', who: T.members.map(m => m.n).join('、'), games: T.games.filter(g => g.rounds.length).map(g => ({ name: g.name, n: g.rounds.length, st: gstat(g.players, g.rounds) })) };
}
const pName = (T, p) => p.ref && T.members.find(m => m.id === p.ref)?.n || p.n, sg = n => (n > 0 ? '+' : '') + n;
// book＝每天的紀錄（play.js 的 daybook）
const HAD = ['exp', 'diary', 'game'];   // 素材裡已經另外列出來的
const logText = book => book.map(d => [d, d.rows.filter(r => !HAD.includes(r.k))]).filter(x => x[1].length).map(([d, l]) => `${d.no}${d.d ? ' ' + d.d : ''}\n${l.map(r => `  · ${[r.t, r.x].filter(Boolean).join(' ')}${r.s ? `（${r.s.replace(/\n/g, '，')}）` : ''}`).join('\n')}`).join('\n');
export function aiText(T, book = []) {
  const r = recap(T), d = {}; T.exps.forEach(e => (d[e.date] ??= []).push(e)); const list = a => a.map(([k, v]) => `${k}：${nt(v)}`).join('、') || '無', ph = T.exps.filter(e => e.photo);
  return `你是一位溫暖有文采的旅遊作家，請根據以下完整旅行資料，用繁體中文寫一篇約 800-1000 字的旅程回憶錄。

【基本資訊】
旅程名稱：${T.name}
旅行期間：${T.start} ～ ${T.end}（${r.days} 天）
旅伴：${r.who}
總花費：${nt(r.twd)}

【消費分類】
${list(r.cats)}

【每人付款】
${T.members.map(m => { const a = T.exps.filter(e => e.by === m.id); return a.length ? `${m.n} 付了 ${nt(sum(a, e => e.twd))}（${a.length} 筆）` : ''; }).filter(Boolean).join('、') || '無'}

【付款方式】
${list(r.pays)}

【每天的行程】
${T.days.filter(x => x.title || x.items.length).map(x => `${x.date} ${x.title}\n${x.items.map(i => `  · ${i.t} ${i.txt}`).join('\n')}`).join('\n') || '無'}

【每日完整消費記錄】
${Object.keys(d).sort().map(k => `${k}（當日共 ${nt(sum(d[k], e => e.twd))}）\n${d[k].map(e => `  · ${e.name}${e.store ? ' @ ' + e.store : ''} [${e.cat}] ${nt(e.twd)}（${nameOf(T, e.by)}付）${e.note ? ' ※' + e.note.replace(/\n/g, '，') : ''}`).join('\n')}`).join('\n\n') || '無'}
${T.diary.length ? `\n【旅途日記】\n${T.diary.map(x => `${x.d} ${nameOf(T, x.by)}：${x.txt}`).join('\n')}\n` : ''}${logText(book) ? `\n【每天還發生了什麼】\n${logText(book)}\n` : ''}${r.games.length ? `\n【旅途牌局】\n${r.games.map(g => `${g.name}（${g.n} 局）：${g.st.map((x, i) => `第 ${i + 1} 名 ${pName(T, x.p)}（${sg(x.tot)} 分）`).join('、')}`).join('\n')}\n` : ''}${ph.length ? `\n【旅途照片連結（可下載後附給 AI）】\n${ph.map((e, i) => `${i + 1}. ${e.date} ${e.name}\n   ${e.photo}`).join('\n')}\n` : ''}
---
請用以下格式撰寫，文字要有溫度和畫面感：

## 旅程序章
## 旅途足跡
## 美食與購物
## 旅行花絮
## 旅程尾聲`;
}
export const rich = s => esc(s).split(/\n{2,}/).map(p => p.split('\n').map(l => /^#{2,3} /.test(l) ? `<h2>${l.replace(/^#+ /, '')}</h2>` : l ? l.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>') + '<br>' : '').join('')).map(p => `<div class="para">${p.replace(/<br>$/, '')}</div>`).join('');
export const plain = s => s.replace(/^#+ /gm, '').replace(/\*\*/g, '');
export function mailText(T, from) {
  const r = recap(T); return `嗨！${from} 跟你分享我們的旅程回憶\n\n=== ${T.name} ===\n旅行日期：${T.start} ～ ${T.end}（${r.days} 天）\n旅伴：${r.who}\n總花費：${nt(r.twd)}\n\n消費分類：\n${r.cats.map(([k, v]) => `  • ${k}：${nt(v)}`).join('\n')}${T.memoir ? `\n\n旅程回憶：\n${plain(T.memoir).slice(0, 500)}${T.memoir.length > 500 ? '…' : ''}` : ''}`;
}
const logHtml = (book, img) => `<h2>每天的紀錄</h2>${book.map(d => `<h3>${d.no}${d.d ? `　${md(d.d)}（${wd(d.d)}）` : ''}${esc([d.area, d.title].filter(Boolean).map(x => '　' + x).join(''))}</h3>${d.plan.length ? `<p class="pl">行程：${esc(d.plan.join('　'))}</p>` : ''}${d.rows.map(r => `<div class="ro"><i>${r.ic}</i><div>${r.t ? `<small>${esc(r.t)}</small> ` : ''}${esc(r.x)}${r.s ? `<br><span>${esc(r.s).replace(/\n/g, '<br>')}</span>` : ''}${r.ph.length ? `<div class="ph">${r.ph.map(u => `<img src="${esc(img(u))}" alt="${esc(r.x)}">`).join('')}</div>` : ''}</div></div>`).join('')}`).join('')}`;
export function memoirHtml(T, img = u => u, book = []) {   // 有每天的紀錄時，日記和照片都在裡面，不另外再列一次
  const r = recap(T), ph = T.exps.filter(e => e.photo && !/[¥₩฿£€$]/.test(e.note)).map(e => [e.photo, e.name]).concat(T.diary.flatMap(x => (x.ph || []).map(p => [p, md(x.d)])));
  return `<!DOCTYPE html><html lang="zh-Hant-TW"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(T.name)} 回憶錄</title><style>*{box-sizing:border-box;margin:0}body{font:16px/1.9 "PingFang TC","Microsoft JhengHei",sans-serif;color:#3E3A39;background:#FFFCF6;max-width:760px;margin:0 auto;padding:28px 20px;-webkit-print-color-adjust:exact;print-color-adjust:exact}h1{font-size:32px;line-height:1.3}h2{font-size:20px;margin:22px 0 8px;break-after:avoid}.cv{width:100%;aspect-ratio:16/8;object-fit:cover;border:3px solid;border-radius:18px;margin-bottom:18px}.st{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:20px 0}.st div{border:2px solid;border-radius:14px;padding:10px;background:#FCEFC9;font-size:13px}.st b{display:block;font-size:20px;overflow-wrap:anywhere}.ph{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.ph img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:12px;border:2px solid;break-inside:avoid}.para{margin-bottom:12px}h3{font-size:17px;margin:20px 0 4px;padding:4px 10px;background:#FCEFC9;border-radius:8px;break-after:avoid}.pl{color:#6b6562;font-size:14px}.ro{display:flex;gap:10px;padding:6px 0;border-bottom:1px dotted #aaa;overflow-wrap:anywhere}.ro i{font-style:normal;width:24px;text-align:center}.ro>div{flex:1;min-width:0}.ro span{color:#6b6562}table{width:100%;border-collapse:collapse}td{padding:6px 4px;border-bottom:1px dotted #aaa}td:last-child{text-align:right}</style></head><body>
${/^(https?|blob):/.test(T.covers?.[0] || '') ? `<img class="cv" src="${esc(img(T.covers[0]))}" alt="">` : ''}<h1>${esc(T.name)}</h1><p>${T.start} ～ ${T.end}・${esc(r.who)}</p>
<div class="st"><div>旅行天數<b>${r.days} 天</b></div><div>消費筆數<b>${r.n} 筆</b></div><div>總花費<b>${nt(r.twd)}</b></div><div>花最多在<b>${esc(r.cats[0]?.[0] || '—')}</b></div></div>
${T.memoir ? rich(T.memoir) : ''}${book.length ? logHtml(book, img) : ''}${!book.length && T.diary.length ? `<h2>旅途日記</h2>${T.diary.map(x => `<div class="para"><strong>${md(x.d)}（${wd(x.d)}）${esc(nameOf(T, x.by))}</strong><br>${esc(x.txt).replace(/\n/g, '<br>')}</div>`).join('')}` : ''}${!book.length && ph.length ? `<h2>旅途照片</h2><div class="ph">${ph.map(([u, a]) => `<img src="${esc(img(u))}" alt="${esc(a)}">`).join('')}</div>` : ''}
<h2>花在哪裡</h2><table>${r.cats.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${nt(v)}</td></tr>`).join('')}</table>${r.games.map(g => `<h2>牌局：${esc(g.name)}（${g.n} 局）</h2><table>${g.st.map((x, i) => `<tr><td>${i + 1}. ${esc(pName(T, x.p))}　${x.win} 勝 ${x.lose} 負</td><td>${sg(x.tot)}</td></tr>`).join('')}</table>`).join('')}</body></html>`;
}
