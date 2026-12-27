// 一起玩：給未來的信、打賭、祕密任務、同一刻、報紙、頒獎、往年今天、體感翻譯。
// 只有計算，不碰畫面與網路，tests/play.test.mjs 直接測這支。信和任務是「畫面上鎖起來」，資料本身旅伴的手機裡都有。
import { addDay, diffDay, md, wd, fmt, shares, toMin, nDays, dayNo, gstat } from './core.js';
import { addYear, FUND, sky } from './tools.js';
import { placeOf } from './place.js';
import { board, byDay, waiting } from './poker.js';
const nt = n => fmt(n, 'TWD'), sum = (a, f) => a.reduce((s, x) => s + f(x), 0), esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const name = (T, id) => T.members.find(m => m.id === id)?.n || '旅伴', isM = (T, id) => T.members.some(m => m.id === id), hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); h = Math.imul(h ^ h >>> 15, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return (h ^ h >>> 16) >>> 0; };
const inTrip = (T, d) => d >= T.start && d <= T.end;

/* ── 給未來的信：旅程最後一天才能拆 ── */
export const letters = (T, me, today) => T.cap.map(c => { const mine = c.by === me, open = today >= T.end && (!c.to || c.to === me || mine && !c.to); return { ...c, open, txt: open || mine ? c.txt : '' }; });

/* ── 打賭 ── */
export const bets = (T, me, today) => T.bet.map(b => {
  const p = T.pick.filter(x => x.bet === b.id && isM(T, x.by) && b.opts.includes(x.v)), mine = p.find(x => x.by === me)?.v || '', done = b.opts.includes(b.ans), show = done || !!mine;
  return { ...b, n: p.length, mine, done, show, lock: done || !!b.d && today >= b.d, who: show ? Object.fromEntries(b.opts.map(o => [o, p.filter(x => x.v === o).map(x => x.by)])) : {}, right: done ? p.filter(x => x.v === b.ans).map(x => x.by) : [] };
});
export function score(T) {
  const d = bets(T, '', '').filter(b => b.done); return T.members.map(m => ({ id: m.id, ok: d.filter(b => b.right.includes(m.id)).length, all: d.filter(b => b.opts.some(o => b.who[o].includes(m.id))).length })).filter(x => x.all).sort((a, b) => b.ok - a.ok || a.all - b.all);
}
// 出題靈感：先從行程裡有的東西想題目，再從題庫（data.js 的 BETS）挑這趟用得到的
const SEEK = { ice: ['看得到流冰嗎', ['看得到', '看不到']], crane: ['看得到丹頂鶴嗎', ['看得到', '看不到']], fox: ['看得到狐狸嗎', ['看得到', '看不到']], view: ['看得到風景嗎', ['看得很清楚', '霧茫茫']] };
export function ideas(T, list = [], { today = '', cold, car } = {}) {
  const out = [], put = (q, opts, d = '', g = '這趟行程') => { if (opts.length > 1 && opts.length < 9 && !T.bet.some(b => b.q === q) && !out.some(x => x.q === q)) out.push({ q, opts, d, g }); }, seen = new Set(), who = T.members.map(m => m.n);
  T.days.forEach(day => day.items.forEach(i => { const s = T.spots[i.spot]?.name || '', a = placeOf(s), k = SEEK[a] && a !== 'view' ? a : placeOf(i.txt); if (!SEEK[k] || seen.has(k)) return; seen.add(k); put(`${md(day.date)} ${SEEK[k][0]}？`, SEEK[k][1], day.date); }));
  if (T.budget) put('最後會超出預算嗎？', ['會', '剛剛好', '還有剩'], T.end);
  const next = today < T.start ? T.start : addDay(today, 1), all = T.days.flatMap(d => hereOf(T, d.date)), soon = hereOf(T, next), ok = { cold, car, budget: T.budget };
  for (const [g, l] of list) for (const [q, o, k] of l) {
    const day = g === '明天'; if (day && next > T.end || k && !ok[k] && !(day ? soon : all).includes(k) || (o === 'who' || o === 'any') && who.length < 2) continue;
    put(day ? `${md(next)} ${q}` : q, o === 'who' ? who : o === 'any' ? [...who, '沒有人'] : o || ['會', '不會'], day ? next : '', g);
  }
  return out;
}

/* ── 今日運勢：用旅程、日期和人算出來；搖過才存進旅程，旅伴和回憶錄才看得到 ── */
export function luck(T, id, d, L, cold) {
  const n = L.line.length, used = new Set(), h = k => hash([T.id, id, d, k].join()), pick = (a, k) => a[h(k) % a.length]; let at = 0;
  for (const m of T.members.map(m => m.id).sort()) { at = hash(T.id + m) % n; while (used.has(at)) at = (at + 1) % n; used.add(at); if (m === id) break; }   // 每個人從不同的句子開始，同一天就不會撞在一起
  let r = h('rank') % L.rank.reduce((s, x) => s + x[1], 0); const rank = L.rank.find(x => (r -= x[1]) < 0);
  return { rank: rank[0], bg: rank[2], line: L.line[(at + diffDay('2020-01-01', d) * 7) % n], color: pick(L.color, 'color'), item: pick(L.item.filter(x => !x[1] || x[1] === 'cold' && cold), 'item')[0], hour: 9 + h('hour') % 12 };
}

/* ── 祕密任務：每人每天一張，晚上公布 ── */
export const REVEAL = 21 * 60;   // 晚上九點公布
export function draw(T, list, rnd, { cold, car, here = [], not } = {}) {
  const fit = list.filter(([t, k]) => t !== not && (!k || k === 'cold' && cold || k === 'car' && car || here.includes(k))), used = new Set(T.quest.map(q => q.t)), left = fit.filter(([t]) => !used.has(t)), near = left.filter(([, k]) => here.includes(k)), l = near.length ? near : left.length ? left : fit.length ? fit : list; return l[Math.floor(rnd() * l.length)][0];
}
// 那天要去哪些種類的地方：地點名稱和行程文字都看
export const hereOf = (T, d) => [...new Set(T.days.filter(x => x.date === d).flatMap(x => x.items.flatMap(i => [placeOf(T.spots[i.spot]?.name), placeOf(i.txt)])).filter(Boolean))];
export const quests = (T, me, today, min) => T.quest.map(q => ({ ...q, t: q.by === me || q.ok || q.d < today || q.d === today && min >= REVEAL ? q.t : '' })).sort((a, b) => b.d.localeCompare(a.d));

/* ── 同一刻：每天一個隨機時間，由旅程和日期算出來，不用連線每支手機也一樣 ── */
const ON = 20;   // 幾分鐘內拍的算準時
export const moment = (T, d) => 600 + hash('snap' + T.id + d) % 600;
export function snapState(T, me, d, min) {
  if (!inTrip(T, d)) return null; const mine = T.snap.find(s => s.d === d && s.by === me), at = moment(T, d); return mine ? { k: 'done', at } : min < at ? { k: 'wait' } : { k: min <= at + ON ? 'now' : 'late', at };
}
export const rolls = T => [...new Set(T.snap.map(s => s.d))].sort().map(d => { const at = T.snap.find(s => s.d === d && s.at != null)?.at ?? moment(T, d); return { d, at, cells: T.members.map(m => { const s = T.snap.find(x => x.d === d && x.by === m.id), l = s ? toMin(s.t) - at : 0; return { m: m.id, ph: s?.ph || '', id: s?.id, late: l > ON ? l : 0 }; }) }; });

/* ── 頒獎典禮 ── */
export function awards(T) {
  const ids = T.members.map(m => m.id), out = [], cnt = (a, f = x => x.by) => id => a.filter(x => f(x) === id).length, part = c => { const a = T.exps.filter(e => c.includes(e.cat)); return id => Math.round(sum(a, e => shares(e)[id] || 0)); };
  const give = (k, t, f, why) => { const v = ids.map(id => [id, f(id)]), top = Math.max(0, ...v.map(x => x[1])), who = v.filter(x => x[1] === top).map(x => x[0]); if (top > 0 && (ids.length === 1 || who.length < ids.length)) out.push({ k, t, who, why: why(top, who) }); };
  const big = [...T.exps].filter(e => isM(T, e.by)).sort((a, b) => b.twd - a.twd)[0], pics = [...T.diary.flatMap(d => (d.ph || []).map(() => d.by)), ...T.stamp.filter(s => s.ph).map(s => s.by), ...T.snap.map(s => s.by), ...T.wild.filter(s => s.ph).map(s => s.by)], win = Object.fromEntries(score(T).map(x => [x.id, x.ok])), quick = rolls(T).flatMap(r => r.cells.filter(c => c.ph && !c.late).map(c => c.m)), late = [...T.exps].filter(e => e.time >= '21:00' && isM(T, e.by));
  give('pay', '人體提款機獎', cnt(T.exps.filter(e => e.amt > 0)), n => `先幫大家付了 ${n} 筆`); if (big && ids.length > 1) out.push({ k: 'big', t: '一擲千金獎', who: [big.by], why: `「${big.name}」一次付了 ${nt(big.twd)}` });
  give('eat', '美食家獎', part(['餐飲']), n => `吃掉了 ${nt(n)}`); give('shop', '血拼王獎', part(['購物', '藥品', '超市']), n => `買了 ${nt(n)} 的東西`); give('photo', '攝影大師獎', cnt(pics, x => x), n => `留下 ${n} 張照片`); give('pen', '金筆獎', cnt(T.diary), n => `寫了 ${n} 篇日記`);
  give('stamp', '足跡王獎', cnt(T.stamp), n => `蓋了 ${n} 個章`); give('wild', '動物之友獎', cnt(T.wild), n => `遇見 ${n} 種動物`); { const w = new Map(board(T).map(x => [x.m, x.w])); give('poker', '牌王獎', id => w.get(id) || 0, n => `連線打牌贏了 ${n} 局`); } give('quest', '祕密特務獎', cnt(T.quest.filter(q => q.ok)), n => `完成 ${n} 個祕密任務`); give('bet', '神預言獎', id => win[id] || 0, n => `猜對 ${n} 題`); give('snap', '秒殺快門獎', cnt(quick, x => x), n => `${n} 次準時拍到同一刻`); give('night', '夜貓子獎', cnt(late), n => `晚上九點後還花了 ${n} 次錢`);
  const none = ids.filter(id => !out.some(x => x.who.includes(id))); if (none.length) out.push({ k: 'mate', t: '最佳旅伴獎', who: none, why: '有你在，這趟旅行才完整' }); return out;
}
export const awardText = T => `「${T.name}」頒獎典禮\n${awards(T).map(a => `🏆 ${a.t}：${a.who.map(id => name(T, id)).join('、')}（${a.why}）`).join('\n')}`;

/* ── 旅行報紙 ── */
const acts = (T, d) => ({ exp: T.exps.filter(e => e.date === d), dy: T.diary.filter(x => x.d === d), st: T.stamp.filter(x => x.d === d), sn: T.snap.filter(x => x.d === d), qu: T.quest.filter(x => x.d === d && x.ok), wi: T.wild.filter(x => x.d === d) });
export const issues = (T, today) => T.days.map(d => d.date).filter(d => d <= today && Object.values(acts(T, d)).some(a => a.length));
const AD = ['徵求會摺地圖的旅伴，待遇：一支冰淇淋', '出售：多帶的三雙襪子，全新沒穿過', '尋物：昨天說好早起的決心', '本報提醒：充電線要記得從插座拔下來', '徵文：今天最好吃的是什麼？', '免費教學：如何把行李箱坐到關起來', '誠徵副駕駛，不可以睡著', '廣告招租，這裡看到的人都很閒'];
export function paper(T, d, w) {
  const a = acts(T, d), day = T.days.find(x => x.date === d), h = hash(T.id + d), out = [], deg = n => String(Math.round(n)).replace('-', '−') + '°', big = [...a.exp].sort((x, y) => y.twd - x.twd)[0], tot = sum(a.exp, e => e.twd);
  a.dy.forEach(x => { const s = x.txt.split(/(?<=[。！？!?])|\n/)[0].trim(); if (s) out.push({ h: `${name(T, x.by)}：「${[...s].length > 24 ? [...s].slice(0, 23).join('') + '…' : s.replace(/。$/, '')}」`, t: x.txt.trim() === s && [...s].length <= 24 ? '記者追問細節，當事人笑而不答。' : x.txt, by: `${name(T, x.by)}／特派報導` }); });
  if (big?.twd > 0) { const n = big.by === FUND ? '公費' : name(T, big.by); out.push(big.cat === '餐飲' ? { h: `「${big.name}」上桌，${nt(big.twd)} 一口氣吃掉`, t: `今天最大的一筆花在吃，由${n}先付。${big.store && big.store !== big.name ? `地點在${big.store}。` : ''}味道如何，請看當事人的表情。` } : { h: `${n}出手，${nt(big.twd)} 拿下「${big.name}」`, t: `這是今天最大的一筆，${big.store && big.store !== big.name ? `發生在${big.store}，` : ''}帳已經記好，請大家放心。` }); }
  if (a.st.length) out.push({ h: a.st.length > 1 ? `一天攻下 ${a.st.length} 個景點` : `成功抵達${a.st[0].n}`, t: `集章冊今天多了${a.st.map(s => `「${s.n}」`).join('、')}。` });
  [...new Set(a.wi.map(w => w.n))].forEach(n => { const l = a.wi.filter(w => w.n === n), who = [...new Set(l.map(w => name(T, w.by)))].join('、'), ph = l.some(w => w.ph); out.push({ h: ph ? `獨家直擊！${who}拍到${n}` : `${who}目擊${n}`, t: ph ? '動物圖鑑點亮一格，當事動物不願受訪。' : '可惜來不及拍照，只能請大家相信。' }); });
  a.qu.forEach(q => out.push({ h: `祕密任務曝光，${name(T, q.by)}得手`, t: `任務內容是「${q.t}」，本人表示過程驚險。` })); if (a.sn.length) out.push({ h: `同一刻，${a.sn.length} 個人都在做什麼？`, t: `${a.sn.map(s => name(T, s.by)).join('、')}交出了今天的照片。` });
  const k = a.dy.length && out.length > a.dy.length ? h % 3 === 0 ? a.dy.length : h % a.dy.length : 0, [top] = out.splice(k, 1);
  return { no: issues(T, d).length, d, area: day?.area || '', title: day?.title || '', head: top?.h || '平安的一天', lead: top?.t || '今天沒有大新聞，就是最好的新聞。', by: top?.by || '本報記者', wx: w ? `最高 ${deg(w.hi)}　最低 ${deg(w.lo)}${Math.round(w.s || 0) ? `　新雪 ${Math.round(w.s)} 公分` : ''}` : '', pic: a.dy.flatMap(x => x.ph || [])[0] || a.st.find(s => s.ph)?.ph || a.wi.find(s => s.ph)?.ph || a.sn[0]?.ph || '', items: out, money: a.exp.length ? `今天花了 ${nt(tot)}，共 ${a.exp.length} 筆` : '', ad: AD[h % AD.length] };
}
export const PAPER_CSS = `.news{background:#F6EFDD;color:#2E2A26;padding:18px 16px;font-family:"Noto Serif TC","Songti TC","PMingLiU",serif;line-height:1.75;break-inside:avoid}.news *{color:inherit}.news .mast{text-align:center;border-bottom:4px double #2E2A26;padding-bottom:8px}.news .mast b{display:block;font-size:30px;font-weight:700;line-height:1.3;overflow-wrap:anywhere}.news .mast span{display:flex;flex-wrap:wrap;justify-content:space-between;gap:0 12px;font-size:14px;border-top:1px solid #2E2A26;margin-top:6px;padding-top:5px}.news h3{font-size:27px;font-weight:700;line-height:1.35;margin:14px 0 4px;overflow-wrap:anywhere}.news .by{font-size:14px;margin-bottom:8px}.news img{display:block;width:100%;max-height:420px;object-fit:cover;filter:grayscale(1) contrast(1.08) sepia(.18);border:1px solid #2E2A26;margin:8px 0}.news p{white-space:pre-wrap;overflow-wrap:anywhere;text-align:justify}.news .cols{margin-top:14px;border-top:2px solid #2E2A26}.news .cols section{margin:0;padding:10px 0;border-bottom:1px solid #A79C86}.news h4{font-size:19px;font-weight:700;line-height:1.4;overflow-wrap:anywhere}.news .foot2{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px;font-size:14px}.news .foot2 div{border:1px solid #2E2A26;padding:8px}.news .foot2 b{display:block;font-weight:700}`;
export const paperHtml = (p, T, img = u => u) => `<article class="news"><div class="mast"><b>${esc(T.name)}日報</b><span><i style="font-style:normal">第 ${p.no} 號</i><i style="font-style:normal">${p.d.replaceAll('-', '/')}（${wd(p.d)}）</i><i style="font-style:normal">${esc(p.area || '旅途中')}</i></span></div><h3>${esc(p.head)}</h3><p class="by">${esc(p.by)}</p>${p.pic ? `<img src="${esc(img(p.pic))}" alt="今天的照片">` : ''}<p>${esc(p.lead)}</p>${p.items.length ? `<div class="cols">${p.items.map(x => `<section><h4>${esc(x.h)}</h4><p>${esc(x.t)}</p></section>`).join('')}</div>` : ''}<div class="foot2"><div><b>${p.wx ? '天氣' : '今日行程'}</b>${esc(p.wx || p.title || '自由活動')}${p.money ? `<br>${esc(p.money)}` : ''}</div><div><b>分類廣告</b>${esc(p.ad)}</div></div></article>`;
export const bookHtml = (T, l, img) => `<!DOCTYPE html><html lang="zh-Hant-TW"><head><meta charset="utf-8"><title>${esc(T.name)}日報</title><style>*{box-sizing:border-box;margin:0}body{background:#fff;max-width:760px;margin:0 auto;padding:12px;-webkit-print-color-adjust:exact;print-color-adjust:exact}${PAPER_CSS}.news{margin-bottom:18px}.news+.news{break-before:page}</style></head><body>${l.map(p => paperHtml(p, T, img)).join('')}</body></html>`;

/* ── 旅伴泡泡：一天內旅伴剛做了什麼，封面上他的頭像會冒出來 ── */
// at：每筆最後更新的時間。編號裡有建立時間的用建立時間，別人後來改過才不會又冒一次。祕密任務和信不放，免得洩漏
export function buzz(T, me, { at, now, today, seen = {} }) {
  const out = [], put = (x, by, go, t, ms) => { ms ??= +/_(\d{13})_/.exec(x.id)?.[1] || at[x.id]; if (by !== me && isM(T, by) && now - ms < 864e5 && !seen[x.id]) out.push({ id: x.id, by, t, go, ms }); };
  T.luck.forEach(l => l.d === today && put(l, l.by, 'today', `搖到${l.rank}！`)); T.stamp.forEach(s => !s.id.startsWith('stamp:x_q:') && put(s, s.by, 'stamp', `在「${s.n}」蓋了章`)); T.snap.forEach(s => put(s, s.by, 'snap', '拍了同一刻')); T.wild.forEach(w => put(w, w.by, 'wild', `${w.ph ? '拍' : '看'}到了${w.n}`));
  T.exps.forEach(e => put(e, e.created || e.by, 'money', `記了「${e.name}」`, Date.parse(e.at) || undefined)); T.diary.forEach(x => put(x, x.by, 'memoir', '寫了日記')); T.bet.forEach(b => put(b, b.by, 'bet', `打賭「${b.q}」`));
  T.wish.forEach(w => put(w, w.by, 'wish', `想去「${w.t}」`)); T.vote.forEach(v => { const w = T.wish.find(w => w.id === v.w); if (w) put(v, v.by, 'wish', `投票了「${w.t}」`); });
  waiting(T, me, now).forEach(x => put(x, x.by, 'poker', '開了一桌牌，等你來'));
  return out.sort((a, b) => b.ms - a.ms);
}

/* ── 每天的紀錄（回憶錄用）：把那天留下的每一種事照時間排好。只放已經公布的，因為回憶錄會傳給別人看 ── */
export function daybook(T, me, today, min) {
  const day = new Map(), n = id => id === FUND ? '公費' : name(T, id), all = a => a.map(n).join('、'), deg = v => String(Math.round(v)).replace('-', '−') + '°', sg = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v);
  const put = (d, k, ic, x, o = {}) => { if (!d || d > today) return; const { s = '', t = '', ph = [] } = o; if (!day.has(d)) day.set(d, []); day.get(d).push({ k, ic, x, s: Array.isArray(s) ? s.filter(Boolean).join('；') : s, t, ph: ph.filter(Boolean) }); };
  T.sky.forEach(w => { const [ic, x] = sky(w.c); put(w.d, 'sky', ic || '🌡️', [x, w.hi != null && `最高 ${deg(w.hi)}`, w.lo != null && `最低 ${deg(w.lo)}`, Math.round(w.s || 0) && `新雪 ${Math.round(w.s)} 公分`, w.cm && `積雪${w.e ? '約' : ''} ${w.cm} 公分`].filter(Boolean).join('，'), { s: w.w?.length ? '發布過：' + w.w.join('、') : '' }); });
  T.luck.forEach(l => put(l.d, 'luck', '🎋', `${n(l.by)}搖到${l.rank}`, { t: l.t, s: l.line }));
  T.stamp.filter(s => !s.id.startsWith('stamp:x_q:')).forEach(s => put(s.d, 'stamp', '📍', `${n(s.by)}在「${s.n}」蓋了章`, { t: s.t, ph: [s.ph] }));
  T.wild.forEach(w => put(w.d, 'wild', '🐾', `${n(w.by)}${w.ph ? '拍' : '看'}到了${w.n}`, { t: w.t, ph: [w.ph] }));
  T.exps.forEach(e => { const bill = /[¥₩฿£€$]/.test(e.note); put(e.date, 'exp', '💰', `${n(e.by)}${e.amt < 0 ? '收到' : '付了'}${e.name} ${nt(Math.abs(e.twd))}`, { t: e.time, s: [e.store !== e.name && e.store, !bill && e.note], ph: bill ? [] : [e.photo] }); });   // 收據的照片和品項不放
  T.snap.forEach(s => put(s.d, 'snap', '📸', `${n(s.by)}拍了同一刻`, { t: s.t, ph: [s.ph] }));
  quests(T, '', today, min).filter(q => q.t).forEach(q => { const s = T.stamp.find(s => s.id === `stamp:x_q:${q.d}:${q.by}`); put(q.d, 'quest', '🕵️', `${n(q.by)}的祕密任務：${q.t}`, { t: s?.t, s: q.ok ? '完成了' : '沒有完成', ph: [s?.ph] }); });
  T.poll.forEach(p => { const g = (v, l) => { const a = p.v.filter(x => (x.v || 'yes') === v); return a.length ? `${l}：${all(a.map(x => x.by))}` : ''; }; put(p.d, 'poll', '🗳️', `決定去${p.t}${p.to ? `，排在 ${md(p.to)}` : ''}`, { s: [g('yes', '想去'), g('ok', '都可以'), g('no', '不想去'), ...p.v.filter(x => x.say).map(x => `${n(x.by)}說「${x.say}」`)] }); });
  bets(T, me, today).filter(b => b.done).forEach(b => put(b.ad || b.d || T.end, 'bet', '🎲', `打賭「${b.q}」答案是${b.ans}`, { s: b.right.length ? '猜對的是' + all(b.right) : '沒有人猜對' }));
  T.games.forEach(g => g.rounds.forEach((r, i) => { const who = g.players.filter(p => r.s[p.id] != null).map(p => `${T.members.find(m => m.id === p.ref)?.n || p.n} ${sg(r.s[p.id])}`); put(r.date, 'game', '🃏', `${g.name}第 ${i + 1} 局`, { s: who.join('、') }); }));
  T.games.filter(g => g.end && g.rounds.length).forEach(g => { const l = gstat(g.players, g.rounds).filter(x => x.n), nm = x => T.members.find(m => m.id === x.p.ref)?.n || x.p.n, low = l.at(-1); put(g.end, 'game', '🏆', `${g.name}結束，${l.filter(x => x.tot === l[0].tot).map(nm).join('、')}第一名`, { s: g.stake && low.tot < l[0].tot ? `${l.filter(x => x.tot === low.tot).map(nm).join('、')}要：${g.stake}` : '' }); });
  byDay(T).forEach(({ d, n: c, l }) => put(d, 'poker', '🍟', `連線打牌 ${c} 局${l[0]?.c > 0 ? `，${all(l.filter(x => x.rank === 1).map(x => x.m))}贏最多` : ''}`, { s: l.map(x => `${n(x.m)} ${sg(x.c)}`).join('、') + ' 金幣' }));
  T.settles.forEach(s => put(s.date, 'settle', '🤝', s.to === FUND ? `${n(s.from)}繳公費 ${nt(s.amt)}` : `${n(s.from)}給${n(s.to)} ${nt(s.amt)}`));
  T.diary.forEach(x => put(x.d, 'diary', '✏️', `${n(x.by)}的日記`, { s: x.txt, ph: x.ph }));
  if (today >= T.end) T.cap.filter(c => !c.to).forEach(c => put(T.end, 'cap', '💌', `${n(c.by)}寫給大家的信`, { s: c.txt }));
  const sort = l => l.sort((a, b) => (b.k === 'sky') - (a.k === 'sky') || (a.t || '99').localeCompare(b.t || '99')), days = T.days.filter(d => d.date <= today && (day.has(d.date) || d.items.length)).map(d => ({ k: d.date, d: d.date, no: dayNo(T, d), title: d.title || '', area: d.area || '', plan: d.items.map(i => [i.t, i.txt].filter(Boolean).join(' ')), rows: sort(day.get(d.date) || []) }));
  const rest = (k, no, f) => { const rows = [...day.keys()].filter(d => !T.days.some(x => x.date === d) && f(d)).sort().flatMap(d => sort(day.get(d)).map(r => ({ ...r, x: `${md(d)} ${r.x}` }))); return rows.length ? [{ k, d: '', no, title: '', area: '', plan: [], rows }] : []; };
  return [...rest('pre', '出發前', d => d < T.start), ...days, ...rest('post', '回家後', d => d > T.end)];
}

/* ── 往年今天 ── */
export function yearsAgo(T, today) {
  const y = +today.slice(0, 4), day = T.days.find(d => { const n = y - +d.date.slice(0, 4); return n >= 1 && addYear(d.date, n) === today; }); if (!day) return null; const a = acts(T, day.date), pre = !!day.pre;
  return { y: y - +day.date.slice(0, 4), date: day.date, day, no: pre ? 0 : diffDay(T.start, day.date) + 1, of: nDays(T), twd: sum(a.exp, e => e.twd), n: a.exp.length, txt: a.dy.find(x => x.txt)?.txt || '', pic: a.dy.flatMap(x => x.ph || [])[0] || a.st.find(s => s.ph)?.ph || a.wi.find(s => s.ph)?.ph || a.sn[0]?.ph || '' };
}

/* ── 體感翻譯 ── */
const FEEL = [[38, '像站在烤箱門口，多喝水，少曬太陽'], [33, '像洗完熱水澡沒開電扇'], [28, '走幾步就流汗，短袖就好'], [22, '最舒服的溫度'], [16, '像冷氣開太強的辦公室，帶件薄外套'], [10, '像台北冬天的晚上，外套要穿'], [4, '跟冰箱的冷藏室差不多'], [-3, '像站在打開的冰箱前面吹風，帽子手套戴上'], [-10, '鼻子和耳朵會凍到發紅，圍巾拉高一點'], [-17, '快跟冷凍庫一樣冷，頭髮濕濕的會結冰'], [-25, '跟家裡的冷凍庫一樣冷，露出來的皮膚會刺痛'], [-Infinity, '比冷凍庫還冷，臉也要包起來，別在外面站太久']];
export const feels = n => n == null ? '' : FEEL.find(([v]) => n >= v)[1];

/* ── 首頁提醒：現在有什麼可以一起玩。seen：這支手機已經看過的 ── */
export function nudges(T, me, d, min, seen = {}) {
  if (T.archived || !isM(T, me)) return []; const out = [], trip = inTrip(T, d), s = snapState(T, me, d, min), after = d >= T.end && d <= addDay(T.end, 7), op = letters(T, me, d).filter(x => x.open).length, left = d <= T.end ? bets(T, me, d).filter(b => !b.mine && !b.lock).length : 0;
  if (s?.k === 'now' || s?.k === 'late') out.push({ k: 'snap', at: s.at, now: s.k === 'now' }); if (trip && !T.quest.some(q => q.d === d && q.by === me)) out.push({ k: 'quest' });
  if (after && op && !seen.open) out.push({ k: 'open', n: op }); if (after && T.exps.length && !seen.award) out.push({ k: 'award' }); if (left) out.push({ k: 'bet', n: left });
  if (d < T.start && diffDay(d, T.start) <= 14 && !T.cap.some(c => c.by === me)) out.push({ k: 'cap' }); return out;
}
