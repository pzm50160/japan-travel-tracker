import * as C from './core.js';
import * as X from './tools.js';
import * as W from './warn.js';
import * as WL from './wild.js'; import * as PK from './poker.js';
import * as R from './refund.js';
import * as GD from './guide.js';
import * as DL from './deal.js';
import { say } from './say.js';
import * as G2 from './geo.js';
import * as ST from './stamp.js';
import * as SC from './scene.js';
import * as CD from './cards.js';
import { art as sightArt } from './place.js';
import * as FM from './film.js';
import * as PL from './play.js';
import * as PU from './push.js';
import * as BK from './backup.js'; import { openMap, DAYC, rideOf, preload } from './map.js';
import { CATS, PAYS, EMOJIS, TRANSPORT, PHRASES, SPEAK, CONTACTS, PACK_BASE, PACK_COLD, PACK_COOL, PACK_WARM, PACK_HOT, PACK_WATER, COUNTRY, LIVE, MISSIONS, LUCK, BETS } from './data.js';
import { sb, savedUser, makeStore, makeApi, photoUrl, flags, zh } from './api.js';
import { Sync } from './sync.js';
import { EXT, GAME } from './config.js';
const { D, md, wd, fmt, addDay, diffDay, uid, CUR, toMin, stayOf } = C;

/* ── 小工具 ── */
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => C.local(new Date()), now = () => new Date().toTimeString().slice(0, 5), nowMin = () => toMin(now());
const nt = n => fmt(n, 'TWD'), sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { return null; } };
const CC = ['coral', 'yellow', 'sky', 'green', 'coral-l', 'yellow-l', 'sky-l', 'green-l'], AC = ['sky-l', 'green-l', 'yellow-l', 'coral-l'], FC = ['yellow', 'sky', 'green', 'coral'];
const I = {
  today: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>', plan: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8 3v4M16 3v4"/>', add: '<path d="M12 4v16M4 12h16"/>', money: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  more: '<rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2"/>' };
const ic = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
const PEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-5L16 4l4 4L9 19z"/></svg>';
const PLAIN = '<svg viewBox="0 0 640 240" preserveAspectRatio="xMidYMid slice" role="img" aria-label="插圖：飛機飛過山丘"><rect width="640" height="240" fill="#E1F0F6"/><circle cx="530" cy="60" r="28" fill="#F6D27A" stroke="#3E3A39" stroke-width="3"/><path d="M-10 190Q110 70 230 170T470 140T650 180V250H-10Z" fill="#B9DAA5" stroke="#3E3A39" stroke-width="3"/><path d="M-10 215Q160 150 330 212T650 205V250H-10Z" fill="#F2A497" stroke="#3E3A39" stroke-width="3"/><g class="float"><path d="M210 88l46-10 34-52h18l-14 47 46-9 14-20h13l-7 30 13 25h-15l-19-14-42 6 17 43h-19l-41-40-44 3z" fill="#fff" stroke="#3E3A39" stroke-width="3" stroke-linejoin="round"/></g></svg>';

let night = false; const setTheme = () => { const k = ls('theme') || 'light', dark = night || k === 'dark' || k === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches; document.documentElement.classList.toggle('dark', dark); $('meta[name=theme-color]').content = dark ? '#23201F' : '#FFFCF6'; }; setTheme(); matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', setTheme);

/* ── 狀態 ── */
let user = null, store = null, api = null, sync = null, unwatch = null, cache = null, list = [], listState = '', upack = {};
const U = { day: null, plan: 'days', mday: '', pin: null, geo: null, film: null, fo: { kind: '', money: '' }, money: 'list', by: 'date', q: '', tq: '', game: null, gf: '', who: '', fq: '', draft: null, tk: null, packEdit: false, open: {}, days: {}, sort: null, sheet: null, d: null, undo: null, busy: false, auth: 'in', oldGame: null };
const T = () => cache ||= sync.model();
const has = () => !!(sync?.id && sync.base);
const M = id => T().members.find(m => m.id === id) || (id === X.FUND ? { n: '公費', e: '💰', a: '' } : { n: '已移除的旅伴', e: '👤', a: '' });
const me = () => T().members.some(m => m.id === T().me) ? T().me : T().members[0]?.id;
const guest = () => !!user?.is_anonymous, ro = () => T().archived;
const exps = () => T().exps;
const LOCAL = new Map(), img = u => LOCAL.get(u) || u;   // 還沒上傳的照片先用手機裡的
const face = (x, c = 'av') => x.a ? `<span class="${c}"><img src="${esc(img(x.a))}" alt="" loading="lazy"></span>` : `<span class="${c}">${esc(x.e || (x.n || '?')[0])}</span>`;
const av = id => face(M(id));
// 主要顯示的貨幣（跟舊版用同一個設定，每支手機各自記）
const mainCur = () => T().cur === 'TWD' ? 'TWD' : ls('tripCurrency_' + T().id) === 'TWD' || !ls('tripCurrency_' + T().id) ? 'TWD' : T().cur;
const two = a => { const w = sum(a, e => e.twd), l = sum(a, e => C.loc(e, T())); return money2(w, l); };
const both = (w, l) => { const [a, b] = money2(w, l); return mainCur() === 'TWD' ? a : a + '・' + b; };   // 主要貨幣選當地貨幣時，後面附台幣
const money2 = (w, l) => T().cur === 'TWD' ? [nt(w), ''] : mainCur() === 'TWD' ? [nt(w), fmt(l, T().cur)] : [fmt(l, T().cur), nt(w)];
const mapUrl = q => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
const mapOf = s => mapUrl(s.q || s.addr || s.name);

// 每個編輯視窗打開時看到的內容。按儲存時跟它比，才不會把旅伴中途改好的又寫回舊的
const SEEN = new WeakMap(), seenNow = () => U.seen?.id === sync.id ? U.seen.v : null, seen = () => seenNow() ? C.build(seenNow()) : T();
// 所有修改都走這裡：改一份副本 → 存進手機 → 成功才顯示訊息（附復原）
let acting = Promise.resolve(); const act = (...a) => acting = acting.then(() => doAct(...a), () => doAct(...a));   // 排隊執行：連點兩下時，後一個一定看得到前一個的結果
async function doAct(fn, msg, always) {
  if (!always && ro()) { toast('旅程已封存，只能查看'); return false; }
  const s = seenNow(), t = s ? C.build(s) : sync.model(), r = fn(t); if (r === false) return false;
  try { const undo = await sync.commit(t, s); const m = typeof msg === 'function' ? msg() : msg; if (m) toast(m, async () => { await undo(); toast('已復原'); }); return true; }
  catch (e) { toast('沒有存成功：' + e.message); return false; }
}

/* ── 共用畫面 ── */
const seg = (k, v, o) => `<div class="seg">${o.map(([a, b]) => `<button data-a="ui" data-k="${k}" data-v="${a}" aria-pressed="${a === v}">${b}</button>`).join('')}</div>`;
const back = t => `<p><a class="btn sm" href="#more">← 更多</a></p><h1 style="margin:12px 0 16px">${t}</h1>`;
const fold = (k, title, c, body, open) => `<details class="fold" data-open="${esc(k)}" ${U.open[k] ?? open ? 'open' : ''}><summary style="background:var(--${c})">${title}</summary>${body}</details>`;
const edit = (a, id, label, x = '') => ro() ? '' : `<button class="edit" data-a="${a}" data-id="${esc(id)}" ${x} aria-label="${esc(label)}">${PEN}</button>`;
const add = (a, t, x = '') => ro() ? '' : `<button class="btn sm" data-a="${a}" ${x}>${t}</button>`;
const isReceipt = e => /[¥₩฿£€$]/.test(e.note);   // 掃描的收據一定會把品項金額寫進備註
const stack = ids => `<span class="stack" role="img" aria-label="${esc(ids.map(k => M(k).n).join('、'))}">${ids.map(k => face(M(k), 'av sm')).join('')}</span>`;
// 分給誰：一樣多就疊頭像加「每人多少」，不一樣多就每個人各自列出；只算付款人自己的不顯示
function splitLine(e) {
  const s = Object.entries(C.shares(e)).filter(([, v]) => Math.abs(v) > .5), ids = s.map(x => x[0]), n = k => esc(M(k).n); if (!s.length || s.length === 1 && ids[0] === e.by) return '';
  if (s.length === 1) return `<small class="split">${stack(ids)}算${n(ids[0])}的</small>`;
  if (s.every(x => Math.abs(x[1] - s[0][1]) < .5)) return `<small class="split">${stack(ids)}<span>${ids.length < T().members.length && ids.length < 4 ? ids.map(n).join('、') + ' 各' : '每人'} ${nt(s[0][1])}</span></small>`;
  return `<small class="split">${s.map(([k, v]) => `<span class="one">${face(M(k), 'av sm')}${n(k)} <b class="num">${nt(v)}</b></span>`).join('')}</small>`;
}
function expRow(e, sorting, dated = U.by !== 'date') {
  const sp = splitLine(e), wait = sync.queue.some(o => o.t === 'exp' && o.id === e.id);
  const info = [dated ? md(e.date) : '', e.by === X.FUND ? '公費付' : '', e.cat, e.time, sp ? '' : '自付', e.pay, e.store && e.store !== e.name ? e.store : ''].filter(Boolean).map(esc).join('・');
  return `<div class="exp${sorting ? ' sorting' : ''}" data-id="${esc(e.id)}" ${sorting ? '' : `data-a="exp" role="button" tabindex="0"`}>${sorting || e.by === X.FUND ? av(e.by) : `<button class="avb" data-a="memShow" data-id="${esc(e.by)}" aria-label="${esc(M(e.by).n)}的資料">${av(e.by)}</button>`}<span>${esc(e.name)}<small>${info}</small>${wait ? '<span class="tag" style="background:var(--coral-l)">等待上傳</span>' : ''}${e.manual ? '<span class="tag">↕ 手動</span>' : ''}${e.amt < 0 ? '<span class="tag" style="background:var(--green-l)">退款</span>' : ''}${e.photo && isReceipt(e) ? `<button class="tag" data-a="photo" data-v="${esc(e.photo)}" style="background:var(--sky-l)">看收據</button>` : ''}${sp}${e.photo && !isReceipt(e) ? `<button class="ph" data-a="photo" data-v="${esc(e.photo)}" aria-label="放大照片"><img src="${esc(img(e.photo))}" alt="" loading="lazy"></button>` : ''}</span><span class="amt num">${fmt(e.amt, e.cur)}<small>${e.cur === 'TWD' ? '' : nt(e.twd)}</small></span></div>`;
}
const fuelBox = d => d.fuel ? fold('fuel', '沿途加油與超商', 'sky-l', `<div><p>${esc(d.fuel.route)}</p><p class="soft">${esc(d.fuel.sum)}</p><table>${d.fuel.list.map(x => `<tr><td>${x[2] === 'g' ? '加油' : '超商'}　${esc(x[1])}</td><td class="num">${esc(x[0])} km</td></tr>`).join('')}</table><p style="margin-top:8px">${esc(d.fuel.note)}</p></div>`) : '', riskBox = d => d.risks?.length ? fold('risk', '路況風險與備案', 'coral-l', `<div>${d.risks.map(r => `<div class="li"><div class="g">${esc(r.road)}：${esc(r.risk)}<small>改成：${esc(r.plan)}</small></div></div>`).join('')}</div>`) : '';
function spotBox(k) {
  const s = T().spots[k]; if (!s) return '';
  const r = (a, v) => v ? `<dt>${a}</dt><dd class="v num">${esc(v)}</dd><dd><button class="btn sm" data-a="copy" data-v="${esc(v)}">複製</button></dd>` : '';
  return `<div class="spot"><dl>${r('MapCode', s.mc)}${r('電話', s.tel)}${r('地址', s.addr)}</dl>${s.note ? `<p>${esc(s.note)}</p>` : ''}<div class="row" style="margin-top:8px"><a class="btn sm y" target="_blank" rel="noopener" href="${esc(mapOf(s))}">開地圖</a>${s.tel ? `<a class="btn sm" href="tel:${esc(s.tel.replace(/[^\d#+]/g, ''))}">撥打</a>` : ''}${s.addr ? `<button class="btn sm" data-a="driver" data-k="${esc(k)}">給司機看</button>` : ''}</div></div>`;
}
const flight = f => `<div class="card" style="margin-bottom:14px"><div class="pad" style="background:var(--${FC[Math.abs(T().flights.indexOf(f)) % 4]});border-bottom:var(--thin);display:flex;justify-content:space-between;align-items:center"><span>${esc(f.no)}<br>${f.date ? md(f.date) + '（' + wd(f.date) + '）' : ''}${esc(f.air)}</span>${edit('flight', f.id, '修改航班')}</div><div class="pad fl"><div><b class="num">${esc(f.ft || '--:--')}</b><br>${esc(f.from)}</div><span>→</span><div><b class="num">${esc(f.tt || '--:--')}</b><br>${esc(f.to)}</div></div>${f.note ? `<p class="pad soft" style="border-top:2px dotted var(--dot)">${esc(f.note)}</p>` : ''}</div>`;
const ck = (i, g) => `<div class="ckr"><label class="ck"><input type="checkbox" data-ck="${esc(i.id)}" ${i.done ? 'checked' : ''} ${ro() ? 'disabled' : ''}><span>${esc(i.t)}${i.s ? `<small>${esc(i.s)}</small>` : ''}${i.who || i.due ? '<span class="tags">' : ''}${i.who && T().members.some(m => m.id === i.who) ? `<span class="tag">${esc(M(i.who).n)}負責</span> ` : ''}${i.due ? `<span class="tag" style="background:var(--${!i.done && i.due < today() ? 'coral' : !i.done && diffDay(today(), i.due) <= 3 ? 'yellow' : 'card'})">${md(i.due)} 前${!i.done && i.due < today() ? '，已過期' : ''}</span>` : ''}${i.who || i.due ? '</span>' : ''}</span></label>${g ? edit('todo', i.id, '修改 ' + i.t) : ''}</div>`;
const bars = (rows, color) => { const m = Math.max(...rows.map(r => r[1]), 1); return rows.map(([k, v, sub, c, l, f]) => `<div class="bar" style="--c:var(--${c || color})"><div><span>${f || ''}${esc(k)}</span><span class="num">${both(v, l)}</span></div><i style="width:${Math.max(0, v / m * 100)}%"></i>${sub ? `<small class="soft">${esc(sub)}</small>` : ''}</div>`).join('') || '<p>還沒有花費</p>'; };
const phrases = () => T().jp.length ? T().jp : PHRASES[T().cur] || [], contacts = () => T().sos.length ? T().sos : CONTACTS[T().cur] || [];
const range = (s, e) => `${s.replaceAll('-', '/')} 到 ${e.slice(0, 4) === s.slice(0, 4) ? md(e) : e.replaceAll('-', '/')}`;

/* ── 行李 ── */
const TEMPS = { cold: ['冬天 0–15°C', PACK_COLD], cool: ['涼爽 15–25°C', PACK_COOL], warm: ['溫熱 25–32°C', PACK_WARM], hot: ['炎熱 32°C 以上', PACK_HOT] };
function packDoc(t) {   // 第一次打開：用出發月份猜季節，並沿用舊版在這支手機勾過的
  const p = t.pack; if (p.id) return p; const m = +t.start.slice(5, 7); let old = {}; try { old = JSON.parse(ls('packChecked_' + t.id)) || {}; } catch { /* 沒有舊資料 */ }
  return { id: 'pack:' + user.id, owner: user.id, temp: m >= 11 || m <= 3 ? 'cold' : m >= 6 && m <= 9 ? 'hot' : 'cool', water: false, st: Object.fromEntries(Object.entries(old).filter(x => x[1])) };
}
function packGroups() {
  const p = packDoc(T()), hid = new Set(upack.hiddenItems || []), g = {};
  T().packx.forEach(x => g['這趟建議：' + x.title] = x.items.map(([t, s]) => ({ name: t, note: s, trip: 1 })));
  [...PACK_BASE, ...(TEMPS[p.temp]?.[1] || []), ...(p.water ? PACK_WATER : [])].filter(i => !hid.has(i.name)).forEach(i => (g[i.cat] ??= []).push(i));
  (upack.customItems || []).forEach(i => (g[i.cat] ??= []).push({ ...i, own: 1 }));
  return Object.entries(g);
}
async function saveUpack(d, msg) { const old = upack, put = v => { upack = v; store.put('upack', v); return sync.push([{ t: 'upack', a: 'up', id: 'upack', row: v }]); }; await put(d); toast(msg, () => put(old)); }

/* ── 牌局 ── */
const sg = n => (n > 0 ? '+' : '') + n, gc = n => n > 0 ? 'pos' : n < 0 ? 'neg' : '';
const pn = p => { const m = p.ref && T().members.find(x => x.id === p.ref); return m || p; };
const G = (t = T()) => t.games.find(g => g.id === U.game) || t.games.at(-1);
// 場次設定裡的加倍規則：每條幾倍、滿多少才算，都可以改
const xs = l => l.map(n => [n, n + ' 倍']), ruleBox = d => { const R = DL.rules(d.md, d.ru); if (!R.length) return ''; const c = (k, o, v) => chips('ru.' + k, o.map(([a, b]) => [String(a), b]), String(v)); return fold('gRule', '加倍規則，可以改', 'sky-l', `<div class="rulb"><p class="soft">碰在一起就一直乘。現在是：${esc(DL.ruleText(d.md, d.ru)) || '都不加倍'}</p>${d.md === 'big2' ? `<span class="lab">每人發幾張</span>${c('hand', [[13, '13 張'], [17, '17 張（三個人發完）']], DL.handOf(d.ru))}` : ''}${R.map(r => `<div class="rul"><span class="lab">${r.n ? `超過 <input id="f-ru.${r.k}N" class="num" data-f="ru.${r.k}N" type="number" inputmode="numeric" min="1" value="${esc(d.ru[r.k + 'N'] ?? r.n)}" aria-label="超過幾${esc(r.u)}"> ${esc(r.u)}` : esc(r.t)}</span>${c(r.k, r.add ? [[-1, '不算'], [5, '+5 分'], [10, '+10 分']] : r.k === 'cov' ? [[-1, '不算'], [1, '只算贏'], ...xs([2, 3, 4, 5])] : [[1, '不加'], ...xs(r.k === 'last7' ? [2, 4, 8] : [2, 3, 4])], r.v)}</div>`).join('')}</div>`); };
const winSum = d => { const s = skip => sum(d.players, p => p.id === skip || d.out[p.id] ? 0 : parseInt(d.s[p.id]) || 0); if (d.win) d.s[d.win] = -s(d.win); return s(); };
const sumTxt = n => n ? `加起來是 ${sg(n)}，不是 0。如果玩法本來就這樣，可以直接儲存。` : '加起來剛好是 0';
const felt = (h, c = '') => `<section class="felt ${c}">${CD.cloth()}<div>${h}</div></section>`;   // 牌桌
const named = g => ({ ...g, players: g.players.map(p => ({ ...p, n: pn(p).n })) });   // 旅伴改過名字時用新的
const party = n => `<div class="party" aria-hidden="true">${Array.from({ length: 28 }, (_, i) => `<i style="left:${i * 37 % 100}%;background:var(--${FC[i % 4]});animation-delay:${n + i * 53 % 700}ms"></i>`).join('')}</div>`;
// 選了玩法的那一局：照填的內容即時算出每個人幾分
const dealOf = d => DL.score(d.m, d.players.filter(p => !d.out[p.id]).map(p => p.id), d.c, { win: d.win, f: d.f, ru: d.ru });
const dealSum = d => { const r = dealOf(d), nm = id => esc(pn(d.players.find(p => p.id === id)).n); return r.bad ? `<span class="soft">${esc(r.bad)}</span>${r.tie ? `<span class="chips" style="margin-top:8px">${r.tie.map(id => `<button type="button" data-a="gWin" data-id="${esc(id)}" aria-pressed="false">${nm(id)}</button>`).join('')}</span>` : ''}` : d.players.filter(p => p.id in r.s).map(p => `<span class="nw">${esc(pn(p).n)} <b class="num ${gc(r.s[p.id])}">${sg(r.s[p.id])}</b></span>`).join('　') + Object.entries(r.why).map(([id, t]) => `<br><span class="soft">${nm(id)}：${esc(t)}</span>`).join('') + (r.warn ? `<br><span class="soft">${esc(r.warn)}</span>` : ''); };
const rndNote = (r, p) => { const c = r.c?.[p.id]; if (r.f?.[p.id + ':cov'] && r.w === p.id) return '<small>全蓋</small>'; if (c == null || r.m === 'big2' && r.w === p.id) return ''; const run = r.m === 'sev' && +r.f?.[p.id + ':run'] || 0, b = r.m === 'sev' ? DL.lost(c, run, r.x) : c, k = r.m !== 'red' && b > 0 && r.s[p.id] < 0 ? -r.s[p.id] / b : 1; return `<small>${r.m === 'sev' ? c ? `蓋 ${c} 點` : r.f?.[p.id + ':last7'] ? '尾張 7' : '脫手' : `${r.m === 'big2' ? '剩 ' : ''}${c} ${DL.mode(r.m).u || ''}`}${run ? `・接龍 ${run} 條` : ''}${k > 1 ? ` × ${k}` : ''}</small>`; };
// 走勢圖：每個人一條線，顏色跟著人走；點某一局，下面寫出那時候每個人幾分。最多畫六個人，顏色才分得清楚
function gChart(g) {
  const l = DL.trend(g).slice(0, 6), n = g.rounds.length, W = 340, H = 176, R = 84, a = l.flatMap(x => x.v), hi = Math.max(...a, 1), lo = Math.min(...a, -1), x = i => 12 + i * (W - R - 12) / n, y = v => 14 + (hi - v) / (hi - lo) * (H - 28), at = U.gt > 0 && U.gt <= n ? U.gt : n;
  const end = l.map((s, i) => ({ i, y: y(s.v[n]) })).sort((p, q) => p.y - q.y); end.forEach((e, k) => { if (k) e.y = Math.max(e.y, end[k - 1].y + 19); }); const over = end.at(-1).y - (H - 8); if (over > 0) end.forEach((e, k) => { e.y = Math.min(e.y, H - 8 - (end.length - 1 - k) * 19); });
  const cap = (at === n ? '現在' : `第 ${at} 局後`) + '：' + l.map((s, i) => [s, i]).sort((p, q) => q[0].v[at] - p[0].v[at]).map(([s, i]) => `<span class="nw"><i class="dot" style="background:var(--g${i + 1})"></i>${esc(pn(s.p).n)} <b class="num">${sg(s.v[at])}</b></span>`).join('　');
  return `<section><h2>走勢</h2><div class="card pad gch"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="每個人的總分走勢，下面有文字說明"><path d="M12 ${y(0)}H${W - R}" class="zero"/><text x="${W - R - 2}" y="${y(0) - 4}" text-anchor="end" class="ax">0 分</text>${at < n ? `<path d="M${x(at)} 8V${H - 8}" class="zero"/>` : ''}${l.map((s, i) => `<path d="M${s.v.map((v, k) => `${x(k).toFixed(1)} ${y(v).toFixed(1)}`).join('L')}" fill="none" stroke="var(--g${i + 1})" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x(at)}" cy="${y(s.v[at])}" r="4.500" fill="var(--g${i + 1})" stroke="var(--card)" stroke-width="2"/>`).join('')}${end.map(e => { const nm = [...pn(l[e.i].p).n]; return `<circle cx="${W - R + 14}" cy="${e.y}" r="4" fill="var(--g${e.i + 1})"/><text x="${W - R + 22}" y="${e.y + 5}">${esc(nm.length > 4 ? nm.slice(0, 4).join('') + '…' : nm.join(''))}</text>`; }).join('')}${Array.from({ length: n }, (_, k) => `<rect x="${(x(k + 1) - (W - R - 12) / n / 2).toFixed(1)}" y="0" width="${((W - R - 12) / n).toFixed(1)}" height="${H}" fill="transparent" data-a="gAt" data-n="${k + 1}"/>`).join('')}</svg><p class="cap">${cap}</p></div></section>`;
}
// 舊版牌局裡，新版還沒有的部分
function oldGames() {
  let dev = null; try { dev = JSON.parse(ls('bt_game')); } catch { /* 沒有 */ }
  const known = sync.view().doc, out = [...C.importGames(U.oldGame?.id === T().id ? U.oldGame.data : null), ...C.importGames(dev, 'bt-')].map(g => ({ ...g, isNew: !known[g.id], rounds: g.rounds.filter(r => !known[r.id]) })).filter(g => (g.isNew && g.players.length) || g.rounds.length);
  return out;
}

/* ── 我的帳：現在要收還是要付 ── */
function myBal(t) {
  const n = C.nets(t), v = n[me()] || 0, p = C.plan(n).filter(x => x[v > 0 ? 'to' : 'from'] === me()), who = p.length === 1 ? esc(M(p[0][v > 0 ? 'from' : 'to']).n) : '';
  return v > .5 ? { v, c: 'get', t: `${who || '大家'}要還你` } : v < -.5 ? { v: -v, c: 'owe', t: who ? `你還要給 ${who}` : '你還要付' } : { v: 0, c: '', t: '你已經結清' };
}
// 有人提了想去的地方，我還沒投：首頁卡片、「更多」的數字、想去清單那一列都看得到
const waitVote = () => X.toVote(T(), T().me, today()), voteBar = () => { const l = waitVote(), w = l[0], who = w && T().members.find(m => m.id === w.by)?.n; return !w ? '' : `<a class="card votebar" href="#wish">${qi('wish')}<span class="g"><b>${l.length > 1 ? `${l.length} 個地方等你投票` : `${who ? esc(who) + '想去' : '有人想去'}「${esc(w.t)}」`}</b><small>${l.length > 1 ? l.map(x => esc(x.t)).join('、') : '點一下投票：想去、都可以、不想去'}</small></span><span aria-hidden="true">›</span></a>`; };
const mine = t => { const b = myBal(t); return b.v && t.members.length > 1 ? `<button class="card bal strip ${b.c}" data-a="goSplit">${av(me())}<span class="g">${b.t}</span><b class="num">${nt(b.v)}</b><span aria-hidden="true">›</span></button>` : ''; };
// openExternalBrowser 是 LINE 官方參數：從 LINE 點開時用手機的瀏覽器，免註冊的身分才不會留在 LINE 裡面
const link = () => location.origin + location.pathname + '?openExternalBrowser=1&join=' + encodeURIComponent(T().code);

/* ── 各頁 ── */
const V = {
  today() {
    const t = T(), d = today(), day = t.days.find(x => x.date === d), left = diffDay(d, t.start), todo = t.todo.flatMap(g => g.items).filter(i => !i.done).sort((a, b) => (a.due || '9').localeCompare(b.due || '9')), all = exps(), bud = t.budget * t.rate, used = sum(all, e => e.twd), pct = bud ? Math.round(used / bud * 100) : 0;
    const cv = t.covers?.[0], art = `<div class="hero">${ownCover(cv) ? `<img src="${esc(img(cv))}" alt="封面照片">` : `<button class="live" data-a="honk" aria-label="風景，點一下打招呼">${liveScene()}</button>`}${guest() || ro() ? '' : '<button class="btn sm cover" data-a="cover">換封面</button>'}<div class="oncover">${bubble(t)}${herePos(t, d)}</div>`;
    const [a1, a2] = two(all), [b1, b2] = money2(bud - used, t.budget - sum(all, e => C.loc(e, t)));
    const mem = `<section class="faces">${t.members.map(m => `<button data-a="memShow" data-id="${esc(m.id)}">${face(m)}<span>${esc(m.n)}</span></button>`).join('')}${ro() || !t.code ? '' : '<button data-a="invite"><span class="av plus">＋</span><span>邀請旅伴</span></button>'}</section>`;
    const dy = X.daily(t, d), dyT = dy == null ? '' : `<span class="soft num" style="display:block">${left > 0 ? '平均每天 ' + nt(dy) : dy >= 0 ? '今天還能花 ' + nt(dy) : '今天超過 ' + nt(-dy)}</span>`, boxes = x => `<section class="two">${x || `<div class="card">已花費<b class="num" data-n="all">${a1}</b><span class="soft num">${a2 ? a2 + '・' : ''}${all.length} 筆</span></div>`}${bud ? `<div class="card">${bud < used ? '超出預算' : '預算剩下'}<b class="num ${bud < used ? 'neg' : ''}" data-n="bud${bud < used}">${b1.replace('−', '')}</b><span class="soft">已用 ${pct}%${b2 ? '・' + b2.replace('−', '') : ''}</span>${dyT}</div>` : '<div class="card">預算<b>還沒設定</b><span class="soft">在「旅程與成員」填</span></div>'}</section>`;
    const spent = all.filter(e => e.date === d).sort(C.byOrder);
    const before = `<section><h2>出發前還要做 <a class="btn sm" href="#todo">${todo.length ? '全部 ' + todo.length + ' 項' : '待辦清單'}</a></h2>${todo.length ? `<div class="card pad">${todo.slice(0, 4).map(i => ck(i)).join('')}</div>` : '<div class="empty">目前沒有待辦</div>'}</section>`;
    const ar = arrNow();
    if (!day) return `${warnBars(d)}<section class="card">${art}<div class="pad">${left > 0 ? `<p>距離出發</p><p class="big num">${left} 天</p>` : '<p class="big">旅程已結束</p>'}<p>${range(t.start, t.end)}，共 ${C.nDays(t)} 天・${t.members.length} 人</p>${left > 0 ? sunCard(d) : ''}</div></div></section>${voteBar()}${pokerBar()}${entryBar()}${taxBars()}${quick()}${luckCard()}${pushCard()}${playBar()}${agoCard()}${hereCard(left > 0)}${left === 1 ? eveCard(t, d, null) : ''}${mine(t)}${mem}
      ${left > 0 ? before : ''}
      ${t.flights[0] && left > 0 ? `<section><h2>第一段航班</h2>${flight(t.flights[0])}</section>` : ''}${boxes()}${spent.length ? `<section><h2>今天的花費 <a class="btn sm" href="#money">全部紀錄</a></h2><div class="card" style="padding:0 16px">${spent.map(e => expRow(e)).join('')}</div></section>` : ''}`;
    const up = C.nextUp(t, d, nowMin()), nx = up?.item, ck2 = C.clock(day.items), td = all.filter(e => e.date === d).sort(C.byOrder), h = stayOf(t, d), s = nx?.spot && t.spots[nx.spot], [c1, c2] = two(td);
    const tmr = up?.date === C.addDay(d, 1), nxt = nx ? `<p>${up.date > d ? '明天第一站' : '下一站'}・${esc(nx.t)}</p><h3>${esc(nx.txt)}</h3><p class="soft">${esc(nx.sub)}</p><div class="row" style="margin-top:10px">${s ? `<a class="btn y" target="_blank" rel="noopener" href="${esc(mapOf(s))}">導航</a>${s.mc ? `<button class="btn" data-a="copy" data-v="${esc(s.mc)}">複製 MapCode</button>` : ''}` : ''}${ro() ? '' : `<button class="btn" data-a="addFrom" data-id="${esc(nx.id)}">在這裡記帳</button>`}</div>` : '';
    return `${warnBars(d)}${arrCard(ar)}<section class="card">${art}<div class="pad"><p>${day.pre ? `行前，${left === 1 ? '明天' : left + ' 天後'}出發` : `${C.dayNo(t, day)}，共 ${C.nDays(t)} 天`}・${t.members.length} 人・${md(d)}（${wd(d)}）${now()}</p><h1>${esc(day.title || t.name)}</h1>${wxLine(d, hereWx()?.area)}${sunCard(d)}</div></div></section>${voteBar()}${pokerBar()}${entryBar()}${taxBars()}${quick()}${driveBar(day)}${luckCard()}${pushCard()}${playBar()}${hereCard(true)}${mine(t)}${day.pre && todo.length ? before : ''}
      ${tmr ? eveCard(t, d, up, `<div class="next pad">${nxt}</div>`) : (nx && nx.spot !== (ar?.k || 0) ? `<section class="card next pad">${nxt}</section>` : '') + eveCard(t, d, up)}
      ${boxes(`<div class="card">今天花費<b class="num" data-n="day">${c1}</b><span class="soft num">${c2 ? c2 + '・' : ''}${td.length} 筆</span></div>`)}
      ${todayStamps(t, d)}${wildToday(t, d)}
      <section><h2>今天的行程 <a class="btn sm" href="#plan">看完整行程</a></h2>${day.items.length ? `<div class="card pad"><ul class="mini">${day.items.map((x, k) => `<li class="${ck2[k] != null && ck2[k] <= nowMin() ? 'past' : ''}"><span class="num">${esc(x.t || '未定')}</span><span>${esc(x.txt)}</span></li>`).join('')}</ul></div>` : '<div class="empty">今天沒有安排</div>'}</section>
      ${h ? `<section><h2>今晚住這裡</h2><div class="card" style="background:var(--green-l)"><p class="pad" style="font-size:19px">${esc(t.spots[h.spot]?.name || '住宿')}</p>${spotBox(h.spot)}</div></section>` : ''}
      <section><h2>今天的花費 <a class="btn sm" href="#money">全部紀錄</a></h2>${td.length ? `<div class="card" style="padding:0 16px">${td.map(e => expRow(e)).join('')}</div>` : '<div class="empty">今天還沒有花費</div>'}</section>${mem}`;
  },
  plan() {
    const t = T(), top = seg('plan', U.plan, [['days', '每日行程'], ['book', '航班與住宿']]);
    if (U.plan === 'book') return top + `<button class="btn wide" data-a="ics" style="margin-bottom:18px">把行程加進手機行事曆</button><section><h2>航班 ${add('flight', '＋ 新增')}</h2>${t.flights.map(flight).join('') || '<div class="empty">還沒有航班</div>'}</section><section><h2>住宿 ${add('hotel', '＋ 新增')}</h2>${t.hotels.map(h => `<div class="card" style="margin-bottom:14px"><div class="pad" style="background:var(--green-l);border-bottom:var(--thin);display:flex;gap:8px"><div style="flex:1"><span class="tag">${h.from ? md(h.from) + ' 起' : '日期待定'}・${esc(h.n || 1)} 晚</span><p style="font-size:19px">${esc(t.spots[h.spot]?.name || '住宿')}</p><p class="soft">${esc(h.note)}</p></div>${edit('hotel', h.id, '修改住宿')}</div>${spotBox(h.spot)}</div>`).join('') || '<div class="empty">還沒有住宿</div>'}</section>`;
    if (!t.days.some(d => d.date === U.day)) U.day = t.days.some(d => d.date === today()) ? today() : C.firstDay(t).date;
    const d = t.days.find(x => x.date === U.day), areas = [...new Set(t.days.map(x => x.area).filter(Boolean))], col = x => x.area ? AC[areas.indexOf(x.area) % 4] : 'paper', h = stayOf(t, d.date);
    return top + `<div class="days">${t.days.map(x => `<button data-a="ui" data-k="day" data-v="${x.date}" aria-pressed="${x === d}" style="background:var(--${col(x)})"><b class="num">${md(x.date)}</b>${wd(x.date)}${x.pre ? '・行前' : x.area ? '・' + esc(x.area) : ''}</button>`).join('')}</div>
      <section><button class="live dayart" data-a="honk" aria-label="這天的風景，點一下打招呼">${liveScene(d.date)}</button><div style="display:flex;align-items:start;gap:8px"><h1 style="flex:1">${esc(d.title || '這天還沒有標題')}</h1>${edit('dayEdit', '', '修改這一天')}</div>${d.pre ? `<p class="soft">行前，不算在 ${C.nDays(t)} 天裡</p>` : ''}${d.move ? `<p class="soft">${esc(d.move)}</p>` : ''}${wxLine(d.date)}${sunLine(d.date)}${d.items.length ? `<div class="row" style="margin-top:10px">${X.route(t, d.date) ? `<a class="btn sm y" target="_blank" rel="noopener" href="${esc(X.route(t, d.date))}">整天的路線</a>` : ''}${d.items.some(i => i.spot) ? `<button class="btn sm" data-a="mapDay" data-v="${t.days.indexOf(d)}">看地圖</button>` : ''}<button class="btn sm" data-a="shareDay">傳給旅伴</button></div>` : ''}
      ${d.items.length ? `<ol class="tl">${d.items.map(i => `<li class="${i.must ? 'must' : ''}"><div class="top"><span class="time num">${esc(i.t || '未定')}</span><div><h3>${esc(i.txt)}</h3>${i.sub ? `<p>${esc(i.sub)}</p>` : ''}<div class="row" style="gap:5px;margin-top:4px">${i.must ? '<span class="tag" style="background:var(--coral)">必去</span>' : ''}${(i.tr || []).map(x => `<span class="tag" style="background:var(--${TRANSPORT[x] || 'paper'})">${esc(x)}</span>`).join('')}${t.stamp.some(x => x.id === 'stamp:' + (i.spot || i.id)) ? '<span class="tag" style="background:var(--green-l)">已蓋章</span>' : ''}</div></div>${edit('item', i.id, '修改 ' + i.txt)}</div>${i.spot && t.spots[i.spot] ? `<details data-open="i${esc(i.id)}" ${U.open['i' + i.id] ? 'open' : ''}><summary>導航與電話</summary>${spotBox(i.spot)}</details>` : ''}</li>`).join('')}</ol>` : '<div class="empty" style="margin:16px 0"><p>這天還沒有行程</p></div>'}
      ${ro() ? '' : '<button class="btn wide" data-a="item">＋ 新增行程</button>'}</section>
      ${fuelBox(d)}
      ${riskBox(d)}
      ${d.tips?.length ? fold('tips', '提醒', 'yellow-l', `<ul>${d.tips.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`, 1) : ''}
      ${h ? fold('stay', '住宿：' + esc(t.spots[h.spot]?.name || ''), 'green-l', `<div style="padding:8px 2px">${spotBox(h.spot)}</div>`) : ''}`;
  },
  money() {
    const t = T(), top = seg('money', U.money, [['list', '紀錄'], ['split', '分攤'], ['stat', '統計']]); let all = exps();
    if (U.money === 'split') {
      const n = C.nets(t), b = myBal(t), fd = X.fund(t), ids = Object.keys(n).filter(k => k !== X.FUND), top1 = Math.max(...ids.map(k => Math.abs(n[k])), 1), paid = k => all.filter(e => e.by === k), my = x => x.from === me() || x.to === me(), p = C.plan(n).map((x, i) => ({ ...x, i })).sort((x, y) => my(y) - my(x));
      const row = x => `<div class="pay${my(x) ? ' my' : ''}" role="group" aria-label="${esc(M(x.from).n)} 給 ${esc(M(x.to).n)} ${nt(x.amt)}"><span class="p">${face(M(x.from), 'av md')}${esc(M(x.from).n)}</span><span class="to"><b class="num">${nt(x.amt)}</b><i></i>${t.cur === 'TWD' ? '' : `<small class="num">約 ${fmt(x.amt / t.rate, t.cur)}</small>`}</span><span class="p">${face(M(x.to), 'av md')}${esc(M(x.to).n)}</span>${ro() ? '' : `<button class="btn sm" data-a="settle" data-i="${x.i}">已還款</button>`}</div>`;
      const one = (e, k) => `<div class="li" data-a="exp" data-id="${esc(e.id)}" role="button" tabindex="0"><div class="g">${esc(e.name)}<small>${md(e.date)}・${esc(e.cat)}${e.store && e.store !== e.name ? '・' + esc(e.store) : ''}・${e.by === k ? '自己付的' : esc(M(e.by).n) + '付的'}</small>${stack(Object.entries(C.shares(e)).filter(x => Math.abs(x[1]) > .5).map(x => x[0]))}</div><span class="num">${nt(C.shares(e)[k])}</span></div>`;
      return top + `<section class="card bal ${b.c}">${face(M(me()), 'av lg')}<div class="g"><p>${b.t}</p>${b.v ? `<b class="num">${nt(b.v)}</b>` : ''}<small class="num">你先付了 ${both(sum(paid(me()), e => e.twd), sum(paid(me()), e => C.loc(e, t)))}・你的份 ${nt(sum(all, e => C.shares(e)[me()] || 0))}</small></div></section>
      <section><h2>怎麼還最簡單 <button class="btn sm" data-a="shareSettle">傳給旅伴</button></h2><div class="card pad">${p.map(row).join('') || '<p style="font-size:19px">大家都結清了</p>'}</div></section>
      <section><h2>每個人</h2>${ids.map(k => { const a = all.filter(e => Math.abs(C.shares(e)[k] || 0) > .5).sort((x, y) => y.date.localeCompare(x.date) || C.byOrder(x, y)), v = n[k], c = v > .5 ? 'pos' : v < -.5 ? 'neg' : ''; return `<details class="fold per" data-open="m${esc(k)}" ${U.open['m' + k] ? 'open' : ''}><summary>${face(M(k), 'av md')}<span class="g">${esc(M(k).n)}${k === me() ? '（我）' : ''}<span class="tilt ${c}"><i style="width:${(Math.abs(v) / top1 * 50).toFixed(1)}%"></i></span></span><span class="num ${c}">${c === 'pos' ? '可收回' : c ? '要付出' : '已結清'}${c ? `<br>${nt(Math.abs(v))}` : ''}</span></summary><div><div class="duo"><span>先付了<b class="num">${both(sum(paid(k), e => e.twd), sum(paid(k), e => C.loc(e, t)))}</b></span><span>他的份<b class="num">${nt(sum(all, e => C.shares(e)[k] || 0))}</b></span></div>${a.length ? `<p class="soft">分攤了 ${a.length} 筆，點一下可以看內容</p>${a.map(e => one(e, k)).join('')}` : '<p class="soft">沒有分攤的花費</p>'}</div></details>`; }).join('')}</section>
      ${all.length ? `<section id="each"><h2>每一筆怎麼分 <button class="btn sm" data-a="ui" data-k="money" data-v="list">看全部 ${all.length} 筆</button></h2><div class="card" style="padding:0 16px">${[...all].sort((x, y) => y.date.localeCompare(x.date) || C.byOrder(x, y)).slice(0, 6).map(e => expRow(e, false, true)).join('')}</div></section>` : ''}
      <section><h2>公費 ${add('fund', '＋ 收公費')}</h2>${fd.on ? `<div class="card pad"><p style="font-size:22px" class="num ${fd.left < 0 ? 'neg' : ''}">${fd.left < 0 ? '不夠，還差' : '還剩'} ${nt(Math.abs(fd.left))}</p><p class="soft num">收了 ${nt(fd.in)}・花了 ${nt(fd.out)}</p></div>` : '<div class="empty">大家先各繳一筆錢，記帳時付款人選「公費」就會自動扣</div>'}</section>
      <section><h2>還款紀錄 ${add('settleNew', '＋ 記還款')}</h2>${t.settles.length ? `<div class="card pad">${t.settles.map(s => `<div class="li">${stack([s.from, s.to])}<div class="g">${esc(M(s.from).n)} 給 ${esc(M(s.to).n)}<small>${md(s.date)}・${nt(s.amt)}</small></div>${ro() ? '' : `<button class="btn sm" data-a="unsettle" data-id="${esc(s.id)}">刪除</button>`}</div>`).join('')}</div>` : '<div class="empty">還沒有還款紀錄</div>'}</section>`;
    }
    if (U.money === 'stat' && U.who === 'me') all = X.mine(all, me());
    const [a1, a2] = two(all);
    if (U.money === 'stat') {
      const by = f => Object.entries(all.reduce((o, e) => { const x = o[e[f]] ||= [0, 0]; x[0] += e.twd; x[1] += C.loc(e, t); return o; }, {})).map(([k, x]) => [k, ...x]), tot = sum(all, e => e.twd) || 1, desc = a => a.sort((x, y) => y[1] - x[1]), pc = v => Math.round(v / tot * 100) + '%';
      return top + seg('who', U.who, [['', '全部人'], ['me', '只算我的份']]) + `<section><h1 class="num">${a1}</h1><p class="soft num">${a2 ? a2 + '・' : ''}共 ${all.length} 筆${t.budget ? `，用了預算的 ${Math.round(sum(all, e => e.twd) / (t.budget * t.rate) * 100)}%` : ''}</p></section>
      <section><h2>花在哪裡</h2><div class="card pad">${bars(desc(by('cat')).map(([k, v, l]) => [k, v, pc(v), CC[Math.max(0, CATS.indexOf(k))], l]))}</div></section>
      <section><h2>每天花多少</h2><div class="card pad">${bars(by('date').sort((x, y) => x[0].localeCompare(y[0])).map(([k, v, l]) => [md(k) + '（' + wd(k) + '）', v, '', '', l]), 'coral')}</div></section>
      <section><h2>誰先付的</h2><div class="card pad">${bars(desc(by('by')).map(([k, v, l]) => { const a = all.filter(e => e.by === k), p = PAYS.map(x => [x, sum(a.filter(e => e.pay === x), e => e.twd)]).filter(x => x[1]).map(x => x[0] + ' ' + nt(x[1])); return [M(k).n, v, `${a.length} 筆・${pc(v)}・${p.join('、')}`, '', l, face(M(k), 'av sm')]; }), 'sky')}</div></section>
      <section><h2>花最多的 10 筆</h2><div class="card" style="padding:0 16px">${[...all].sort((x, y) => y.twd - x.twd).slice(0, 10).map((e, i) => `<div class="li" data-a="exp" data-id="${esc(e.id)}" role="button" tabindex="0"><span class="num">${i + 1}</span><div class="g">${esc(e.name)}<small>${md(e.date)}・${esc(e.cat)}・${esc(M(e.by).n)}付${e.store && e.store !== e.name ? '・' + esc(e.store) : ''}</small></div><span class="num" style="text-align:right">${both(e.twd, C.loc(e, t))}</span></div>`).join('') || '<p class="pad">還沒有花費</p>'}</div></section><button class="btn wide" data-a="csv">匯出帳目（Excel 可開）</button>`;
    }
    return top + `<section><h1 class="num" id="tot" data-n="all">${a1}</h1><p class="soft num" id="totSub">${a2 ? a2 + '・' : ''}共 ${all.length} 筆</p></section><input type="search" id="q" placeholder="搜尋項目、店名、備註、日期或金額" aria-label="搜尋花費" value="${esc(U.q)}"><div style="height:12px"></div>${seg('by', U.by, [['date', '依日期'], ['cat', '依分類'], ['by', '依付款人']])}<div id="list">${expList()}</div>`;
  },
  more() {
    const t = T(), a = t.todo.flatMap(g => g.items), p = packGroups().flatMap(x => x[1]), st = packDoc(t).st;
    const L = { 準備: [['todo', '待辦清單', '全員同步・' + (a.length ? `完成 ${a.filter(i => i.done).length} / ${a.length}` : '還沒有項目')], ['pack', '行李清單', `只有自己看得到・準備好 ${p.filter(i => st[i.name] === 'check').length} / ${p.filter(i => st[i.name] !== 'skip').length}`], ['wish', '想去清單', t.wish.length ? (n => n ? `<b class="todo">${n} 個等你投票</b>・共 ${t.wish.length} 個地方` : `一起投票決定・${t.wish.length} 個地方`)(waitVote().length) : '想去的地方先丟進來，一起投票決定'], ['ticket', '票券夾', '機票、門票截圖，只存在這支手機'], ...(t.cur === 'JPY' ? [['entry', '入境卡怎麼寫', '範本已經帶入你們的航班和飯店，照著寫就好']] : []), ['save', '離線存起來', '把地圖和照片先存進手機，沒網路也看得到']],
      旅途中: [['drive', '副駕模式', '大字看下一站、還有多遠、幾點天黑、有沒有警報'], ['now', '當地現況', '即時畫面、逐時天氣、開車提醒'], ['map', '旅程地圖', '每一站標在地圖上，還能播放整趟路線'], ['find', '搜尋', '行程、地點、帳目、待辦一次找'], ['phrases', '會話卡', '點一下放大給對方看'], ['sos', '緊急聯絡', '報警、救護、道路救援'], ['local', '當地資料', '必吃、活動、伴手禮、規定'], ...(R.on(t) || t.tax.length ? [['tax', '退稅清單', (n => n ? `${n} 張收據還沒退完` : t.tax.length ? `${t.tax.length} 張收據都處理好了` : '買東西的稅怎麼拿回來')(t.tax.filter(x => !x.got && !x.off).length)]] : []), ...(t.cur === 'TWD' ? [] : [['conv', '匯率換算', `1 ${CUR[t.cur]?.[0] || t.cur} ＝ ${t.rate} 台幣`]])],
      一起玩: [['poker', '連線打牌', (n => n ? `<b class="todo">${esc(M(pkOpen()[0].by).n)}開了一桌，等你來</b>` : t.poker.length ? `排名、成就・打了 ${t.poker.length} 局` : '大老二、接龍，跟旅伴各拿手機一起打')(pkOpen().length)], ['cap', '給未來的信', (l => l.length ? `${l.length} 封・${today() >= t.end ? '可以拆了' : md(t.end) + ' 才能拆'}` : '現在寫，旅程最後一天一起拆')(t.cap)], ['bet', '打賭', t.bet.length ? `${t.bet.length} 題・公布了 ${t.bet.filter(b => b.ans).length} 題` : '看不看得到流冰？大家先押，之後對答案'], ['quest', '祕密任務', '每人每天抽一張，晚上九點公布'], ['snap', '同一刻', '每天一個神祕時間，大家同時拍一張']],
      紀錄: [['paper', '旅行報紙', '每天自動排成一張，還能存成一本'], ['award', '頒獎典禮', '最後一天，看誰拿到什麼獎'], ['backup', '備份整趟旅程', '行程、帳目、日記和照片存成一個檔案'], ['stamp', '集章冊', (p => p.all ? `每到一個景點蓋一個章・${p.got} / ${p.all}` : '每到一個景點蓋一個章')(ST.progress(t))], ['wild', '動物圖鑑', (c => c.all ? `路上遇到的動物・拍到 ${c.got} / ${c.all} 種` : '把路上遇到的動物拍下來')(WL.count(t))], ['film', '旅行影片', '自動剪成有配樂的影片，傳給大家'], ['memoir', '回憶錄', '日記、照片、海報、存成 PDF'], ['game', '牌局計分', `${t.games.length} 場・共 ${sum(t.games, g => g.rounds.length)} 局`]], 設定: [['info', '旅程與成員', '名稱、日期、匯率、旅伴、邀請碼'], ['push', '通知', '同一刻、投票、氣象警報，App 沒開也收得到'], ['look', '外觀', '淺色或深色'], ['trips', '我的旅程', '切換、建立、加入旅程，登出'], ...(guest() ? [] : [['pw', '修改密碼', '換成只有自己知道的密碼']])] };
    return `<h1 style="margin-bottom:14px">更多</h1>${Object.entries(L).map(([h, l]) => `<section><h2>${h}</h2><div class="card pad">${l.map(([k, a, b]) => `<a class="li" style="text-decoration:none;min-height:60px" href="#${k}" ${k === 'pw' ? 'data-a="pw"' : ''}>${qi(k)}<div class="g" style="font-size:18px">${a}<small>${b}</small></div><span aria-hidden="true">›</span></a>`).join('')}</div></section>`).join('')}${verCard()}`;
  },
  save() {
    const t = T(), pre = U.pre, nP = C.tripPhotos(t).length, nT = G2.tiles(G2.stops(t).map(s => s.p)).length;
    const head = back('離線存起來') + `<section class="card pad"><p style="margin:0 0 8px">出發前先把整趟的<b>地圖和照片</b>存進這支手機。到了當地沒網路、或網路很慢的時候，一樣看得到。</p><p class="soft" style="margin:0">這趟大約有 ${nP} 張照片、${nT} 塊地圖。會用到一些網路流量，建議在 Wi-Fi 下進行。</p></section>`;
    if (!nP && !nT) return head + '<div class="empty">目前沒有照片，行程也還沒標地點，還沒有東西需要先存。</div>';
    if (pre?.on) return head + `<section class="card pad"><p id="preMsg" style="margin:0 0 10px">存好 ${pre.done} / ${pre.total}</p><div class="prog"><i id="preBar" style="width:${Math.round(pre.done / pre.total * 100)}%"></i></div><button class="btn sm" data-a="saveStop" style="margin-top:12px">停止</button></section>`;
    if (pre?.saved != null) return head + `<section class="card pad" style="background:var(--green-l)"><h2 style="margin-top:0">存好了</h2><p style="margin:0 0 10px">照片 ${pre.photos} 張、地圖 ${pre.tiles} 塊已經存進手機，離線也看得到了${pre.miss ? `。有 ${pre.miss} 項這次沒抓到，連上網路後可以再存一次` : ''}。</p><button class="btn" data-a="saveGo">再存一次</button></section>`;
    return head + `<button class="btn main wide" data-a="saveGo">開始存起來</button>`;
  },
  todo: () => back('待辦清單') + (T().todo.map(g => { const n = g.items.filter(i => i.done).length; return `<section class="card pad"><h2>${esc(g.title)}<span class="row" style="flex-wrap:nowrap;align-items:center"><span class="tag num">${n} / ${g.items.length}</span>${edit('todog', g.id, '修改分類')}</span></h2><div class="prog"><i style="width:${g.items.length ? n / g.items.length * 100 : 0}%"></i></div>${g.items.map(i => ck(i, 1)).join('')}${add('todo', '＋ 新增項目', `data-g="${esc(g.id)}" style="margin-top:10px"`)}</section>`; }).join('') || '<div class="empty" style="margin-bottom:14px"><p>還沒有待辦</p></div>') + (ro() ? '' : '<button class="btn wide" data-a="todog">＋ 新增一個分類</button>'),
  pack() {
    const p = packDoc(T()), g = packGroups(), all = g.flatMap(x => x[1]), ok = all.filter(i => p.st[i.name] === 'check').length, no = all.filter(i => p.st[i.name] === 'skip').length, done = all.length && ok + no === all.length, E = U.packEdit;
    return back('行李清單') + `<section class="card pad"><span class="lab">目的地氣溫</span><div class="chips">${Object.entries(TEMPS).map(([k, v]) => `<button data-a="packSet" data-k="temp" data-v="${k}" aria-pressed="${p.temp === k}">${v[0]}</button>`).join('')}</div><label class="ck"><input type="checkbox" data-water ${p.water ? 'checked' : ''}><span>有玩水行程<small>泳裝、泳鏡、防水袋等</small></span></label></section>
      <section class="card pad" style="background:var(--${done ? 'green-l' : 'yellow-l'})"><h2 style="margin:0">${done ? '行李全部搞定' : `準備好 ${ok} / ${all.length - no}`}</h2><div class="prog"><i style="width:${all.length - no ? ok / (all.length - no) * 100 : 100}%"></i></div><p class="soft">${no} 項標成不需要</p><div class="row" style="margin-top:8px"><button class="btn sm" data-a="packEdit">${E ? '完成編輯' : '編輯清單'}</button><button class="btn sm" data-a="packReset">全部重來</button>${E ? '<button class="btn sm y" data-a="packAdd">＋ 新增項目</button>' : ''}${E && upack.hiddenItems?.length ? `<button class="btn sm" data-a="packRestore">放回 ${upack.hiddenItems.length} 項預設</button>` : ''}</div></section>
      ${g.map(([c, l]) => `<section class="card pad"><h2>${esc(c)}</h2>${l.map(i => { const s = p.st[i.name]; return `<div class="ckr${s === 'skip' ? ' skip' : ''}"><label class="ck"><input type="checkbox" data-pk="${esc(i.name)}" ${s === 'check' ? 'checked' : ''}><span>${esc(i.emoji ? i.emoji + ' ' : '')}${esc(i.name)}${i.note ? `<small>${esc(i.note)}</small>` : ''}</span></label>${E ? (i.trip ? '' : `<button class="btn sm" data-a="packDel" data-v="${esc(i.name)}">刪除</button>`) : `<button class="btn sm" data-a="packSkip" data-v="${esc(i.name)}" aria-pressed="${s === 'skip'}">${s === 'skip' ? '不需要' : '不帶'}</button>`}</div>`; }).join('')}</section>`).join('')}`;
  },
  phrases: () => back('會話卡') + (phrases().map((j, i) => `<div class="card jp"><button data-a="show" data-x="${esc(j.jp)}" data-y="${esc(j.zh)}">${j.when ? `<span class="tag" style="background:var(--sky-l)">${esc(j.when)}</span>` : ''}<b>${esc(j.jp)}</b><span class="soft">${esc(j.zh)}</span></button>${edit('jp', i, '修改')}</div>`).join('') || '<div class="empty" style="margin-bottom:14px">還沒有會話卡</div>') + (ro() ? '' : '<button class="btn wide" data-a="jp">＋ 新增一句</button>'),
  sos: () => back('緊急聯絡') + (contacts().length ? `<div class="card pad" style="margin-bottom:14px">${contacts().map((s, i) => `<div class="li"><div class="g">${esc(s.n)}<small>${esc(s.p)}</small></div>${s.num ? `<a class="btn num" ${s.red ? 'style="background:var(--coral-l)"' : ''} href="tel:${esc(s.num.replace(/[^\d#+*]/g, ''))}">${esc(s.num)}</a>` : ''}${edit('sos', i, '修改 ' + s.n)}</div>`).join('')}</div>` : '<div class="empty" style="margin-bottom:14px">還沒有聯絡資料，建議先查好當地的報警與救護電話</div>') + (ro() ? '' : '<button class="btn wide" data-a="sos">＋ 新增聯絡方式</button>'),
  local: () => back('當地資料') + (T().local.map((g, i) => fold('l' + g.id, esc(g.title), CC[4 + i % 4], `<div>${g.items.map(([a, b]) => `<div class="li"><div class="g">${esc(a)}${b ? `<small>${esc(b)}</small>` : ''}</div></div>`).join('')}${add('local', '修改這一區', `data-id="${esc(g.id)}" style="margin-top:8px"`)}</div>`, !i)).join('') || '<div class="empty" style="margin-bottom:14px"><p>這趟旅程還沒有當地資料</p></div>') + (ro() ? '' : '<button class="btn wide" data-a="local">＋ 新增一區</button>'),
  game() {
    const t = T(), many = t.games.length > 1, all = U.game === 'all' && many, g = all ? C.allGames(t.games) : G(), old = ro() ? [] : oldGames();
    const imp = old.length ? `<section class="card pad" style="background:var(--yellow-l)"><p>舊版有 ${old.length} 場牌局（${sum(old, x => x.rounds.length)} 局）還沒帶過來</p><button class="btn y" data-a="gImport" style="margin-top:8px">帶入舊版牌局</button></section>` : '';
    if (!g) return back('牌局計分') + imp + felt(`${CD.fan()}<p class="t">還沒有牌局</p><p>大老二、排七、撿紅點、抽鬼牌都能自動算分，還有走勢圖、封號和賭注</p>${ro() ? '' : '<button class="btn main" data-a="gNew">建立第一個場次</button>'}`);
    const top = back('牌局計分') + imp + `<div class="days">${t.games.map(x => `<button data-a="gPick" data-id="${esc(x.id)}" aria-pressed="${x === g}" style="background:var(--card)"><b>${esc(x.name)}</b>${md(x.date)}・${x.rounds.length} 局</button>`).join('')}${many ? `<button data-a="gPick" data-id="all" aria-pressed="${all}" style="background:var(--sky-l)"><b>全部場次</b>合計</button>` : ''}${ro() ? '' : '<button data-a="gNew" style="background:var(--yellow-l)"><b>＋</b>新場次</button>'}</div>`;
    const w = !all && !ro(), tools = w ? `<section class="row"><button class="btn sm" data-a="gRen">場次設定</button>${g.rounds.length ? '<button class="btn sm" data-a="gReset">分數歸零</button>' : ''}<button class="btn sm" data-a="gDel">刪除場次</button></section>` : '';
    if (!g.players.length) return top + felt(`${CD.fan()}<p class="t">還沒有玩家</p>${w ? '<button class="btn main" data-a="gPl">＋ 新增玩家</button>' : ''}`) + tools;
    const n = g.rounds.length, f = [3, 5, 10].filter(x => x < n); if (U.gf && !f.includes(+U.gf)) U.gf = '';
    const rs = U.gf ? g.rounds.slice(-U.gf) : g.rounds, st = C.gstat(g.players, rs), pick = (k, fn = Math.max) => { const a = st.filter(x => x.n), v = fn(...a.map(x => x[k])); return [v, a.filter(x => x[k] === v).map(x => pn(x.p))]; };
    const box = (l, [v, who], txt, c, i) => `<div style="background:var(--${c})">${CD.icon(i)}<span class="l">${l}</span><b class="num">${txt(v)}</b><span class="w">${who.map(x => `<span>${face(x, 'av sm')}${esc(x.n)}</span>`).join('')}</span></div>`, rank = x => st.filter(y => y.tot > x.tot).length + 1, wi = pick('win'), be = pick('best'), wo = pick('worst', Math.min), sk = pick('streak'), la = pick('last');
    // 頒獎台：第一名站中間，同分就一樣高
    const s3 = st.slice(0, 3), step = x => { const k = rank(x); return `<div class="step r${k}" data-rank="${k}">${k === 1 ? CD.crown : ''}${face(pn(x.p), 'av lg')}<b>${esc(pn(x.p).n)}</b><span class="num sc">${sg(x.tot)}</span><div class="base">${k}</div></div>`; };
    const md0 = DL.mode(g.mode), ti = all ? {} : DL.titles(g), left = g.goal ? Math.max(0, g.goal - n) : 0, say = all || g.end ? [] : DL.news(named(g)), rule = all ? '' : [md0.id && md0.n, g.goal ? (g.end ? `共 ${n} 局` : left ? `打 ${g.goal} 局，還剩 ${left} 局` : `${g.goal} 局打完了`) : '', g.end && '已結束'].filter(Boolean).join('・');
    const table = (rule || g.stake ? `<section class="card pad stake">${rule ? `<p class="soft">${rule}</p>` : ''}${g.stake ? `<p>最後一名要：<b>${esc(g.stake)}</b></p>` : ''}</section>` : '') + (n ? felt(`<div class="podium">${[s3[1], s3[0], s3[2]].filter(Boolean).map(step).join('')}</div>`, 'win') + (say.length ? `<section class="card pad news1" aria-live="polite">${say.map(x => `<p>${esc(x)}</p>`).join('')}</section>` : '') : felt(`${CD.fan()}<div class="seats">${g.players.map(p => `<span>${face(pn(p), 'av md')}${esc(pn(p).n)}</span>`).join('')}</div>${all ? '' : `<p class="t">${w ? '按「記一局」開始' : '還沒有紀錄'}</p>`}`));
    const go = !w ? '' : g.end ? '<div class="row" style="margin-bottom:18px"><button class="btn main" data-a="gShow">看結算</button><button class="btn" data-a="gAgain">再來一場</button><button class="btn" data-a="gOpen">繼續打這場</button></div>' : `<button class="btn main wide" data-a="round" style="margin-bottom:10px">記一局</button><div class="row" style="margin-bottom:18px"><button class="btn sm" data-a="gFirst">抽誰先出牌</button>${n ? '<button class="btn sm" data-a="gEnd">結束這一場</button>' : ''}</div>`;
    return top + table + go + (f.length ? seg('gf', U.gf, [['', '全部'], ...f.map(x => [String(x), '最近 ' + x + ' 局'])]) : '') + `
      <section><h2>${n ? '排名' : '玩家'} ${w ? add('gPl', '＋ 玩家') : ''}</h2><div class="card pad">${st.map(x => `<div class="li">${n ? CD.medal(rank(x)) : ''}${face(pn(x.p))}<div class="g">${esc(pn(x.p).n)}<small>${x.win} 勝 ${x.lose} 負・<span class="nw">均 ${sg(+(x.n ? x.tot / x.n : 0).toFixed(1))}</span></small>${ti[x.p.id] ? `<span class="tag" style="background:var(--yellow-l)">${esc(ti[x.p.id].t)}</span>` : ''}${x.now >= 2 && !g.end ? `<span class="tag hot">${CD.icon('hot')}目前 ${x.now} 連勝</span>` : ''}</div><span class="num ${gc(x.tot)}" style="font-size:26px">${sg(x.tot)}</span>${w ? `<button class="edit" data-a="gPlDel" data-id="${esc(x.p.id)}" aria-label="移除 ${esc(pn(x.p).n)}">✕</button>` : ''}</div>`).join('')}</div></section>
      ${n > 1 && !all ? gChart(g) : ''}
      ${n ? `<section><h2>紀錄之最</h2><div class="gs">${box('總分領先', pick('tot'), sg, 'yellow-l', 'top')}${wi[0] > 0 ? box('最多勝局', wi, v => v + ' 勝', 'yellow-l', 'win') : ''}${be[0] > 0 ? box('單局贏最多', be, sg, 'green-l', 'best') : ''}${wo[0] < 0 ? box('單局輸最多', wo, sg, 'coral-l', 'worst') : ''}${sk[0] >= 2 ? box('最長連勝', sk, v => v + ' 連勝', 'green-l', 'hot') : ''}${la[0] >= 2 ? box('連續墊底', la, v => v + ' 次', 'coral-l', 'last') : ''}</div></section>` : ''}
      ${all || !n ? '' : `<section><h2>每局紀錄</h2>${g.rounds.map((r, i) => { const e = g.players.filter(p => p.id in r.s).sort((x, y) => r.s[y.id] - r.s[x.id]), tag = w ? 'button' : 'div'; return `<${tag} class="card rnd" ${w ? `data-a="round" data-id="${esc(r.id)}" aria-label="修改第 ${i + 1} 局"` : ''}><span class="hd"><span>第 ${i + 1} 局${r.m && r.m !== (g.mode || '') ? `・${DL.mode(r.m).n}` : ''}</span><span class="soft">${md(r.date)}${w ? PEN : ''}</span></span><span class="gd">${e.map(p => `<span class="${r.s[p.id] > 0 ? 'top' : ''}"><span class="wear">${r.s[p.id] > 0 ? CD.crown : ''}${face(pn(p), 'av sm')}</span><span class="nm">${esc(pn(p).n)}${rndNote(r, p)}</span> <b class="num ${gc(r.s[p.id])}">${sg(r.s[p.id])}</b></span>`).join('')}</span></${tag}>`; }).reverse().join('')}</section>`}${tools}`;
  },
  info() {
    const t = T(), g = guest(), c = CUR[t.cur]?.[0] || t.cur; return back('旅程與成員') + `${t.archived ? '<section class="card pad" style="background:var(--sky-l)">這趟旅程已封存，只能查看。</section>' : ''}<section class="card pad"><div class="li"><div class="g">${esc(t.name)}<small>${range(t.start, t.end)}，共 ${C.nDays(t)} 天</small></div></div>${t.cur === 'TWD' ? '' : `<div class="li"><div class="g">1 ${c} ＝ ${t.rate} 台幣<small>新帳目用這個匯率，改了不影響舊帳</small></div></div>`}<div class="li"><div class="g">預算<small>${fmt(t.budget, t.cur)}${t.cur === 'TWD' ? '' : '，約 ' + nt(t.budget * t.rate)}</small></div></div>${g || t.archived ? '' : '<button class="btn wide" data-a="tripEdit" style="margin-top:10px">修改旅程</button>'}</section>
      ${t.cur === 'TWD' ? '' : `<section><h2>主要顯示的貨幣</h2>${seg('main', mainCur(), [['TWD', '台幣'], [t.cur, c]])}</section>`}
      <section><h2>旅伴 ${add('mem', '＋ 新增')}</h2><div class="card pad">${t.members.map(m => `<div class="li">${face(m)}<div class="g">${esc(m.n)}${m.id === t.me ? '（我）' : ''}</div>${ro() ? '' : `<button class="btn sm" data-a="mem" data-id="${esc(m.id)}" aria-label="${m.id === t.me ? '換頭像，' : ''}修改 ${esc(m.n)}">${m.id === t.me ? '換頭像' : '修改'}</button>`}</div>`).join('')}</div></section>
      <section class="card pad" style="background:var(--yellow-l)"><h2 style="margin-top:0">邀請旅伴</h2><p class="soft">旅伴點開連結，選自己是誰就加入了。不用註冊，也不用打邀請碼。</p><div style="display:grid;gap:10px;margin:12px 0">${navigator.share ? '<button class="btn main" data-a="share">傳給旅伴</button>' : ''}<button class="btn ${navigator.share ? '' : 'main'}" data-a="copy" data-v="${esc(link())}" data-m="邀請連結已複製，貼到 LINE 給旅伴">複製邀請連結</button></div><p class="soft">萬一連結打不開，也可以輸入邀請碼 <b>${esc(t.code)}</b></p></section>
      <section><h2>其他</h2><div class="row"><button class="btn sm" data-a="export">下載行程檔</button>${g ? '' : `<button class="btn sm" data-a="archive">${t.archived ? '解除封存' : '封存旅程'}</button>`}<button class="btn sm" data-a="leave">從我的清單移除</button></div></section>`;
  },
  trips() {
    const q = U.tq.trim().toLowerCase(), f = list.filter(x => !q || (x.trip.name || '').toLowerCase().includes(q)), a = f.filter(x => !x.trip.archived), z = f.filter(x => x.trip.archived);
    const st = t => { const d = today(), a = t.start_date, b = t.end_date; if (t.archived) return ['已封存', 'sky-l']; if (!a || !b) return null; const n = diffDay(d, a); return d > b ? ['已結束', 'sky-l'] : n <= 0 ? [`旅行中・第 ${1 - n} 天`, 'coral'] : [n === 1 ? '明天出發' : `還有 ${n} 天`, 'yellow']; };
    const row = ({ trip: t }) => `<button class="card tr${t.id === sync.id ? ' on' : ''}" data-a="pick" data-id="${esc(t.id)}">${(x => x ? `<span class="tag" style="background:var(--${x[1]})">${x[0]}</span>` : '')(st(t))}<span style="font-size:20px">${esc(t.name)}</span><br><span class="soft num">${t.start_date && t.end_date ? range(t.start_date, t.end_date) : ''}</span></button>`;
    return `<h1 style="margin-bottom:14px">我的旅程</h1>${list.length > 5 ? `<input type="search" id="tq" placeholder="搜尋旅程" aria-label="搜尋旅程" value="${esc(U.tq)}"><div style="height:14px"></div>` : ''}<div id="tl">${a.map(row).join('') || (listState === 'load' ? '<p class="soft">載入中</p>' : listState === 'net' && !list.length ? '<div class="empty"><p>現在連不上網路</p><button class="btn" data-a="reload">再試一次</button></div>' : `<div class="empty" style="margin-bottom:14px">${q ? '找不到符合的旅程' : '還沒有旅程'}</div>`)}${z.length ? fold('arch', `已封存（${z.length}）`, 'sky-l', `<div>${z.map(row).join('')}</div>`, !!q) : ''}</div>
      <section style="display:grid;gap:10px;margin-top:18px">${guest() ? '' : '<button class="btn main" data-a="newTrip">＋ 建立新旅程</button>'}${U.inv ? '<button class="btn main" data-a="reJoin">加入旅伴的旅程</button>' : ''}<button class="btn ${guest() && !U.inv ? 'main' : ''}" data-a="join">用邀請碼加入</button></section>
      <section class="card pad">${guest() ? '<p>免註冊模式</p><p class="soft">這個身分只存在這支手機，清除瀏覽器資料就找不回來。設定信箱和密碼可以保留，旅程不會不見。</p><div class="row" style="margin-top:10px"><button class="btn y" data-a="upgrade">改成正式帳號</button><button class="btn" data-a="logout">登出</button></div>' : `<p class="soft">目前登入</p><p style="overflow-wrap:anywhere">${esc(user.email)}</p><div class="row" style="margin-top:10px"><button class="btn" data-a="pw">修改密碼</button><button class="btn" data-a="logout">登出</button></div>`}</section>`;
  }
};
// 沒有自己收起或打開過的話：打開今天，今天還沒花錢就打開最近有花費的那天
const dayOpen = k => U.days[k] ?? k === (exps().some(e => e.date === today()) ? today() : exps().reduce((m, e) => e.date > m ? e.date : m, ''));
// 紀錄清單：同一天內依排序值，日期新到舊
function expList() {
  const q = U.q.trim().toLowerCase().replace(/(\d),(?=\d{3})/g, '$1'), a = exps().filter(e => !q || [e.name, e.store, e.note.replace(/(\d),(?=\d{3})/g, '$1'), e.cat, e.pay, e.date, md(e.date), e.amt, M(e.by).n].join(' ').toLowerCase().includes(q)).sort((x, y) => y.date.localeCompare(x.date) || C.byOrder(x, y));
  if (!a.length) return `<div class="empty"><p>${q ? '找不到符合的花費' : '還沒有花費'}</p>${q || ro() ? '' : '<button class="btn y" data-a="add">記第一筆</button>'}</div>`;
  const g = new Map(); a.forEach(e => g.set(e[U.by], [...(g.get(e[U.by]) || []), e])); let ent = [...g]; if (U.by !== 'date') ent.sort((x, y) => sum(y[1], e => e.twd) - sum(x[1], e => e.twd));
  return (q ? `<p class="soft" style="margin-bottom:10px">共 ${exps().length} 筆中符合 ${a.length} 筆，合計 ${two(a)[0]}</p>` : '') + ent.map(([k, v]) => {
    const s = U.sort === k, date = U.by === 'date', open = !date || q || s || dayOpen(k), [m1, m2] = two(v);
    return `<section class="card grp"><h3 ${date ? `data-a="dayFold" data-v="${esc(k)}" role="button" tabindex="0" aria-expanded="${!!open}"` : ''}><span>${date ? `${open ? '▾' : '▸'} ${md(k)}（${wd(k)}）${k === today() ? '今天' : ''}` : esc(U.by === 'by' ? M(k).n : k)}<small>${v.length} 筆</small></span><span style="text-align:right" class="num">${m1}<small>${m2}</small></span></h3>${open ? `<div class="gb">${v.map(e => expRow(e, s)).join('')}${v.length > 1 && U.by !== 'by' && !ro() ? `<p style="padding:8px 0"><button class="btn sm${s ? ' y' : ''}" data-a="sort" data-v="${esc(k)}">${s ? '完成排序' : '調整順序'}</button>${s ? ' <span class="soft">按住整列上下拖' + (date ? '' : '，只能在同一天內移動') + '</span>' : ''}</p>` : ''}</div>` : ''}</section>`;
  }).join('');
}

/* ── 邀請連結 ── */
// 新連結把邀請碼放在 ?join=，轉開瀏覽器時才不會掉；以前傳出去的 #join= 照樣能用
const grab = () => { const c = /^[\w-]{3,20}$/.exec(new URLSearchParams(location.search).get('join') || /^#join=(.*)$/.exec(location.hash)?.[1] || '')?.[0]; if (c) { ls('invite', c.toUpperCase()); history.replaceState(null, '', location.pathname); } return !!c; };
// 沒登入的人點連結：直接用免註冊的身分進去選名字，不停在登入畫面
async function direct() {
  U.going = true; render(1); const { error } = await sb.auth.signInAnonymously().catch(error => ({ error })); if (error) { U.going = false; render(1); authMsg(authZh(error.message)); }
}
// 邀請要等加入或婉拒了才清掉；處理完之前整頁都是邀請，不讓人停在上一趟旅程。U.going：true 查詢中、{ trip } 等他決定、{ net } 連不上
async function invited() {
  const code = ls('invite'); if (!code || !user) return; U.inv = code; U.going = true; render(1);
  try {
    const [t, l] = await Promise.all([api.preview(code), api.list()]); if (!U.going || !user) return;   // 等不及先回去了
    if (!t) { ls('invite', null); U.inv = null; await backHome(); return toast('這個邀請碼已經失效，請旅伴重新傳一次'); }
    if (l.some(x => x.trip.id === t.id)) { ls('invite', null); U.inv = null; if (sync.id !== t.id) await openTrip(t.id); U.going = false; location.hash = 'today'; render(1); return toast('你已經在這趟旅程裡'); }
    U.going = { trip: t }; render(1); sheet('join', { code, fresh: guest() && !l.length, ...picked(t) });
  } catch { if (U.going) { U.going = { net: true }; render(1); } }
}
const openLast = async () => { const cur = goTrip || await store.get('cur') || ls('jpTripId'); goTrip = ''; if (cur) await openTrip(cur).catch(() => {}); };
async function backHome() { if (!sync.id) await openLast(); U.going = false; render(1); }
const picked = t => ({ trip: t, pick: t.members.length ? '' : 'new', name: '', emoji: EMOJIS[0] });

/* ── 登入畫面 ── */
function authView() {
  const m = U.auth, f = (l, k, t, x) => `<label class="f"><span>${l}</span><input id="a-${k}" type="${t}" ${x}></label>`;
  const inv = ls('invite'), hero = `<div class="hero card" style="margin-bottom:20px"><button type="button" class="live" data-a="honk" aria-label="風景，點一下打招呼">${SC.draw({ ...SC.sceneOf({ when: new Date(), tz: -new Date().getTimezoneOffset() }), ride: 'plane' })}</button><div class="pad"><h1>旅遊記帳</h1><p>行程、記帳、分攤都在這裡</p></div></div>`; if (U.going) {
    const { trip: g, net } = U.going, btn = (a, t, c = '') => `<button type="button" class="btn wide ${c}" style="margin-top:12px" data-a="${a}">${t}</button>`;
    return hero + `<section class="card pad" style="background:var(--coral-l)" role="status">${g ? `<p>旅伴邀請你加入</p><h2 style="margin:4px 0">${esc(g.name)}</h2><p class="soft num">${g.start_date && g.end_date ? range(g.start_date, g.end_date) : ''}</p>${btn('reJoin', '加入旅伴的旅程', 'main')}${btn('invBack', '先不加入')}` : net ? `<h2>現在連不上網路</h2><p>還沒辦法打開旅伴的旅程，邀請會先留著。</p>${btn('reJoin', '再試一次', 'main')}${btn('invBack', '先回我的旅程')}` : `<h2>正在打開旅伴的旅程…</h2>${user ? btn('invBack', '先回我的旅程') : ''}`}</section>`;
  }
  return hero + `${inv ? `<section class="card pad" style="background:var(--coral-l)"><h2>旅伴邀請你一起旅行</h2><button type="button" class="btn main wide" style="margin:12px 0 8px" data-a="guest">免註冊，直接加入</button><p class="soft">已經有帳號的話，在下面登入就會自動加入</p></section>` : ''}<form id="authForm" novalidate><h2>${{ in: '登入', up: '註冊新帳號', forgot: '忘記密碼' }[m]}</h2>${f('信箱', 'email', 'email', 'autocomplete="email" inputmode="email"')}${m === 'forgot' ? '' : f(m === 'up' ? '密碼（至少 6 個字）' : '密碼', 'pw', 'password', `autocomplete="${m === 'up' ? 'new' : 'current'}-password"`)}<div id="authMsg"></div><button class="btn main wide">${{ in: '登入', up: '註冊', forgot: '寄送重設密碼信' }[m]}</button></form>
    <div class="row" style="justify-content:center;margin:14px 0 24px">${[['in', '登入'], ['up', '註冊'], ['forgot', '忘記密碼']].filter(x => x[0] !== m).map(([k, v]) => `<button class="btn sm" data-a="authMode" data-v="${k}">${v}</button>`).join('')}</div>${m === 'in' && !inv ? '<div class="empty"><p>只是要加入朋友的旅程？</p><button class="btn y" data-a="guest">免註冊，用邀請碼加入</button></div>' : ''}`;
}
const authMsg = (t, ok) => { $('#authMsg').innerHTML = `<p class="err" role="alert" ${ok ? 'style="background:var(--green-l)"' : ''}>${esc(t)}</p>`; };
const authZh = m => /invalid login/i.test(m) ? '信箱或密碼不對' : /already registered/i.test(m) ? '這個信箱已經註冊過了' : /not confirmed/i.test(m) ? '信箱還沒確認，請先點確認信裡的連結' : /fetch|network/i.test(m) ? '連不上網路，請再試一次' : /rate limit/i.test(m) ? '試太多次了，請稍後再試' : /different from/i.test(m) ? '新密碼不能和目前的一樣' : /at least|weak/i.test(m) ? '密碼太短或太簡單' : m;

/* ── 主畫面 ── */
const view = () => { const h = location.hash.slice(1); return !has() ? 'trips' : V[h] ? h : 'today'; };
let lastHtml = '', dragging = false;
let ahead = 0; const keepMoving = () => { const s = $('#app .scene'); if (s) s.style.setProperty('--t0', (-performance.now() / 1000 - ahead).toFixed(2) + 's'); sunTick(); };   // 風景接著動，不從頭開始；太陽移到現在的位置
// 手指還按著就先不重畫，不然按鈕在按下和放開之間被換掉，那一下會沒反應；放開後（最多等兩秒）補畫
let held = 0, owed = 0; const letGo = () => { held = 0; if (owed) { clearTimeout(owed); owed = setTimeout(() => { owed = 0; render(); }); } };
addEventListener('pointerdown', () => { held = Date.now(); }, true); addEventListener('pointercancel', letGo, true); addEventListener('click', letGo, true); addEventListener('pointerup', () => setTimeout(letGo, 80), true);
// 換頁往左右滑入、換天只動那天的內容；背景同步的重畫不會動
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches; let was = null; const shown = {};
function move(v) {
  const now = v && { v, day: U.day, seg: v === 'plan' ? U.plan : v === 'money' ? U.money : '' }, m = now ? X.motion(was, now) : ''; was = now; const c = $('#app').classList; c.remove('fwd', 'back', 'dfwd', 'dback', 'fade', 'drag'); if (m) c.add(m);
}
function rollNums() {   // 金額和上次看到的不一樣時，數字跑過去；跑到一半畫面重畫就接著跑
  for (const e of $('#app').querySelectorAll('[data-n]')) {
    const k = sync.id + e.dataset.n, b = e.textContent, o = shown[k], now = performance.now(), { a, t0 } = shown[k] = !o ? { b } : o.b === b ? o : { a: o.b, b, t0: now }; if (a == null || now - t0 > 600 || calm()) continue;
    const f = t => { if (!e.isConnected) return; const p = Math.min(1, Math.max(0, t - t0) / 600); e.textContent = X.tween(a, b, 1 - (1 - p) ** 3); if (p < 1) requestAnimationFrame(f); }; f(now);
  }
}
let newer = false;   // 新版已經存進手機，等這個畫面重新打開
// 問離線程式一件事並等它回答；沒有回答（還沒準備好、舊版不會答）就是 null
const askSw = (m, ms) => new Promise(ok => { const w = navigator.serviceWorker?.controller; if (!w) return ok(null); const c = new MessageChannel(), t = setTimeout(() => ok(null), ms); c.port1.onmessage = e => { clearTimeout(t); ok(e.data); }; w.postMessage(m, [c.port2]); });
const VER = { d: null, on: false, busy: false };
function verCard() {
  if (!VER.d && !VER.on && !newer) { VER.on = true; askSw('ver', 6000).then(d => { VER.on = false; VER.d = d; if (d && view() === 'more') render(); }); }   // 問不到就等下次打開這一頁再問
  const at = VER.d?.at && new Date(VER.d.at), t = newer ? '有新版本<small>按更新就換好，記帳和行程都還在</small>' : `${at ? `版本 <span class="num">${at.getFullYear()}/${at.getMonth() + 1}/${at.getDate()} ${C.toTime(at.getHours() * 60 + at.getMinutes())}</span>` : '版本'}<small>${VER.d ? `代號 ${esc(VER.d.code)}，可和旅伴對照` : '有網路時會自動檢查新版'}</small>`;
  return `<section class="card pad newer" id="ver"><div class="g" style="font-size:18px">${t}</div><button class="btn sm${newer ? ' y' : ''}" data-a="${newer ? 'renew' : 'verChk'}" ${VER.busy ? 'disabled' : ''}>${newer ? '更新' : VER.busy ? '檢查中' : '檢查更新'}</button></section>`;
}
function render(top) {
  if (dragging) return; if (!top && held && Date.now() - held < 2000) { owed ||= setTimeout(() => { owed = held = 0; render(); }, 2000); return; } cache = null;
  document.body.classList.toggle('out', !user || !!U.going); if (!user || U.going) { move(null); $('#app').innerHTML = lastHtml = authView(); keepMoving(); $('#offBar').innerHTML = ''; return; }
  const v = view(), n = sync.pending(), bad = sync.failed.length;
  $('#tripBtn').textContent = has() ? T().name : '旅遊記帳';
  $('#net').className = 'net' + (bad || !sync.online ? ' off' : n ? ' wait' : ''); $('#net').innerHTML = `<i></i>${bad ? bad + ' 筆沒存進去' : !sync.online ? '離線' : n ? '上傳中' : '已同步'}`;
  $('#offBar').innerHTML = flags.setup ? '<div class="off-bar"><div class="col">資料庫還沒更新，暫時不能同步。請旅程管理者執行 supabase_v2.sql。</div></div>' : sync.lost && has() ? '<div class="off-bar"><div class="col">你已經不在這趟旅程的成員名單裡，看到的是手機裡的舊資料。</div></div>' : !sync.online && has() ? `<div class="off-bar"><div class="col">沒有網路，仍可看行程和記帳。${n ? n + ' 項修改等待上傳。' : ''}</div></div>` : newer ? '<div class="off-bar"><div class="col newer"><span>有新版本</span><button class="btn sm" data-a="renew">更新</button></div></div>' : '';
  $('#nav').innerHTML = has() ? [['today', '今天'], ['plan', '行程'], ['add', '記帳'], ['money', '帳務'], ['more', '更多']].map(([k, t]) => k === 'add' ? `<button data-a="add">${ic(k)}<span>${t}</span></button>` : `<a href="#${k}" class="${v === k || (k === 'more' && !['today', 'plan', 'money'].includes(v)) ? 'on' : ''}">${ic(k)}<span>${t}</span>${k === 'more' && waitVote().length ? `<i class="cnt num" aria-label="${waitVote().length} 個地方等你投票">${waitVote().length}</i>` : ''}</a>`).join('') : '';
  document.body.classList.toggle('nonav', !has()); document.body.classList.toggle('drv', v === 'drive'); { const n = v === 'drive' && dusk(); if (n !== night) { night = n; setTheme(); } } keepLit();
  const html = V[v](), f = document.activeElement?.id;
  if (html !== lastHtml || top) {
    if (f === 'q' && v === 'money' && !top) $('#list').innerHTML = expList(); else if (['tq', 'fq', 'cA', 'cB', 'pq'].includes(f) && !top) { /* 正在打字，不要搶焦點 */ } else { move(v); $('#app').innerHTML = html; keepMoving(); rollNums(); }
    lastHtml = html; const s = $('.days'), b = s?.querySelector('[aria-pressed=true]'); if (b) s.scrollLeft = b.offsetLeft - s.offsetLeft - 90;
  }
  if (v === 'now') loadNow(); if (v === 'now' || v === 'today') checkCams(); if (v === 'now' || v === 'today' || v === 'drive') loadWarn(); if (v === 'backup') loadBackup(); if (v === 'push' || v === 'today') loadPush(); if (v === 'map') showMap(); else map?.stop(); if (v === 'table') showTable(); else shutTable(); if (v === 'film') showFilm(); else if (U.film?.on) stopFilm('離開畫面，影片就停止製作了');
  if (top) scrollTo(0, 0);
}

/* ── 彈出視窗 ── */
const field = (l, k, v, type = 'text', x = '') => `<label class="f"><span>${l}</span><input id="f-${esc(k)}" data-f="${esc(k)}" type="${type}" value="${esc(v)}" ${x}></label>`;
const area = (l, k, v, x = '') => `<label class="f"><span>${l}</span><textarea data-f="${k}" rows="5" ${x}>${esc(v)}</textarea></label>`;
const chips = (k, o, v) => `<div class="chips">${o.map(([a, b, pic]) => `<button type="button" data-a="set" data-k="${k}" data-v="${esc(a)}" aria-pressed="${Array.isArray(v) ? v.includes(a) : v === a}">${pic || ''}${esc(b)}</button>`).join('')}</div>`;
const who = m => [m.id, (m.a ? '' : m.e + ' ') + m.n, m.a ? face(m, 'av xs') : ''];
// 選頭像：照片（相簿或直接拍）或圖示。k 是圖示存放的欄位
const avatarPick = (d, k) => {
  const ph = d.blob ? URL.createObjectURL(d.blob) : d.a ? img(d.a) : '', f = (t, x = '') => `<label class="btn sm">${t}<input type="file" accept="image/*" ${x} data-file="mem" hidden></label>`;
  return `<span class="lab">頭像</span><div class="photo"><span class="av xl">${ph ? `<img src="${esc(ph)}" alt="">` : esc(d[k])}</span>${f(ph ? '換照片' : '選照片')}${f('拍照', 'capture="user"')}${d.blob && d.adj ? '<button type="button" class="btn sm" data-a="reCrop">調整大小</button>' : ''}${ph ? '<button type="button" class="btn sm" data-a="photoDel">改用圖示</button>' : ''}</div>${ph ? '' : chips(k, EMOJIS.map(x => [x, x]), d[k])}`;
};
const mems = (extra = []) => [...T().members, ...extra.filter(k => k && !T().members.some(m => m.id === k)).map(k => ({ id: k, ...M(k) }))].map(who);
const memF = () => [...mems(), ...(X.fund(T()).on ? [[X.FUND, '💰 公費']] : [])], fxBtn = '<button type="button" class="btn sm" data-a="fx" style="margin:-6px 0 14px">帶入今天的匯率</button>';
const curs = t => Object.entries(CUR).map(([k, v]) => [k, v[0]]);
const place = d => `<details class="fold" data-open="sp" ${U.open.sp || d.sp.name ? 'open' : ''}><summary>地點、導航與電話</summary><div>${Object.keys(T().spots).length ? `<label class="f"><span>用已經存過的地點</span><select data-pick="spot"><option value="">自己填</option>${Object.entries(T().spots).map(([k, s]) => `<option value="${esc(k)}" ${d.spot === k ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>` : ''}${field('地點名稱', 'sp.name', d.sp.name)}${field('MapCode', 'sp.mc', d.sp.mc)}${field('電話', 'sp.tel', d.sp.tel, 'tel')}${field('地址', 'sp.addr', d.sp.addr)}${field('地點備註', 'sp.note', d.sp.note)}</div></details>`;
const amtOf = d => X.calc(d.amt) ?? 0, conv = d => { const a = amtOf(d), s = /[+*/×÷xX＋]|\d\s*[-−]/.test(d.amt); return !a ? '' : (s ? '＝ ' + fmt(a, d.cur) + '　' : '') + (d.cur === 'TWD' ? '' : `約 ${nt(a * d.rate)}（匯率 ${+(+d.rate).toFixed(4)}）`); };
const locked = d => ro() || !!(d.id && d.created && d.created !== T().me && T().members.some(m => m.id === d.created));
const customHint = d => { const ids = T().members.map(m => m.id), c = d.custom || {}, blank = ids.filter(k => c[k] === '' || c[k] == null).length, amt = Math.abs(amtOf(d)), f = C.fillCustom(amt, c, ids); return f ? blank ? `沒填的 ${blank} 人平分剩下的 ${fmt(amt - sum(ids, k => +c[k] || 0), d.cur)}` : '剛好等於總金額' : `已填 ${fmt(sum(ids, k => +c[k] || 0), d.cur)}，要等於 ${fmt(amt, d.cur)}`; };
const SH = {
  exp(d) {
    const t = T(), c = CUR[d.cur] || [d.cur, d.cur], how = d.mode === 'custom' ? '自訂分攤' : d.mode === 'equal' ? d.parts.length ? d.parts.length + ' 人平分' : '未選分攤' : '算' + M(d.parts[0]).n + '的', L = locked(d), ph = d.blob ? URL.createObjectURL(d.blob) : d.photo ? img(d.photo) : '';
    const photo = `<div class="photo">${ph ? `<button type="button" class="ph" data-a="photo" data-v="${esc(ph)}" aria-label="放大照片"><img src="${esc(ph)}" alt=""></button>` : ''}${ro() ? '' : `<label class="btn sm">${ph ? '換照片' : '＋ 加照片'}<input type="file" accept="image/*" data-file="exp" hidden></label>`}${ph && !L ? '<button type="button" class="btn sm" data-a="photoDel">拿掉照片</button>' : ''}</div>`;
    return [L ? '查看花費' : d.id ? '修改花費' : '記一筆', `${L ? `<p class="err" style="background:var(--sky-l)">${ro() ? '旅程已封存，只能查看。' : `這筆是${esc(M(d.created).n)}記的，只有記的人能修改；你可以補照片。`}</p>` : ''}${d.back ? '<p class="err" style="background:var(--yellow-l)">這是剛才沒存完的內容。<button type="button" class="btn sm" data-a="expClear">清空重填</button></p>' : ''}${d.id ? '' : '<div class="two" style="margin-bottom:14px"><label class="btn" style="background:var(--sky-l)">掃描收據<input type="file" accept="image/*" data-file="scan" hidden></label><button type="button" class="btn" data-a="say" style="background:var(--green-l)">用說的</button></div>'}<fieldset ${L ? 'disabled' : ''}>
      <label class="lab" for="f-amt">金額</label><div class="money"><button type="button" data-a="curSwap" aria-label="切換幣別">${c[1]} ${c[0]}${t.cur === 'TWD' && d.cur === 'TWD' ? '' : ' ⇄'}</button><input id="f-amt" data-f="amt" type="text" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(d.amt)}"></div><p class="soft num" id="conv" style="text-align:right;margin-bottom:4px;min-height:24px">${conv(d)}</p><div class="ops">${[['+', '＋', '加'], ['-', '−', '減'], ['*', '×', '乘'], ['/', '÷', '除']].map(([v, s, l]) => `<button type="button" class="btn sm" data-a="op" data-v="${v}" aria-label="${l}">${s}</button>`).join('')}<button type="button" class="btn sm" data-a="op" data-v="neg" aria-pressed="${amtOf(d) < 0}">退款</button></div>
      ${field('買了什麼', 'name', d.name, 'text', 'placeholder="例：晚餐"')}${d.id ? '' : (o => o.length ? `<span class="lab">常記的項目</span><div class="chips">${o.map((x, i) => `<button type="button" data-a="often" data-i="${i}" aria-pressed="${d.name === x.name}">${esc(x.name)}</button>`).join('')}</div>` : '')(X.often(exps(), me()))}<span class="lab">分類</span>${chips('cat', CATS.map(x => [x, x]), d.cat)}</fieldset>
      <details class="fold" data-open="exp" ${U.open.exp || L ? 'open' : ''}><summary>${esc(M(d.by).n)}付款・${esc(how)}・${md(d.date)}</summary><div><fieldset ${L ? 'disabled' : ''}>
      <span class="lab">誰付的</span>${chips('by', [...mems([d.by === X.FUND ? '' : d.by]), ...(X.fund(t).on || d.by === X.FUND ? [[X.FUND, '💰 公費']] : [])], d.by)}<span class="lab">怎麼分</span>${chips('mode', [['equal', '平分'], ['custom', '自訂金額'], ['own', '只算一個人']], d.mode)}
      ${d.mode === 'custom' ? t.members.map(m => field(m.n, 'custom.' + m.id, d.custom?.[m.id] ?? '', 'number', 'inputmode="decimal" step="any" placeholder="自動"')).join('') + `<p class="soft num" id="cst" style="margin:-6px 0 12px">${customHint(d)}</p>` : `<span class="lab">${d.mode === 'own' ? '算誰的' : '分給誰'}</span>${chips('parts', mems(d.parts), d.parts)}`}
      <div class="two">${field('日期', 'date', d.date, 'date')}${field('時間', 'time', d.time, 'time')}</div><span class="lab">付款方式</span>${chips('pay', PAYS.map(x => [x, x]), d.pay)}${field('店家', 'store', d.store)}${area('備註', 'note', d.note, 'style="min-height:80px"')}${d.cur === 'TWD' ? '' : field(`這筆的匯率（1 ${c[0]}等於多少台幣）`, 'rate', +(+d.rate).toFixed(6), 'number', 'step="any" inputmode="decimal"') + fxBtn}</fieldset></div></details>${photo}${d.id && !ro() ? '<button type="button" class="btn sm" data-a="again" style="margin-bottom:12px">照這筆再記一筆</button>' : ''}${taxBtn(d)}`, ro() ? '' : L ? d.blob ? '儲存照片' : '' : '儲存', d.id && !ro()];
  },
  scan(d) {
    if (d.busy) return ['掃描收據', `<div class="show"><p style="font-size:20px">${esc(d.busy)}</p><p class="soft" style="margin-top:8px">通常要 10 到 30 秒</p></div>`];
    if (d.fail) return ['沒有辨識成功', `<p class="err">${esc(d.fail)}</p><div class="row"><button type="button" class="btn y" data-a="scanAgain">再試一次</button><button type="button" class="btn" data-a="scanManual">改成手動記帳（保留照片）</button></div>`];
    const r = d.r, sym = CUR[T().cur][1], opts = i => [[me(), M(me()).n + '（我）'], ...T().members.filter(m => m.id !== me()).map(m => [m.id, m.n]), ['ALL', '大家平分'], ['NONE', '不列入']].map(([k, v]) => `<option value="${esc(k)}" ${i.owner_id === k ? 'selected' : ''}>${esc(v)}</option>`).join('');
    return ['收據辨識結果', `${r.dateFixed ? `<p class="err">收據日期讀到「${esc(r.dateFixed)}」，不太合理，已改成今天，請確認。</p>` : ''}${r.priceFixed ? '<p class="err" style="background:var(--yellow-l)">有品項的金額已自動校正成單價。</p>' : ''}${r.mismatch ? '<p class="err">品項加起來和合計對不上，請檢查金額。</p>' : ''}
      ${field('店家', 'store_name_zh', r.store_name_zh)}<div class="two">${field('日期', 'date', r.date, 'date')}${field('時間', 'time', r.time || '', 'time')}</div><span class="lab">分類</span>${chips('category', CATS.map(x => [x, x]), r.category)}<span class="lab">付款方式</span>${chips('payment', PAYS.map(x => [x, x]), r.payment)}
      <h2>每一項算誰的</h2><div class="row" style="margin-bottom:8px"><button type="button" class="btn sm" data-a="scanAll" data-v="ALL">全部平分</button><button type="button" class="btn sm" data-a="scanAll" data-v="me">全部算我的</button></div>
      <div class="card pad" style="margin-bottom:14px">${r.items.map((i, x) => `<div class="li" style="flex-wrap:wrap;${i.owner_id === 'NONE' ? 'opacity:.5' : ''}"><div class="g" style="min-width:55%">${esc(i.name_zh)}<small class="num">${esc(i.name_ja || '')} ${sym}${i.price.toLocaleString()}${i.quantity > 1 ? ' × ' + i.quantity : ''}</small></div><span class="num">${sym}${(i.price * i.quantity).toLocaleString()}</span><div class="row" style="width:100%"><select data-own="${x}" aria-label="${esc(i.name_zh)}算誰的" class="btn">${opts(i)}</select>${i.quantity > 1 ? `<button type="button" class="btn sm" data-a="scanSplit" data-i="${x}">拆出 1 個</button>` : ''}${i.quantity > 2 ? `<select data-cut="${x}" class="btn sm" aria-label="${esc(i.name_zh)}一次拆出幾個"><option value="">拆出幾個</option>${Array.from({ length: i.quantity - 2 }, (_, n) => `<option value="${n + 2}">${n + 2} 個</option>`).join('')}</select>` : ''}<button type="button" class="btn sm" data-a="scanItem" data-i="${x}">改</button></div>${!['ALL', 'NONE', me()].includes(i.owner_id) ? `<label class="ck" style="width:100%;border:0;padding:2px 0"><input type="checkbox" data-paid="${x}" ${i.settled ? 'checked' : ''}><span style="text-decoration:none">他已經把錢給我了</span></label>` : ''}</div>`).join('')}<button type="button" class="btn sm" data-a="scanItem" style="margin-top:10px">＋ 新增品項</button></div>
      <p class="soft num">${r.discount ? `折扣 −${sym}${r.discount.toLocaleString()}　` : ''}${r.tax ? `${r.tax_included ? '內含稅' : '外加稅'} ${sym}${r.tax.toLocaleString()}` : ''}</p>${field('收據合計（實際付的錢）', 'total', r.total, 'number', 'inputmode="decimal"')}<p>會記成 <b id="scanSum" class="num">${sym}${C.receiptTotal(r).toLocaleString()}</b></p>${taxFlag(r, r.date, r.category)}`, '儲存'];
  },
  item: d => [d.id ? '修改行程' : '新增行程', `<div class="two">${field('日期', 'date', d.date, 'date', `min="${addDay(T().start, -C.PRE)}" max="${T().end}"`)}${field('時間（可不填）', 't', d.t, 'time')}</div>${field('要做什麼', 'txt', d.txt, 'text', 'placeholder="例：搭船看流冰"')}${field('備註', 'sub', d.sub)}<span class="lab">標記</span>${chips('must', [['1', '必去']], d.must ? '1' : '')}<span class="lab">交通方式</span>${chips('tr', [...new Set([...Object.keys(TRANSPORT), ...d.tr])].map(x => [x, x]), d.tr)}${place(d)}${d.id ? '<div class="row" style="margin-bottom:12px"><button type="button" class="btn sm" data-a="itemMove" data-n="-1">往前移</button><button type="button" class="btn sm" data-a="itemMove" data-n="1">往後移</button></div>' : ''}`, '儲存', d.id],
  day: d => ['修改這一天', field('標題', 'title', d.title) + field('地區', 'area', d.area) + field('交通', 'move', d.move) + area('提醒（一行一項）', 'tips', d.tips), '儲存'],
  flight: d => [d.id ? '修改航班' : '新增航班', `<div class="two">${field('航空公司', 'air', d.air)}${field('班號', 'no', d.no)}</div>${field('日期', 'date', d.date, 'date')}<div class="two">${field('出發地', 'from', d.from)}${field('起飛', 'ft', d.ft, 'time')}</div><div class="two">${field('目的地', 'to', d.to)}${field('抵達', 'tt', d.tt, 'time')}</div>${field('備註', 'note', d.note)}`, '儲存', d.id],
  hotel: d => [d.id ? '修改住宿' : '新增住宿', `<div class="two">${field('入住日期', 'from', d.from, 'date')}${field('住幾晚', 'n', d.n, 'number', 'min="1" inputmode="numeric"')}</div>${field('備註', 'note', d.note)}${place(d)}`, '儲存', d.id],
  todo: d => [d.id ? '修改待辦' : '新增待辦', field('要做什麼', 't', d.t) + field('備註', 's', d.s) + `<span class="lab">誰負責</span>${chips('who', [['', '大家'], ...mems()], d.who || '')}` + field('什麼時候之前要完成（可不填）', 'due', d.due || '', 'date'), '儲存', d.id],
  todog: d => [d.id ? '修改分類' : '新增分類', field('分類名稱', 'title', d.title, 'text', 'placeholder="例：出發前要完成"'), '儲存', d.id],
  jp: d => [d.i === undefined ? '新增一句' : '修改', field('什麼時候用', 'when', d.when) + field('當地語言', 'jp', d.jp) + field('中文意思', 'zh', d.zh), '儲存', d.i !== undefined],
  sos: d => [d.i === undefined ? '新增聯絡方式' : '修改聯絡方式', field('名稱', 'n', d.n) + field('電話', 'num', d.num, 'tel') + field('說明', 'p', d.p), '儲存', d.i !== undefined],
  local: d => [d.id ? '修改這一區' : '新增一區', field('標題', 'title', d.title, 'text', 'placeholder="例：必吃"') + area('內容（一行一項，用「｜」分開名稱和說明）', 'txt', d.txt, 'style="min-height:220px" placeholder="海鮮丼｜和商市場早上去"'), '儲存', d.id],
  settle: d => ['記一筆還款', `<span class="lab">誰還的</span>${chips('from', memF(), d.from)}<span class="lab">還給誰</span>${chips('to', memF(), d.to)}${field('金額（台幣）', 'amt', d.amt, 'number', 'inputmode="decimal"')}${field('日期', 'date', d.date, 'date')}`, '儲存'],
  newTrip(d) {
    return ['建立新旅程', `<span class="lab">從哪裡開始</span>${chips('from', [['', '空白行程'], ...(has() ? [['copy', '複製「' + T().name + '」']] : []), ['file', '用行程檔或備份檔']], d.from)}${d.from === 'file' ? `<label class="btn wide y" style="margin-bottom:12px">${d.file ? '已選：' + esc(d.file.name) : '選擇檔案'}<input type="file" accept=".json,application/json" data-file="trip" hidden></label>` : d.from ? '<p class="soft" style="margin-bottom:12px">會複製行程、地點、清單和旅伴名單，日期自動往後推。帳目和牌局不會複製。</p>' : ''}
      ${field('旅程名稱', 'name', d.name, 'text', 'placeholder="例：首爾五日"')}<div class="two">${field('出發', 'start', d.start, 'date')}${field('回來', 'end', d.end, 'date')}</div><span class="lab">當地貨幣</span>${chips('cur', curs(), d.cur)}${d.cur === 'TWD' ? '' : field(`1 ${CUR[d.cur][0]}等於多少台幣（請改成你換到的匯率）`, 'rate', d.rate, 'number', 'step="any" inputmode="decimal"') + fxBtn + `<span class="lab">主要用哪種錢顯示</span>${chips('main', [['TWD', '台幣'], ['loc', CUR[d.cur][0]]], d.main)}`}${field(`預算（${CUR[d.cur][0]}，可以不填）`, 'budget', d.budget, 'number', 'inputmode="numeric"')}${field('你的名字', 'me', d.me)}${avatarPick(d, 'emoji')}`, '建立'];
  },
  tripEdit: d => ['修改旅程', field('旅程名稱', 'name', d.name) + `<div class="two">${field('出發', 'start', d.start, 'date')}${field('回來', 'end', d.end, 'date')}</div><label class="ck" style="margin:-8px 0 12px;border:0"><input type="checkbox" data-mv ${d.mv ? 'checked' : ''}><span style="text-decoration:none">行程一起移到新的日期<small>改期時用：行程、住宿、航班跟著出發日平移，已記的帳不動</small></span></label><span class="lab">當地貨幣</span>${chips('cur', curs(), d.cur)}` + (d.cur === 'TWD' ? '' : field(`1 ${CUR[d.cur]?.[0] || d.cur}等於多少台幣`, 'rate', d.rate, 'number', 'step="any" inputmode="decimal"') + fxBtn + '<p class="soft" style="margin:-8px 0 14px">只影響之後新增的帳，已記的帳維持當時匯率。</p>') + field(`預算（${CUR[d.cur]?.[0] || d.cur}）`, 'budget', d.budget, 'number', 'inputmode="numeric"'), '儲存'],
  join(d) {
    if (!d.trip) return ['加入旅程', field('邀請碼', 'code', d.code, 'text', 'autocapitalize="characters" autocomplete="off" style="font-size:26px;letter-spacing:3px;text-transform:uppercase"'), '查詢'];
    return ['加入「' + d.trip.name + '」', `<p class="soft">${d.trip.start_date && d.trip.end_date ? range(d.trip.start_date, d.trip.end_date) : ''}</p><span class="lab" style="margin-top:12px">你是哪一位？</span>${chips('pick', [...d.trip.members.map(m => who({ id: m.id, n: m.name, e: m.emoji, a: m.avatar_url })), ['new', '＋ 都不是，新增我']], d.pick)}${d.pick === 'new' ? field('你的名字', 'name', d.name) + avatarPick(d, 'emoji') : ''}${d.fresh ? '<p class="soft" style="margin:18px 0 10px">已經有帳號？ <button type="button" class="btn sm" data-a="haveAcct">改用帳號登入</button></p>' : ''}`, '加入'];
  },
  mem(d) {
    const mine = d.id && d.id === T().me;
    return [d.id ? '修改旅伴' : '新增旅伴', `${d.id ? '' : '<p class="soft" style="margin-bottom:10px">不需要對方使用 App，也能幫他記帳。</p>'}${field('名字', 'n', d.n)}${avatarPick(d, 'e')}${d.id && !mine ? '<button type="button" class="btn sm" data-a="setMe" style="margin-bottom:14px">這個人是我</button>' : ''}`, '儲存', d.id && !mine && !guest()];
  },
  memShow(d) { const a = exps().filter(e => e.by === d.id), n = C.nets(T())[d.id] || 0; return [M(d.id).n, `<div class="show">${face(M(d.id), 'av xl')}<p>${d.id === T().me ? '這是我' : ''}</p></div><div class="two"><div class="card">先付了<b class="num">${nt(sum(a, e => e.twd))}</b><span class="soft">${a.length} 筆</span></div><div class="card">${n > .5 ? '可收回' : n < -.5 ? '要付出' : '餘額'}<b class="num">${nt(Math.abs(n))}</b></div></div>${ro() ? '' : `<button type="button" class="btn wide" data-a="mem" data-id="${esc(d.id)}" style="margin-top:14px">換頭像或改名字</button>`}`]; },
  crop: d => ['調整頭像', `<p class="soft">拖曳移動，用兩指、滑桿或按鈕放大縮小</p><canvas id="cv" width="480" height="480"></canvas><div class="zoom"><button type="button" class="btn" data-a="zoomBy" data-n="-1" aria-label="縮小一點">−</button><input type="range" id="zoom" min="${d.min}" max="${ZMAX}" step="any" value="${d.z}" aria-label="照片大小"><button type="button" class="btn" data-a="zoomBy" data-n="1" aria-label="放大一點">＋</button></div><div class="row" style="justify-content:center;margin-top:6px"><button type="button" class="btn sm" data-a="zoomTo" data-n="${d.all}">整張放進來</button><button type="button" class="btn sm" data-a="zoomTo" data-n="1">填滿</button></div>`, '使用這張'],
  pw: () => ['修改密碼', `<input hidden autocomplete="username" value="${esc(user.email)}">${field('目前的密碼', 'old', '', 'password', 'autocomplete="current-password"')}${field('新密碼（至少 6 個字）', 'pw', '', 'password', 'autocomplete="new-password"')}${field('再輸入一次新密碼', 'pw2', '', 'password', 'autocomplete="new-password"')}<p class="soft">忘記目前的密碼，請找管理這個 App 的人幫你重設。</p>`, '儲存'],
  gset: d => [d.id ? '場次設定' : '新場次', `<span class="lab">玩什麼</span>${chips('md', DL.MODES.map(m => [m.id, m.n]), d.md)}<p class="soft" style="margin:-4px 0 14px">${esc(DL.mode(d.md).t)}</p>${ruleBox(d)}${d.id ? '' : `<span class="lab">誰要玩</span>${chips('sel', T().members.map(who), d.sel)}<p class="soft" style="margin:-4px 0 14px">不是旅伴的，建立後再加。</p>`}
    <span class="lab">打幾局</span>${chips('goal', [['', '不限'], ['5', '5 局'], ['10', '10 局'], ['20', '20 局']], d.goal)}${field('最後一名要做什麼（可不填）', 'stake', d.stake, 'text', 'placeholder="例：請大家喝熱飲" maxlength="40"')}<button type="button" class="btn sm" data-a="gIdea" style="margin:-4px 0 14px">幫我想一個</button>${field('場次名稱', 'name', d.name)}`, d.id ? '儲存' : '建立'],
  deal(d) { const cn = DL.mode(d.m), sev = d.m === 'sev', pick = d.m !== 'red' && !sev, R = DL.rules(d.m, d.ru).filter(r => r.on && (r.v > 1 || r.k === 'cov' && r.v > 0)), rt = DL.ruleText(d.m, d.ru), runs = sev && DL.rules('sev', d.ru).some(r => r.add && r.v > 0), lead = sev ? dealOf(d).win : d.win, step = d.m === 'big2' ? 1 : 10, lab = d.m === 'big2' ? '出完了' : d.m === 'lose' ? '輸了' : '贏了'; return [d.id ? '修改這一局' : '記一局', `<p class="soft">${esc(cn.t)}${rt ? `<br>加倍：${esc(rt)}` : ''}</p>${d.players.map(p => { const w = lead === p.id, o = d.out[p.id], x = pn(p), id = esc(p.id), cov = sev && d.f[p.id + ':cov'], fl = o ? [] : R.filter(r => sev || (r.on === 'win') === w), st = (n, t, l) => `<button type="button" class="btn" data-a="gStep" data-id="${id}" data-n="${n}" aria-label="${esc(x.n)}${l}">${t}</button>`; return `<div class="gr${w ? ' win' : ''}${o ? ' out' : ''}" data-p="${id}"><div><span class="wear">${w && d.m !== 'lose' && !sev ? CD.crown : ''}${face(x)}</span><span style="flex:1;font-size:18px">${esc(x.n)}</span>${pick ? `<button type="button" class="btn" data-a="gWin" data-id="${id}" aria-pressed="${w}">${lab}</button>` : ''}${sev && !o && !cov ? `<button type="button" class="btn" data-a="gZero" data-id="${id}" aria-pressed="${d.c[p.id] !== '' && +d.c[p.id] === 0}">脫手</button>` : ''}<button type="button" class="btn" data-a="gOut" data-id="${id}" aria-pressed="${!!o}">沒上場</button></div>${cn.u && (sev || !w) && !o && !cov ? `<div class="pad4 p3">${st(-step, step > 1 ? '−10' : '−', step > 1 ? '減 10 點' : '少 1 張')}<input id="f-c-${id}" class="num" data-f="c.${id}" type="number" inputmode="numeric" min="0" value="${esc(d.c[p.id] ?? '')}" placeholder="${sev ? '蓋幾點' : d.m === 'red' ? '幾點' : '剩幾張'}" aria-label="${esc(x.n)}${sev ? '蓋了幾點' : d.m === 'red' ? '撿到幾點' : '剩幾張'}">${st(step, step > 1 ? '＋10' : '＋', step > 1 ? '加 10 點' : '多 1 張')}</div>` : ''}${fl.length || runs && !o && !cov ? `<div class="flg">${runs && !o && !cov ? `<button type="button" class="btn" data-a="gRun" data-id="${id}" aria-pressed="${!!d.f[p.id + ':run']}">接龍 ${d.f[p.id + ':run'] || 0} 條</button>` : ''}${fl.map(r => `<button type="button" class="btn" data-a="gFlag" data-id="${id}" data-k="${r.k}" aria-pressed="${!!d.f[`${p.id}:${r.k}`]}">${d.f[`${p.id}:${r.k}`] ? '✓ ' : ''}${esc(r.t)}</button>`).join('')}</div>` : ''}</div>`; }).join('')}<p id="gsum" style="padding:12px 0">${dealSum(d)}</p>`, '儲存', d.id]; },
  gFirst(d) { const p = G().players.find(p => p.id === d.first); return ['抽誰先出牌', `<div class="bigwho fresh" data-k="${Math.random()}">${face(pn(p), 'av xl')}<b>${esc(pn(p).n)}</b><p>先出牌！</p></div><button type="button" class="btn wide" data-a="gFirst">再抽一次</button>`]; },
  gEnd(d) { const g = T().games.find(g => g.id === d.g); if (!g?.rounds.length) return ['結算', '<p>這一場沒有紀錄</p>']; const st = C.gstat(g.players, g.rounds).filter(x => x.n), top = st.filter(x => x.tot === st[0].tot), ti = DL.titles(g), low = DL.last(g), nm = l => esc(l.map(p => pn(p).n).join('、'));
    return [`${g.name}結算`, `<div class="bigwho${d.fresh ? ' fresh' : ''}">${d.fresh ? party(0) : ''}<div class="wins">${top.map(x => `<span>${CD.crown}${face(pn(x.p), 'av xl')}</span>`).join('')}</div><b>${nm(top.map(x => x.p))}</b><p>${top.length > 1 ? '並列第一' : '拿下冠軍'}，${sg(st[0].tot)} 分</p></div>${low.length && g.stake ? `<div class="card pad" style="background:var(--coral-l);margin-bottom:14px"><p>${nm(low)}願賭服輸</p><p style="font-size:21px">${esc(g.stake)}</p></div>` : ''}<div class="card pad" style="margin-bottom:14px">${st.map(x => `<div class="li">${CD.medal(st.filter(y => y.tot > x.tot).length + 1)}${face(pn(x.p))}<div class="g">${esc(pn(x.p).n)}<small>${x.win} 勝 ${x.lose} 負${ti[x.p.id] ? `<br>${esc(ti[x.p.id].t)}：${esc(ti[x.p.id].why)}` : ''}</small></div><span class="num ${gc(x.tot)}" style="font-size:22px">${sg(x.tot)}</span></div>`).join('')}</div>${ro() ? '' : '<button type="button" class="btn main wide" data-a="gAgain">再來一場</button>'}`]; },
  one: d => [d.title, (d.html || '') + field(d.label, 'v', d.v, d.type || 'text', d.x || ''), d.btn || '新增'],
  packAdd: d => ['新增行李', field('項目名稱', 'name', d.name) + field('圖示（可不填）', 'emoji', d.emoji) + `<span class="lab">分類</span>${chips('cat', ['證件', '電子', '藥品', '盥洗', '衣物', '雜項', '自訂'].map(x => [x, x]), d.cat)}`, '新增'],
  gPl: d => ['新增玩家', (d.can.length ? `<span class="lab">旅伴（可以選好幾位）</span>${chips('sel', d.can.map(who), d.sel)}` : '<p class="soft" style="margin-bottom:12px">旅伴都已經加入了</p>') + field('其他人的名字', 'name', d.name, 'text', 'placeholder="不是旅伴也可以加"'), '加入'],
  round(d) { if (d.m) return SH.deal(d); const n = winSum(d); return [d.id ? '修改這一局' : '記一局', `<p class="soft">選了贏家，分數會用其他人的分數自動算。</p>${d.players.map(p => { const w = d.win === p.id, o = d.out[p.id], x = pn(p), dis = w || o ? 'disabled' : '', id = esc(p.id), st = (n, l, t) => `<button type="button" class="btn" data-a="gStep" data-id="${id}" data-n="${n}" aria-label="${esc(x.n)}${l}" ${dis}>${t}</button>`; return `<div class="gr${w ? ' win' : ''}${o ? ' out' : ''}"><div><span class="wear">${w ? CD.crown : ''}${face(x)}</span><span style="flex:1;font-size:18px">${esc(x.n)}</span><button type="button" class="btn" data-a="gWin" data-id="${id}" aria-pressed="${w}">贏家</button><button type="button" class="btn" data-a="gOut" data-id="${id}" aria-pressed="${!!o}">沒上場</button></div><div class="pad4">${st('flip', '正負切換', '±')}${st(-1, '減 1 分', '−')}<input id="f-s-${id}" class="num" data-f="s.${id}" type="number" value="${esc(d.s[p.id] ?? '')}" placeholder="0" aria-label="${esc(x.n)}的分數" ${w || o ? 'readonly' : ''}>${st(1, '加 1 分', '＋')}</div></div>`; }).join('')}<p id="gsum" style="padding:12px 0" class="${n ? 'neg' : 'pos'}">${sumTxt(n)}</p>`, '儲存', d.id]; },
  show: d => ['給對方看', `<div class="show"><b>${esc(d.x)}</b><p style="font-size:20px;margin-top:14px">${esc(d.y)}</p></div>${SPEAK[T().cur] && window.speechSynthesis ? `<button type="button" class="btn wide y" data-a="speak" data-v="${esc(d.x)}">唸給對方聽</button>` : ''}`],
  photo: d => ['照片', `<img class="full" src="${esc(img(d.v))}" alt="照片">`],
  net() { const f = sync.failed; return ['同步狀態', `<p>${sync.online ? '已連線' : '現在沒有網路'}，${sync.pending() ? sync.pending() + ' 項修改等待上傳' : '沒有等待上傳的修改'}。</p>${f.length ? `<h2 style="margin-top:16px">沒有存進資料庫的修改</h2><div class="card pad" style="margin-bottom:12px">${f.map(o => `<div class="li"><div class="g">${esc(o.row?.name || o.row?.data?.txt || o.row?.data?.name || o.row?.data?.t || { exp: '帳目', doc: '行程資料', mem: '旅伴', trip: '旅程設定', photo: '照片', upack: '行李清單' }[o.t])}<small>${esc(o.err)}</small></div></div>`).join('')}</div><div class="row"><button type="button" class="btn y" data-a="retry">再試一次</button><button type="button" class="btn" data-a="discard">放棄這些修改</button></div>` : '<button type="button" class="btn wide" data-a="syncNow" style="margin-top:14px">現在同步</button>'}`]; },
  sure: d => [d.title, `<p style="font-size:18px;margin-bottom:16px">${esc(d.text)}</p>`, d.ok]
};
const dlg = $('#dlg');
function sheet(k, d) {
  if (k) { tip.hidden = true; U.sheet = k; U.d = d || {}; U.open.exp = U.open.sp = false; if (has() && !SEEN.has(U.d)) SEEN.set(U.d, { id: sync.id, v: sync.view() }); } const [t, b, ok, del] = SH[U.sheet](U.d), y = k ? 0 : dlg.scrollTop;
  dlg.className = U.sheet === 'show' ? 'mid' : ''; dlg.innerHTML = `<form method="dialog" id="form" novalidate><div class="dh"><h2 id="dlgT">${esc(t)}</h2><button type="button" class="x" data-a="close" aria-label="關閉">✕</button></div>${b}<div id="err"></div>${ok || del ? `<div class="foot">${del ? '<button type="button" class="btn" data-a="del">刪除</button>' : ''}${ok ? `<button class="btn main">${ok}</button>` : ''}</div>` : ''}</form>`;
  if (!dlg.open) dlg.showModal(); if (!tip.hidden) placeTip(); dlg.scrollTop = y;
}
dlg.addEventListener('close', () => dlg.querySelector('iframe')?.remove());   // 關掉視窗，影片才不會在背後繼續播
const fail = m => { $('#err').innerHTML = `<p class="err" role="alert">${esc(m)}</p>`; $('#err').scrollIntoView({ block: 'nearest' }); return false; };
const close = () => { if (dlg.open) dlg.close(); U.sheet = null; }, leave = () => { if (U.sheet === 'crop') return sheet(...U.d.back); keepDraft(); close(); };   // 取消裁切要回到原本的表單，填好的資料才不會不見
// 提示要蓋在彈出視窗上面，所以視窗開著時放進視窗，關掉再放回頁面（視窗重畫會清掉內容，因此固定記住這個元素）
const tip = $('#toast'), placeTip = () => (dlg.open ? dlg : document.body).append(tip); dlg.addEventListener('close', () => { placeTip(); if (!dlg.open && U.sheet) { keepDraft(); U.sheet = null; } }); dlg.addEventListener('cancel', e => { e.preventDefault(); leave(); });
// 沒存就關掉記帳視窗（按到返回鍵、關閉），內容先留著，下次按記帳會回來
const keepDraft = () => { const d = U.d; if (U.sheet === 'scan' && d.r) return void toast('收據還沒儲存', () => { U.sheet = 'scan'; U.d = d; sheet(); }, '打開'); if (U.sheet === 'say') { mic?.stop(); if (d.txt.trim()) toast('剛才說的還沒儲存', () => { sheet('say', d); }, '打開'); return; } if (U.sheet !== 'exp' || d.id || !has() || ro()) return; if (!(String(d.amt).trim() || d.blob || d.name.trim() && d.name !== d.pre)) { if (d.back) U.draft = null; return; } U.draft = { trip: sync.id, d }; toast('還沒儲存，內容先幫你留著', () => A.add(), '繼續填'); };
let tm; function toast(m, undo, label = '復原') { U.undo = undo || null; const t = tip; t.innerHTML = `<span>${esc(m)}</span>${undo ? `<button data-a="undo">${label}</button>` : '<span></span>'}`; t.hidden = false; placeTip(); clearTimeout(tm); tm = setTimeout(() => t.hidden = true, undo ? 7000 : 3200); }
const sure = (title, text, ok, fn) => sheet('sure', { title, text, ok, fn });
const newExp = o => ({ name: '', amt: '', cur: T().cur, rate: T().cur === 'TWD' ? 1 : T().rate, cat: '餐飲', by: me(), mode: T().members.length > 1 ? 'equal' : 'own', parts: T().members.map(m => m.id), date: today(), time: now(), pay: '現金', store: '', note: '', photo: '', created: me(), ...o }), draftOf = () => U.draft?.trip === sync.id ? U.draft.d : null;
const spotOf = d => d.spot && T().spots[d.spot] ? structuredClone(T().spots[d.spot]) : {};
function putSpot(t, d) { const s = Object.fromEntries(Object.entries(d.sp || {}).map(([k, v]) => [k, String(v ?? '').trim()]).filter(x => x[1])); if (!s.name) return ''; const k = d.spot && t.spots[d.spot] ? d.spot : uid('s'); const old = t.spots[k]; if (old && (old.name !== s.name || (old.addr || '') !== (s.addr || ''))) { delete s.q; if (s.ll === old.ll && (!s.llm || (old.addr || '') !== (s.addr || ''))) { delete s.ll; delete s.llm; } } t.spots[k] = s; return k; }   // 改了名稱或地址，舊的地圖搜尋字和座標就不準了；自己標的位置（llm）只有改地址才清掉
const putItem = (day, it) => { const a = day.items.filter(x => x.id !== it.id), ck = C.clock(a), i = it.t ? ck.findIndex(m => m != null && m > toMin(it.t)) : -1; delete it.o; i < 0 ? a.push(it) : a.splice(i, 0, it); day.items = a; };
const pickF = (d, ...k) => Object.fromEntries(k.map(x => [x, typeof d[x] === 'string' ? d[x].trim() : d[x]]));
const upsert = (a, x) => { const i = a.findIndex(y => y.id === x.id); i < 0 ? a.push(x) : a[i] = { ...a[i], ...x }; };
const own = (t, k, def) => { if (!t[k].length) t[k] = def.map((x, i) => ({ ...x, id: `${k}:d${i}` })); return t[k]; };   // 第一次修改預設內容時，才把它存進這趟旅程

/* ── 照片 ── */
async function shrink(file, w, h, q) {   // 縮小再存：上傳快、省空間，解析度仍夠看清收據
  const b = await createImageBitmap(file, { imageOrientation: 'from-image' }), s = Math.min(1, w / b.width, h / b.height), c = document.createElement('canvas');
  c.width = Math.round(b.width * s); c.height = Math.round(b.height * s); c.getContext('2d', { willReadFrequently: true }).drawImage(b, 0, 0, c.width, c.height); b.close?.();   // 不經過顯示卡，連續縮幾百張時記憶體才不會一直堆高
  return new Promise((ok, no) => c.toBlob(x => { c.width = c.height = 0; x ? ok(x) : no(new Error('照片轉檔失敗')); }, 'image/jpeg', q));
}
async function keepPhoto(blob, folder) { const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`, url = photoUrl(path); await store.put('p:' + path, blob); LOCAL.set(url, URL.createObjectURL(blob)); return { url, send: () => sync.push([{ t: 'photo', a: 'up', id: path }]) }; }
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), x => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x % 32]).join('');
const FILES = {
  async exp(f) { U.d.blob = await shrink(f, 1568, 1568, .72); sheet(); },
  async scan(f) { const blob = await shrink(f, 1568, 1568, .72); U.sheet = 'scan'; U.d = { blob }; scan(); },
  async mem(f) { const back = [U.sheet, U.d], b = await createImageBitmap(f, { imageOrientation: 'from-image' }); const all = Math.min(b.width, b.height) / Math.hypot(b.width, b.height); sheet('crop', { b, x: 0, y: 0, z: 1, all, min: Math.min(.3, all), back }); drawCrop(); },
  async cover(f) { const p = await keepPhoto(await shrink(f, 1200, 675, .85), 'covers'); if (await act(t => { t.covers = [p.url, ...(t.covers || []).slice(1)]; }, '封面已更新')) { p.send(); if (dlg.open && U.sheet === 'cover') close(); } },
  async trip(f) { const j = JSON.parse(await f.text()), bad = BK.check(j); if (bad) return toast(bad); if (bad === '') return sheet('restore', { f: j, pick: j.me, name: j.name + '（還原）' }); if (!Array.isArray(j.docs) || !j.start || !j.end) return toast('這不是行程檔'); Object.assign(U.d, { file: { name: f.name, ...j }, name: U.d.name || j.name || '', start: j.start, end: j.end, cur: CUR[j.currency] ? j.currency : U.d.cur, rate: j.rate || CUR[j.currency]?.[2] || U.d.rate, budget: j.budget || U.d.budget }); U.d.file.name = f.name; sheet(); }
};
// 頭像照片的大小：1 是剛好填滿圓框，all 是整張都看得到
const ZMAX = 5, setZoom = z => { const d = U.d, n = Math.max(d.min, Math.min(ZMAX, z)); d.x *= n / d.z; d.y *= n / d.z; d.z = n; $('#zoom').value = n; drawCrop(); };
function drawCrop() { const d = U.d, c = $('#cv'); if (!c) return; const s = 480 / Math.min(d.b.width, d.b.height) * d.z, w = d.b.width * s, h = d.b.height * s, mx = Math.abs(w - 480) / 2, my = Math.abs(h - 480) / 2, g = c.getContext('2d'); d.x = Math.max(-mx, Math.min(mx, d.x)); d.y = Math.max(-my, Math.min(my, d.y)); g.fillStyle = '#FFFCF6'; g.fillRect(0, 0, 480, 480); g.drawImage(d.b, 240 - w / 2 + d.x, 240 - h / 2 + d.y, w, h); }
const SCAN_ERR = [[/api.key|authentication/i, '收據辨識的金鑰失效了，要請管理這個 App 的人更換。先手動記帳就好，照片會保留。'], [/credit|billing|quota/i, '收據辨識的額度用完了，要請管理這個 App 的人儲值。先手動記帳就好，照片會保留。'], [/overloaded|rate.limit/i, '辨識服務現在很忙，等一分鐘再試一次。']];
const scanZh = m => SCAN_ERR.find(([r]) => r.test(m))?.[1] || (/[\u4e00-\u9fff]/.test(m) ? m : '辨識服務暫時有問題，請稍後再試，或先手動記帳。');
async function scan() {
  const d = U.d; if (!navigator.onLine) { d.fail = '辨識需要網路。可以先手動記帳並保留照片。'; return sheet(); }
  d.fail = ''; d.busy = 'AI 正在辨識收據'; sheet();
  try {
    const r = C.fixReceipt(await api.scan(d.blob), today()); if (!r.items.length) throw new Error('沒有讀到任何品項');
    r.items.forEach(i => { i.owner_id = me(); i.settled = false; }); if (!CATS.includes(r.category)) r.category = '購物'; if (!PAYS.includes(r.payment)) r.payment = '現金'; r.total = +r.total || C.receiptTotal(r); r.discount = +r.discount || 0; r.tax = +r.tax || 0; d.r = r;
  } catch (e) { d.fail = scanZh(e.message || ''); }
  d.busy = ''; if (U.d === d && dlg.open) sheet(); else if (d.r) toast('收據辨識好了', () => { U.sheet = 'scan'; U.d = d; sheet(); }, '打開');
}

/* ── 儲存 ── */
const SV = {
  async exp(d) {
    let p = null; const pic = async () => { if (d.blob) p = await keepPhoto(d.blob, 'receipts'); };
    if (locked(d)) { if (!d.blob || ro()) return; await pic(); const ok = await act(t => { t.exps.find(e => e.id === d.id).photo = p.url; }, '照片已加上'); if (ok) p.send(); return ok; }
    const amt = X.calc(d.amt); if (!amt) return fail(String(d.amt).trim() && amt == null ? '金額的算式不完整' : '請填金額'); if (!d.name.trim()) return fail('請填買了什麼'); if (!d.date) return fail('請選日期'); if (d.cur !== 'TWD' && !(+d.rate > 0)) return fail('匯率要大於 0');
    let custom; if (d.mode === 'custom') { custom = C.fillCustom(Math.abs(amt), d.custom || {}, T().members.map(m => m.id)); if (!custom) { U.open.exp = true; return fail('自訂分攤：' + customHint(d)); } } else if (!d.parts.length) return fail('請選擇分給誰');
    const tw = !d.id && !d.twin && X.twin(exps(), { ...d, amt }); if (tw) { d.twin = true; return fail(`${M(tw.created).n}同一天已經記了一筆一樣金額的「${tw.name}」。如果不是同一筆，再按一次儲存。`); }
    await pic(); const { blob, back, twin, pre, rf, ...x } = d, old = seen().exps.find(e => e.id === d.id), min = toMin(d.time);
    const e = C.priced({ ...x, amt, custom, name: d.name.trim(), store: d.store.trim(), note: d.note.trim(), id: d.id || uid('exp'), photo: p ? p.url : d.photo }); if (e.mode === 'equal' && e.parts.length === 1) e.mode = 'own';
    if (!old) { e.ord = min ?? nowMin(); e.manual = false; } else if (min != null && (d.time !== old.time || d.date !== old.date)) { e.ord = min; e.manual = false; }   // 時間有改才重新照時間排，手動排的位置不會無故跑掉
    U.days[e.date] = true; const ok = await act(t => { const i = t.exps.findIndex(y => y.id === e.id); i < 0 ? t.exps.push(e) : t.exps[i] = e; }, () => sync.online ? '已儲存' : '已存在手機，連線後自動上傳'); if (ok && p) p.send(); if (ok && !d.id) U.draft = null; return ok && !d.id && rf ? taxOpen(e) : ok;
  },
  async scan(d) {
    if (!d.r) return false; const r = d.r; if (!(+r.total > 0)) return fail('請填合計金額'); if (!r.date) return fail('請選日期'); if (!r.items.some(i => i.owner_id !== 'NONE')) return fail('所有品項都不列入，沒有可以儲存的內容');
    r.total = +r.total; const p = await keepPhoto(d.blob, 'receipts'), a = C.receiptExps(r, { me: me(), members: T().members, rate: T().rate, cur: T().cur, nowMin: nowMin(), id: () => uid('exp'), photo: p.url });
    U.days[r.date] = true; const ok = await act(t => { t.exps.push(...a); }, a.length > 1 ? `已分成 ${a.length} 筆存好` : '收據已儲存'); if (ok) p.send(); return ok && r.rf ? taxOpen(a[0]) : ok;
  },
  item(d) { if (!d.txt.trim()) return fail('請填要做什麼'); if (!C.canPlan(seen(), d.date)) return fail(`日期要在旅程期間內，最早到出發前 ${C.PRE} 天`); U.day = d.date;
    return act(t => { const from = t.days.find(x => x.items.some(i => i.id === d.id)), to = C.dayAt(t, d.date), old = from?.items.find(i => i.id === d.id), it = { ...old, id: d.id || uid('i'), ...pickF(d, 't', 'txt', 'sub', 'must', 'tr'), spot: putSpot(t, d) }; if (d.wish) { const w = t.wish.find(w => w.id === d.wish); if (w) upsert(t.poll, { id: 'poll:' + w.id, d: today(), to: d.date, t: w.t, by: w.by, v: t.vote.filter(v => v.w === w.id).map(v => pickF(v, 'by', 'v', 'say')) }); t.wish = t.wish.filter(w => w.id !== d.wish); t.vote = t.vote.filter(v => v.w !== d.wish); } if (old && from === to && old.t === it.t) to.items[to.items.indexOf(old)] = it; else { if (from) from.items = from.items.filter(i => i !== old); putItem(to, it); } }, '行程已儲存'); },
  day: d => act(t => { Object.assign(t.days.find(x => x.date === U.day), pickF(d, 'title', 'area', 'move'), { tips: d.tips.split('\n').map(x => x.trim()).filter(Boolean) }); }, '已更新'),
  flight(d) { if (!d.no.trim() && !d.from.trim()) return fail('請填班號或出發地'); return act(t => { upsert(t.flights, { id: d.id || uid('f'), ...pickF(d, 'air', 'no', 'date', 'from', 'ft', 'to', 'tt', 'note') }); t.flights.sort((a, b) => ((a.date || '9') + (a.ft || '')).localeCompare((b.date || '9') + (b.ft || ''))); }, '航班已儲存'); },
  hotel(d) { if (!d.sp.name?.trim()) { U.open.sp = true; return fail('請填地點名稱'); } if (!d.from || !(+d.n > 0)) return fail('請填入住日期和晚數'); return act(t => { upsert(t.hotels, { id: d.id || uid('h'), from: d.from, n: Math.round(+d.n), note: d.note.trim(), spot: putSpot(t, d) }); t.hotels.sort((a, b) => (a.from || '9').localeCompare(b.from || '9')); }, '住宿已儲存'); },
  todo(d) { if (!d.t.trim()) return fail('請填要做什麼'); return act(t => { const g = t.todo.find(x => x.id === d.g || x.items.some(i => i.id === d.id)); if (!g || !T().todo.some(x => x.id === g.id)) return fail('這個分類已經被刪除了'); upsert(g.items, { id: d.id || uid('t'), t: d.t.trim(), s: (d.s || '').trim(), who: d.who || '', due: d.due || '' }); }, '已儲存'); },
  todog(d) { if (!d.title.trim()) return fail('請填分類名稱'); return act(t => { const g = t.todo.find(x => x.id === d.id); g ? g.title = d.title.trim() : t.todo.push({ id: uid('g'), title: d.title.trim(), items: [] }); }, '已儲存'); },
  jp(d) { if (!d.jp.trim()) return fail('請填當地語言'); return act(t => { const a = own(t, 'jp', phrases()), x = pickF(d, 'when', 'jp', 'zh'); d.i === undefined ? a.push({ id: uid('j'), ...x }) : Object.assign(a[d.i], x); }, '已儲存'); },
  sos(d) { if (!d.n.trim() || !d.num.trim()) return fail('請填名稱和電話'); return act(t => { const a = own(t, 'sos', contacts()), x = pickF(d, 'n', 'num', 'p'); d.i === undefined ? a.push({ id: uid('c'), ...x }) : Object.assign(a[d.i], x); }, '已儲存'); },
  local(d) { if (!d.title.trim()) return fail('請填標題'); return act(t => upsert(t.local, { id: d.id || uid('l'), title: d.title.trim(), items: d.txt.split('\n').map(x => x.trim()).filter(Boolean).map(x => { const i = x.search(/[｜|]/); return i < 0 ? [x, ''] : [x.slice(0, i).trim(), x.slice(i + 1).trim()]; }) }), '已儲存'); },
  settle(d) { if (!d.from || !d.to || d.from === d.to) return fail('請選兩個不同的人'); if (!(+d.amt > 0)) return fail('請填金額'); if (!d.date) return fail('請選日期'); return act(t => { t.settles.push({ id: uid('st'), from: d.from, to: d.to, amt: +d.amt, date: d.date }); }, '已記下還款'); },
  async newTrip(d) {
    if (d.from === 'file' && !d.file) return fail('請先選擇行程檔'); if (!d.name.trim()) return fail('請填旅程名稱'); const bad = badDates(d); if (bad) return fail(bad); if (!(+d.rate > 0)) return fail('匯率要大於 0'); if (!d.me.trim()) return fail('請填你的名字');
    const id = uid('trip'), my = uid('mb'), src = d.from === 'copy' ? T() : d.from === 'file' ? C.build({ trip: { start_date: d.file.start, end_date: d.file.end, currency: d.file.currency }, doc: Object.fromEntries(d.file.docs.map(x => [x.id, x])) }) : null;
    const code = newCode();
    const p = d.blob ? await keepPhoto(d.blob, 'avatars') : null;
    await api.create({ trip: { id, name: d.name.trim(), start_date: d.start, end_date: d.end, budget: +d.budget || 0, rate: d.cur === 'TWD' ? 1 : +d.rate, currency: d.cur, invite_code: code, ...(d.from === 'file' && /^art\/[\w-]+\.svg$/.test(d.file.cover || '') ? { cover_photos: [new URL(d.file.cover, location).href] } : {}) },
      me: { id: my, name: d.me.trim(), emoji: d.emoji, avatar_url: p ? p.url : null }, others: d.from === 'copy' ? T().members.filter(m => m.id !== T().me).map(m => ({ id: uid('mb'), name: m.n, emoji: m.e, avatar_url: m.a || null })) : [], docs: src ? C.copyDocs(src, d.start, d.end, d.from === 'file') : [] });
    if (d.cur !== 'TWD') ls('tripCurrency_' + id, d.main === 'loc' ? d.cur : 'TWD');
    await openTrip(id); p?.send(); loadList(); location.hash = 'plan'; toast('旅程已建立'); return true;
  },
  tripEdit(d) {
    if (!d.name.trim()) return fail('請填旅程名稱'); const was = seen(), by = d.mv && d.start ? diffDay(was.start, d.start) : 0; if (by && d.end === was.end) d.end = addDay(was.end, by);   // 只改出發日時，回程跟著移
    const bad = badDates(d); if (bad) return fail(bad); if (d.cur !== 'TWD' && !(+d.rate > 0)) return fail('匯率要大於 0');
    const m = structuredClone(was); if (by) X.shift(m, by);
    const lost = m.days.find(x => (x.date < addDay(d.start, -C.PRE) || x.date > d.end) && x.items.length); if (lost) return fail(`${md(lost.date)} 還有行程，請先移走再縮短日期`);
    return act(t => { if (by) X.shift(t, by); Object.assign(t, { name: d.name.trim(), start: d.start, end: d.end, cur: d.cur, rate: d.cur === 'TWD' ? 1 : +d.rate, budget: +d.budget || 0 }); }, '已更新');
  },
  async join(d) {
    if (!d.trip) { const code = d.code.trim().toUpperCase(); if (!code) return fail('請輸入邀請碼'); const t = await api.preview(code); if (!t) return fail('找不到這個邀請碼'); Object.assign(d, { code, ...picked(t) }); sheet(); return false; }
    if (!d.pick) return fail('請選你是哪一位'); const isNew = d.pick === 'new'; if (isNew && !d.name.trim()) return fail('請填你的名字'); const id = isNew ? uid('mb') : d.pick;
    await api.join(d.code, id); const p = isNew && d.blob ? await keepPhoto(d.blob, 'avatars') : null; if (isNew) await api.addMember(d.trip.id, { id, name: d.name.trim(), emoji: d.emoji, avatar_url: p ? p.url : null });
    ls('invite', null); U.inv = null; await openTrip(d.trip.id); U.going = false; p?.send(); loadList(); location.hash = 'today'; toast('已加入 ' + d.trip.name); return true;
  },
  async mem(d) { if (!d.n.trim()) return fail('請填名字'); let p = null; if (d.blob) p = await keepPhoto(d.blob, 'avatars'); const ok = await act(t => { const x = { id: d.id || uid('mb'), n: d.n.trim(), e: d.e, a: p ? p.url : d.a }; upsert(t.members, x); }, '已儲存'); if (ok && p) p.send(); return ok; },
  async crop(d) { const c = document.createElement('canvas'); c.width = c.height = 320; c.getContext('2d').drawImage($('#cv'), 0, 0, 320, 320); d.back[1].blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .85)); d.back[1].adj = d; sheet(...d.back); return false; },
  async pw(d) {
    if (!d.old) return fail('請填目前的密碼'); if (d.pw.length < 6) return fail('新密碼至少 6 個字'); if (d.pw !== d.pw2) return fail('兩次輸入的新密碼不一樣'); if (d.pw === d.old) return fail('新密碼不能和目前的一樣');
    const chk = await sb.auth.signInWithPassword({ email: user.email, password: d.old }); if (chk.error) return fail(/invalid login/i.test(chk.error.message) ? '目前的密碼不對' : authZh(chk.error.message));
    const { error } = await sb.auth.updateUser({ password: d.pw }); if (error) return fail(authZh(error.message)); toast('密碼已更新'); return true;
  },
  one(d) { const v = d.v.trim(); if (!v) return fail('請填內容'); return d.fn(v); },
  gset(d) { const name = d.name.trim(); if (!name) return fail('請填場次名稱'); const o = { name, mode: d.md, ru: Object.fromEntries(Object.entries(d.ru).filter(([, v]) => parseInt(v)).map(([k, v]) => [k, parseInt(v)])), goal: +d.goal || 0, stake: d.stake.trim() }, id = d.id || uid('g'); if (!d.id) { U.game = id; U.gf = ''; U.gt = 0; }
    return act(t => { if (d.id) { const g = t.games.find(g => g.id === id); if (!g) return false; return void Object.assign(g, o); } t.games.push({ id, date: today(), ...o, players: d.sel.map(k => { const m = M(k); return { id: uid('gp'), ref: k, n: m.n, e: m.e }; }), rounds: [] }); }, d.id ? '已更新' : '已建立 ' + name); },
  async packAdd(d) { const name = d.name.trim(); if (!name) return fail('請填項目名稱'); if (packGroups().some(g => g[1].some(i => i.name === name))) return fail('已經有這一項了'); await saveUpack({ ...upack, hiddenItems: upack.hiddenItems || [], customItems: [...(upack.customItems || []), { emoji: d.emoji.trim() || '📦', name, cat: d.cat }] }, '已新增'); return true; },
  gPl(d) { const n = d.name.trim(); if (!d.sel.length && !n) return fail('請選旅伴或填名字'); if (n && G().players.some(p => pn(p).n === n)) return fail('已經有同名的玩家'); return act(t => { const g = G(t); d.sel.forEach(id => { const m = M(id); g.players.push({ id: uid('gp'), ref: id, n: m.n, e: m.e }); }); if (n) g.players.push({ id: uid('gp'), n, e: '' }); }, `已加入 ${d.sel.length + (n ? 1 : 0)} 位玩家`); },
  async round(d) { let s = {}, x = {}; if (d.m) { const r = dealOf(d); if (r.bad) return fail(r.bad); s = r.s; x = { m: d.m, w: r.win || '', x: { ...d.ru }, f: Object.fromEntries(Object.entries(d.f).filter(([k, v]) => v && k.split(':')[0] in s)), c: Object.fromEntries(Object.keys(s).filter(id => (id !== d.win || d.m === 'sev') && DL.mode(d.m).u).map(id => [id, Math.max(0, parseInt(d.c[id]) || 0)])) }; } else { winSum(d); d.players.forEach(p => { if (!d.out[p.id]) s[p.id] = parseInt(d.s[p.id]) || 0; }); } if (Object.keys(s).length < 2) return fail('至少要有兩個人上場'); if (!T().games.some(x => x.id === d.g)) return fail('這個場次已經被刪除了'); if (!await act(t => { const g = t.games.find(x => x.id === d.g), r = g.rounds.find(x => x.id === d.id); r ? Object.assign(r, { s }, x) : g.rounds.push({ id: uid('r'), date: today(), s, ...x }); }, d.id ? '已更新' : '已記錄這一局')) return false; const g = T().games.find(x => x.id === d.g); U.gt = 0; if (d.id || g.end || !DL.full(g)) return true; await A.gEnd({ id: g.id }); return false; },
  sure: d => d.fn()
};
const badDates = d => !d.start || !d.end || d.end < d.start ? '回來的日期要在出發之後' : diffDay(d.start, d.end) > 365 ? '旅程最長一年' : '';

/* ── 動作 ── */
const step = fn => () => act(fn);
const A = {
  add() { if (!has()) return; if (ro()) return toast('旅程已封存，不能新增花費'); const dr = draftOf(); sheet('exp', dr ? { ...dr, back: true } : newExp()); },
  addFrom(b) { const it = T().days.flatMap(d => d.items).find(i => i.id === b.id), s = it.spot && T().spots[it.spot]; sheet('exp', newExp({ name: it.txt, pre: it.txt, store: s ? s.name : '', cat: /餐|麵|丼|市場|食/.test(it.txt) ? '餐飲' : /車|巴士|JR/.test(it.txt) ? '交通' : '門票' })); },
  exp(b) { const e = exps().find(x => x.id === b.id); e ? sheet('exp', structuredClone(e)) : toast('這筆已經被刪除了'); },
  curSwap() { const d = U.d, c = T().cur; if (c === 'TWD' && d.cur === 'TWD') return; d.cur = d.cur === 'TWD' ? c : 'TWD'; d.rate = d.cur === 'TWD' ? 1 : T().rate; sheet(); },
  photo: b => sheet('photo', { v: b.v }), photoDel() { U.d.blob = null; U.d.photo = U.d.a = ''; sheet(); }, cover: () => sheet('cover'), coverPick: () => $('#coverFile').click(),
  scanAgain: scan, scanManual() { const { blob } = U.d; sheet('exp', newExp({ blob })); },
  scanAll(b) { U.d.r.items.forEach(i => { i.owner_id = b.v === 'me' ? me() : b.v; i.settled = false; }); sheet(); },
  scanSplit(b) { const a = U.d.r.items, i = a[b.i], n = +b.n || 1; i.quantity -= n; a.splice(+b.i + 1, 0, { ...i, quantity: n }); sheet(); },
  scanItem(b) { const d = U.d, i = d.r.items[b.i]; sheet('one', { title: i ? '修改品項' : '新增品項', html: `<label class="f"><span>名稱</span><input data-f="nm" value="${esc(i?.name_zh || '')}"></label>`, nm: i?.name_zh || '', label: '單價', v: String(i?.price ?? ''), type: 'number', btn: '確定', fn() { const x = U.d; if (!x.nm.trim() || !(+x.v > 0)) return fail('請填名稱和金額'); d.r.total = +d.r.total || 0; if (i) { d.r.total += (+x.v - i.price) * i.quantity; Object.assign(i, { name_zh: x.nm.trim(), price: +x.v }); } else { d.r.items.push({ name_zh: x.nm.trim(), name_ja: '', price: +x.v, quantity: 1, owner_id: me(), settled: false }); d.r.total += +x.v; } d.r.mismatch = false; sheet('scan', d); return false; } }); },
  item(b) { const day = T().days.find(d => d.items.some(x => x.id === b.id)), i = day?.items.find(x => x.id === b.id), d = i ? { t: '', sub: '', tr: [], ...structuredClone(i), date: day.date } : { t: '', txt: '', sub: '', tr: [], date: U.day }; d.sp = spotOf(d); sheet('item', d); },
  async itemMove(b) { const id = U.d.id; await act(t => { const a = t.days.find(d => d.items.some(i => i.id === id)).items, i = a.findIndex(x => x.id === id), j = i + +b.n; if (j < 0 || j >= a.length) return false; const [x] = a.splice(i, 1); delete x.o; a.splice(j, 0, x); }, '順序已調整'); close(); render(); },
  dayEdit() { const d = T().days.find(x => x.date === U.day); sheet('day', { title: d.title, area: d.area, move: d.move, tips: d.tips.join('\n') }); },
  flight: b => sheet('flight', { air: '', no: '', date: T().start, from: '', ft: '', to: '', tt: '', note: '', ...T().flights.find(x => x.id === b.id) }),
  hotel(b) { const d = { from: T().start, n: 1, note: '', ...T().hotels.find(x => x.id === b.id) }; d.sp = spotOf(d); sheet('hotel', d); U.open.sp = true; sheet(); },
  todo: b => sheet('todo', { t: '', s: '', g: b.g, ...T().todo.flatMap(g => g.items).find(i => i.id === b.id) }), todog: b => sheet('todog', { title: '', ...pickF(T().todo.find(g => g.id === b.id) || { title: '' }, 'id', 'title') }),
  jp: b => sheet('jp', b.id === undefined ? { when: '', jp: '', zh: '' } : { when: '', zh: '', ...phrases()[b.id], i: +b.id }), sos: b => sheet('sos', b.id === undefined ? { n: '', num: '', p: '' } : { num: '', p: '', ...contacts()[b.id], i: +b.id }),
  local(b) { const g = T().local.find(x => x.id === b.id); sheet('local', { id: g?.id, title: g?.title || '', txt: g ? g.items.map(([a, c]) => c ? a + '｜' + c : a).join('\n') : '' }); },
  async del() {
    const id = U.d.id, i = U.d.i, no = a => a.filter(x => x.id !== id), F = { stamp: t => { t.stamp = no(t.stamp); }, wild: t => { t.wild = no(t.wild); }, tax: t => { t.tax = no(t.tax); }, wx: t => { t.wx = no(t.wx); }, cam: t => { t.cam = no(t.cam); }, wish: t => { t.wish = no(t.wish); t.vote = t.vote.filter(v => v.w !== id); }, diary: t => { t.diary = no(t.diary); }, cap: t => { t.cap = no(t.cap); }, bet: t => { t.bet = no(t.bet); t.pick = t.pick.filter(p => p.bet !== id); }, exp: t => { t.exps = no(t.exps); }, item: t => t.days.forEach(d => d.items = no(d.items)), flight: t => { t.flights = no(t.flights); }, hotel: t => { t.hotels = no(t.hotels); }, todo: t => t.todo.forEach(g => g.items = no(g.items)), todog: t => { t.todo = no(t.todo); }, local: t => { t.local = no(t.local); }, round: t => t.games.forEach(g => g.rounds = no(g.rounds)), jp: t => { own(t, 'jp', phrases()).splice(i, 1); }, sos: t => { own(t, 'sos', contacts()).splice(i, 1); } };
    if (U.sheet === 'mem') { const n = C.nets(T())[id] || 0, used = exps().some(e => e.by === id || e.parts.includes(id)) || T().settles.some(s => s.from === id || s.to === id); if (used) return fail(`${M(id).n}有帳目${Math.abs(n) > .5 ? '，還沒結清' : ''}，移除會讓分攤算錯，所以不能移除`); return sure('移除旅伴', `確定要移除「${M(id).n}」嗎？他的帳號會看不到這趟旅程。`, '移除', () => act(t => { t.members = no(t.members); }, '已移除')); }
    const f = F[U.sheet]; if (await act(f, '已刪除')) { close(); render(); }
  },
  settle(b) { const p = C.plan(C.nets(T()))[b.i]; if (p) act(t => { if (!C.plan(C.nets(t)).some(x => x.from === p.from && x.to === p.to && x.amt === p.amt)) return false; t.settles.push({ id: uid('st'), date: today(), ...p }); }, '已記下還款'); }, settleNew: () => sheet('settle', { from: me(), to: '', amt: '', date: today() }), unsettle: b => act(t => { t.settles = t.settles.filter(s => s.id !== b.id); }, '已刪除還款紀錄'),
  dayFold(b) { const o = dayOpen(b.v); U.days[b.v] = !o; if (U.sort === b.v) U.sort = null; render(); }, sort(b) { U.sort = U.sort === b.v ? null : b.v; render(); },
  packSet: b => act(t => { t.pack = { ...packDoc(t), [b.k]: b.v }; }, '', 1), packSkip: b => packMark(b.v, 'skip'), packEdit() { U.packEdit = !U.packEdit; render(); },
  packReset: () => act(t => { t.pack = { ...packDoc(t), st: {} }; }, '已清除全部勾選', 1), packAdd: () => sheet('packAdd', { name: '', emoji: '', cat: '自訂' }),
  packDel(b) { const c = upack.customItems || [], h = upack.hiddenItems || []; saveUpack(c.some(i => i.name === b.v) ? { customItems: c.filter(i => i.name !== b.v), hiddenItems: h } : { customItems: c, hiddenItems: [...h, b.v] }, '已刪除 ' + b.v); }, packRestore: () => saveUpack({ customItems: upack.customItems || [], hiddenItems: [] }, '預設項目都放回來了'),
  round(b) { const g = G(), r = g.rounds.find(x => x.id === b.id); if (g.players.length < 2) return toast('至少要有兩位玩家'); sheet('round', { id: r?.id, g: g.id, players: g.players, m: (r || { m: g.mode }).m || '', ru: { ...(r ? r.x : g.ru) }, f: { ...r?.f }, c: { ...r?.c }, s: { ...r?.s }, win: r?.w || '', out: r ? Object.fromEntries(g.players.filter(p => !(p.id in r.s)).map(p => [p.id, true])) : {} }); },
  gZero(b) { const c = U.d.c; c[b.id] = c[b.id] !== '' && +c[b.id] === 0 ? '' : 0; if (c[b.id] === '') delete U.d.f[b.id + ':last7']; sheet(); },
  gRun(b) { const k = b.id + ':run', n = ((+U.d.f[k] || 0) + 1) % 5; if (n) U.d.f[k] = n; else delete U.d.f[k]; sheet(); },
  gFlag(b) { const d = U.d, k = `${b.id}:${b.k}`, on = !d.f[k]; if (DL.rules(d.m).find(r => r.k === b.k)?.on === 'win') for (const p of d.players) delete d.f[`${p.id}:${b.k}`]; if (on) { d.f[k] = 1; if (b.k === 'last7') { d.c[b.id] = 0; delete d.f[b.id + ':cov']; } if (b.k === 'cov') for (const p of d.players) delete d.f[p.id + ':last7']; } else delete d.f[k]; sheet(); },
  gWin(b) { const d = U.d; d.win = d.win === b.id ? '' : b.id; delete d.out[b.id]; sheet(); }, gOut(b) { const d = U.d; d.out[b.id] ? delete d.out[b.id] : d.out[b.id] = true; if (d.win === b.id) d.win = ''; sheet(); }, gStep(b) { if (U.d.m) { const c = U.d.c; c[b.id] = Math.max(0, (parseInt(c[b.id]) || 0) + +b.n); return sheet(); } const s = U.d.s, v = parseInt(s[b.id]) || 0; s[b.id] = b.n === 'flip' ? -v || 0 : v + +b.n; sheet(); },
  gPick(b) { U.game = b.id; U.gf = ''; U.gt = 0; render(); }, gNew() { const p = T().games.at(-1); sheet('gset', { name: `第 ${T().games.length + 1} 場`, md: p?.mode || '', ru: { ...p?.ru }, goal: '', stake: '', sel: T().members.map(m => m.id) }); },
  gAt(b) { U.gt = +b.n; render(); }, gIdea() { const l = DL.STAKES.filter(x => x !== U.d.stake); U.d.stake = l[Math.floor(Math.random() * l.length)]; sheet(); },
  gFirst() { const l = G().players; if (l.length < 2) return toast('至少要有兩位玩家'); navigator.vibrate?.([20, 40, 60]); sheet('gFirst', { first: l[Math.floor(Math.random() * l.length)].id }); },
  async gEnd(b) { const id = b.id || G().id; if (await act(t => { const g = t.games.find(x => x.id === id); if (!g) return false; g.end = today(); }, '')) { navigator.vibrate?.([40, 60, 40, 60, 120]); sheet('gEnd', { g: id, fresh: true }); render(); } }, gShow: () => sheet('gEnd', { g: G().id }), gOpen: () => act(t => { const g = G(t); g.end = ''; if (DL.full(g)) g.goal = 0; }, '可以繼續記了'),
  async gAgain() { const o = T().games.find(g => g.id === U.d?.g && U.sheet === 'gEnd') || G(), id = uid('g'), name = `第 ${T().games.length + 1} 場`; if (await act(t => { t.games.push({ id, name, date: today(), mode: o.mode, ru: { ...o.ru }, goal: o.goal, stake: o.stake, players: o.players.map(p => ({ ...p })), rounds: [] }); }, '已建立 ' + name)) { Object.assign(U, { game: id, gf: '', gt: 0 }); close(); render(1); } },
  gRen() { const g = G(); sheet('gset', { id: g.id, name: g.name, md: g.mode || '', ru: { ...g.ru }, goal: g.goal ? String(g.goal) : '', stake: g.stake || '' }); }, gDel() { const g = G(); U.game = null; act(t => { t.games = t.games.filter(x => x.id !== g.id); }, '已刪除 ' + g.name); }, gReset: () => act(t => { G(t).rounds = []; }, '分數已歸零，玩家保留'),
  gPl() { const has = G().players.map(p => p.ref); sheet('gPl', { can: T().members.filter(m => !has.includes(m.id)), sel: [], name: '' }); },
  gPlDel(b) { const n = pn(G().players.find(p => p.id === b.id)).n; act(t => { const g = G(t); g.players = g.players.filter(x => x.id !== b.id); g.rounds.forEach(r => { delete r.s[b.id]; if (r.c) { r.c = { ...r.c }; delete r.c[b.id]; } }); g.rounds = g.rounds.filter(r => Object.keys(r.s).length); }, `已移除 ${n} 和對應的分數`); },
  async gImport() { const old = oldGames(); if (await act(t => old.forEach(({ isNew, ...g }) => { const x = t.games.find(y => y.id === g.id); if (x) { g.players.forEach(p => { if (!x.players.some(y => y.id === p.id)) x.players.push(p); }); x.rounds.push(...g.rounds); } else if (isNew) t.games.push(g); }), '舊版牌局已帶入')) ls('bt_game', null); },
  show: b => sheet('show', b), speak(b) { const u = new SpeechSynthesisUtterance(b.v); u.lang = SPEAK[T().cur]; u.rate = .9; u.onerror = e => { if (!/cancel|interrupt/.test(e.error)) toast('這支手機沒辦法唸，請直接給對方看'); }; speechSynthesis.cancel(); speechSynthesis.speak(u); },
  driver(b) { const s = T().spots[b.k]; sheet('show', { x: s.addr, y: s.name }); }, memShow: b => sheet('memShow', { id: b.id }), mem: b => sheet('mem', { n: '', e: EMOJIS[T().members.length % EMOJIS.length], a: '', ...T().members.find(m => m.id === b.id) }),
  async setMe() { const id = U.d.id; try { await api.setMe(T().id, id); await sync.sync(); close(); toast('之後會用「' + M(id).n + '」的身分記帳'); render(); } catch (e) { fail('需要網路：' + zh(e.message)); } },
  tripEdit() { const { name, start, end, rate, budget, cur } = T(); sheet('tripEdit', { name, start, end, rate, budget, cur }); }, archive() { const v = !T().archived; if (!v) return act(t => { t.archived = false; }, '已解除封存', 1); sure('封存旅程', '封存後只能查看，帳目和行程都會保留，之後可以解除。', '封存', () => act(t => { t.archived = true; }, '旅程已封存', 1)); },
  leave: () => sure('從我的清單移除', '只會從你的帳號移除，旅程和帳目都還在，之後可以用邀請碼重新加入。', '移除', async () => { if (!navigator.onLine) return fail('需要網路才能移除'); await sync.sync(); if (sync.pending()) return fail('還有修改沒上傳，請先連線同步'); const id = sync.id; await api.leave(id); await store.del('b:' + id); unwatch?.(); sync.id = null; sync.base = null; await store.del('cur'); await loadList(); location.hash = 'trips'; return true; }),
  export() { const t = T(), docs = C.copyDocs(t, t.start, t.end, 1), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ v: 1, name: t.name, start: t.start, end: t.end, currency: t.cur, rate: t.rate, budget: t.budget, docs })], { type: 'application/json' })); a.download = t.name.replace(/[\\/:*?"<>|]/g, '') + '.json'; a.click(); toast('行程檔不含帳目，可以拿來建立下一趟旅程'); },
  share: () => navigator.share({ title: T().name, text: `一起加入「${T().name}」，點開連結、選自己是誰就能加入，不用註冊：\n${link()}` }).catch(() => {}),
  goSplit() { U.money = 'split'; location.hash = 'money'; }, invite: () => navigator.share ? A.share() : A.copy({ v: link(), m: '邀請連結已複製，貼到 LINE 給旅伴' }),
  trips() { location.hash = 'trips'; loadList(); }, async pick(b) { await openTrip(b.id); location.hash = 'today'; render(1); }, reload: () => loadList(), renew: () => location.reload(),
  async verChk() { VER.busy = true; render(); const r = await askSw('check', 30000); VER.busy = false; render(); if (r === 'same') toast('已經是最新版'); else if (r !== 'new') toast('檢查不到，請確認網路後再試一次'); },
  newTrip() { if (!navigator.onLine) return toast('建立旅程需要網路'); const s = addDay(today(), 30); sheet('newTrip', { from: '', name: '', start: s, end: addDay(s, 4), cur: 'JPY', rate: CUR.JPY[2], main: 'TWD', budget: '', me: has() ? M(me()).n : '', emoji: has() && EMOJIS.includes(M(me()).e) ? M(me()).e : EMOJIS[0] }); }, join: () => navigator.onLine ? sheet('join', { code: '' }) : toast('加入旅程需要網路'),
  authMode(b) { U.auth = b.v; render(); }, async guest() { const { error } = await sb.auth.signInAnonymously(); if (error) authMsg(authZh(error.message)); else if (!ls('invite')) setTimeout(() => sheet('join', { code: '' }), 400); },
  zoomBy: b => setZoom(U.d.z * 1.12 ** +b.n), zoomTo(b) { U.d.x = U.d.y = 0; setZoom(+b.n); }, reCrop() { const d = U.d; sheet('crop', { ...d.adj, back: [U.sheet, d] }); drawCrop(); },
  reJoin() { ls('invite', U.inv); invited(); }, invBack() { if (U.going.trip) ls('invite', null); return backHome(); }, async haveAcct() { ls('invite', U.d.code); unwatch?.(); await quiet(); await store.clear(); await sb.auth.signOut({ scope: 'local' }); },
  pw: () => navigator.onLine ? sheet('pw', { old: '', pw: '', pw2: '' }) : toast('修改密碼需要網路'),
  upgrade: () => sheet('one', { title: '改成正式帳號', html: '<label class="f"><span>信箱</span><input data-f="mail" type="email" autocomplete="email"></label>', mail: '', label: '密碼（至少 6 個字）', v: '', type: 'password', x: 'autocomplete="new-password"', btn: '設定', async fn(v) { if (!U.d.mail.trim() || v.length < 6) return fail('請填信箱，密碼至少 6 個字'); const { data, error } = await sb.auth.updateUser({ email: U.d.mail.trim(), password: v }); if (error) return fail(authZh(error.message)); if (data.user.new_email) { toast('已寄出確認信，點了信裡的連結就完成'); return true; }
    await sb.auth.refreshSession().catch(() => {}); user = data.user; render(); toast('已改成正式帳號，以後用這組信箱和密碼登入'); return true; } }),
  logout() { const n = sync.pending(); sure('登出', n ? `還有 ${n} 項修改沒有上傳，登出會不見。請先連上網路再登出。` : guest() ? '免註冊的身分登出後就找不回來，要請旅伴再傳一次邀請連結。' : '手機裡的離線資料會清除，重新登入就會再下載。票券夾只存在這支手機，登出就不見了。', n ? '仍要登出' : '登出', async () => { unwatch?.(); await quiet(); await store.clear(); await sb.auth.signOut({ scope: 'local' }); return true; }); },
  net: () => sheet('net'), async retry() { close(); await sync.retry(); toast(sync.failed.length ? '仍然沒有存進去' : '都存進去了'); }, async discard() { await sync.discard(); close(); toast('已放棄'); }, async syncNow() { close(); await sync.sync(); if (tip.hidden) toast(sync.online ? '已同步' : '連不上網路'); },
  close: leave, undo() { const f = U.undo; tip.hidden = true; f?.(); }, async copy(b) { try { await navigator.clipboard.writeText(b.v); toast(b.m || '已複製 ' + b.v); } catch { toast('無法自動複製，請長按文字：' + b.v); } },
  ui(b) { if (b.k === 'main') ls('tripCurrency_' + T().id, b.v); else if (b.k === 'theme') { ls('theme', b.v); setTheme(); } else U[b.k] = b.v; if (b.k === 'by') U.sort = null; render(); },
  set(b) {
    const d = U.sheet === 'scan' ? U.d.r : U.d, flip = (a, v) => a.includes(v) ? a.filter(x => x !== v) : [...a, v];
    if (b.k === 'parts') d.parts = d.mode === 'own' ? [b.v] : flip(d.parts, b.v); else if (b.k === 'sel' || b.k === 'tr') d[b.k] = flip(d[b.k], b.v); else if (['must', 'rf', 'reg', 'cus', 'off', 'used'].includes(b.k)) d[b.k] = !d[b.k]; else if (b.k.startsWith('ru.')) d.ru[b.k.slice(3)] = +b.v;
    else if (b.k === 'mode') { d.mode = b.v; d.parts = b.v === 'own' ? [d.by === X.FUND ? me() : d.by] : T().members.map(m => m.id); if (b.v === 'custom') d.custom = {}; }
    else { if (b.k === 'cur' && d.cur !== b.v) d.rate = CUR[b.v][2]; d[b.k] = b.v; } sheet();
  }
};
const packMark = (k, v) => act(t => { const p = packDoc(t), st = { ...p.st }; if (st[k] === v) delete st[k]; else st[k] = v; t.pack = { ...p, st }; }, '', 1);

/* ── 行程頁左右滑換天：內容跟著手指，放開才換 ── */
let sw = null; const swOff = () => { sw = null; $('#app').classList.remove('drag'); }, dayBy = n => { const l = T().days; return l[l.findIndex(d => d.date === U.day) + n]?.date; };
document.addEventListener('touchstart', e => {
  swOff(); const t = e.touches[0]; if (e.touches.length > 1 || !user || !has() || view() !== 'plan' || U.plan !== 'days' || dlg.open || dragging || !e.target.closest('#app') || e.target.closest('.days,.scroll,input,textarea,select')) return;
  if (t.clientX > 24 && t.clientX < innerWidth - 24) sw = { x: t.clientX, y: t.clientY, at: performance.now(), on: false };   // 最邊邊留給手機的「返回」手勢
}, { passive: true });
document.addEventListener('touchmove', e => {
  if (!sw) return; if (e.touches.length > 1) return swOff(); const dx = e.touches[0].clientX - sw.x, dy = e.touches[0].clientY - sw.y;
  if (!sw.on) { if (Math.hypot(dx, dy) < 10) return; if (Math.abs(dx) < 1.5 * Math.abs(dy)) return swOff(); sw.on = true; }
  if (!calm()) { $('#app').style.setProperty('--dx', dx * (dayBy(dx < 0 ? 1 : -1) ? .7 : .2) + 'px'); $('#app').classList.add('drag'); }   // 沒有下一天了就拉不太動
}, { passive: true });
document.addEventListener('touchend', e => { if (!sw) return; const c = e.changedTouches[0], n = sw.on ? X.swipe(c.clientX - sw.x, c.clientY - sw.y, performance.now() - sw.at) : 0, d = n && dayBy(n); swOff(); if (d) { U.day = d; render(1); } }); document.addEventListener('touchcancel', swOff);

/* ── 拖曳排序：拖的時候只用位移，放開才真的改順序 ── */
document.addEventListener('pointerdown', ev => {
  const row = ev.target.closest('.sorting'); if (!row || ev.button) return; ev.preventDefault();
  const rows = [...row.parentElement.querySelectorAll('.sorting')], box = rows.map(r => { const b = r.getBoundingClientRect(); return { top: b.top + scrollY, h: b.height }; }), from = rows.indexOf(row), y0 = ev.clientY + scrollY; let to = from, y = ev.clientY, raf; dragging = true; row.classList.add('drag'); document.body.style.userSelect = document.body.style.webkitUserSelect = 'none';
  const paint = () => { const dy = y + scrollY - y0, mid = box[from].top + box[from].h / 2 + dy; to = from; rows.forEach((r, i) => { if (i === from) return; const m = box[i].top + box[i].h / 2; let s = 0; if (i > from && mid > m) { s = -box[from].h; to = Math.max(to, i); } if (i < from && mid < m) { s = box[from].h; to = Math.min(to, i); } r.style.transform = s ? `translateY(${s}px)` : ''; }); row.style.transform = `translateY(${dy}px)`; };
  const auto = () => { const e = y < 110 ? -9 : y > innerHeight - 110 ? 9 : 0; if (e) { scrollBy(0, e); paint(); } raf = requestAnimationFrame(auto); };
  const mv = e => { e.preventDefault(); y = e.clientY; paint(); }, end = async e => {
    removeEventListener('pointermove', mv, true); removeEventListener('pointerup', end, true); removeEventListener('pointercancel', end, true); cancelAnimationFrame(raf); document.body.style.userSelect = document.body.style.webkitUserSelect = ''; dragging = false; lastHtml = '';
    if (e.type === 'pointerup' && to !== from) { const ids = rows.map(r => r.dataset.id), [id] = ids.splice(from, 1); ids.splice(to, 0, id); await saveOrder(ids, id); } render();
  };
  addEventListener('pointermove', mv, { capture: true, passive: false }); addEventListener('pointerup', end, true); addEventListener('pointercancel', end, true); auto();
});
function saveOrder(ids, id) {   // 用同一天的前後鄰居，換算成「那一天全部花費」裡的位置
  const e = exps().find(x => x.id === id), same = k => exps().find(x => x.id === k)?.date === e.date, p = ids.indexOf(id); if (![ids[p - 1], ids[p + 1]].some(k => k && same(k))) return toast('只能在同一天的花費之間調整順序');
  const day = ids.filter(same), k = day.indexOf(id); return act(t => { const l = t.exps.filter(x => x.date === e.date).sort(C.byOrder), m = l.splice(l.findIndex(x => x.id === id), 1)[0], at = k ? l.findIndex(x => x.id === day[k - 1]) + 1 : l.findIndex(x => x.id === day[1]); l.splice(at, 0, m); C.reorder(l, id, 'ord'); m.manual = true; }, '順序已調整');
}

/* ── 事件 ── */
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) { if (b.disabled) return; e.preventDefault(); if (!dlg.open) document.activeElement?.blur(); A[b.dataset.a]({ ...b.dataset }); } else if (e.target === dlg && !['exp', 'scan', 'newTrip', 'item', 'crop'].includes(U.sheet)) close(); });
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[role=button][data-a]')) { e.preventDefault(); e.target.click(); } });
document.addEventListener('submit', async e => {
  e.preventDefault(); if (e.target.id === 'authForm') return login(); if (e.target.id === 'pinForm') return pinFind(); if (e.target.id !== 'form' || U.busy) return;
  const k = U.sheet, b = e.target.querySelector('.foot .main'); U.busy = true; U.seen = SEEN.get(U.d); if (b) b.disabled = true; $('#err').innerHTML = '';
  try { const r = await SV[k]?.(U.d); if (r) { if (dlg.open && U.sheet === k) close(); render(); } } catch (x) { fail('沒有完成：' + authZh(zh(x.message))); } finally { U.busy = false; U.seen = null; if (b?.isConnected) b.disabled = false; }
});
async function login() {
  const email = $('#a-email').value.trim(), password = $('#a-pw')?.value || '', m = U.auth; if (!email || (m !== 'forgot' && !password)) return authMsg('請填信箱' + (m === 'forgot' ? '' : '和密碼')); if (m === 'up' && password.length < 6) return authMsg('密碼至少 6 個字');
  const b = $('#authForm .main'); b.disabled = true;
  try {
    const r = m === 'in' ? await sb.auth.signInWithPassword({ email, password }) : m === 'up' ? await sb.auth.signUp({ email, password }) : await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    if (r.error) authMsg(authZh(r.error.message)); else if (m === 'forgot') authMsg('重設密碼的信已寄出，請檢查信箱', 1); else if (m === 'up' && !r.data.session) authMsg('確認信已寄出，點了信裡的連結後再登入', 1);
  } catch (x) { authMsg(authZh(x.message)); } if (b.isConnected) b.disabled = false;
}
document.addEventListener('input', e => {
  const t = e.target; if (t.id === 'pq') { U.pq = t.value; return; } if (t.id === 'q') { U.q = t.value; $('#list').innerHTML = expList(); return; } if (t.id === 'tq') { U.tq = t.value; const x = document.createElement('div'); x.innerHTML = V.trips(); $('#tl').innerHTML = x.querySelector('#tl').innerHTML; return; } if (t.id === 'fq') { U.fq = t.value; $('#fl').innerHTML = findList(); return; } if (t.id === 'cA' || t.id === 'cB') { const v = X.calc(t.value), r = T().rate, o = $(t.id === 'cA' ? '#cB' : '#cA'); o.value = v == null ? '' : t.id === 'cA' ? Math.round(v * r) : +(v / r).toFixed(['JPY', 'KRW'].includes(T().cur) ? 0 : 2); return; } if (t.id === 'zoom') return setZoom(+t.value);
  if (!t.dataset.f) return; $('#err').innerHTML = ''; const f = t.dataset.f, i = f.indexOf('.'), o = U.sheet === 'scan' ? U.d.r : U.d; if (i > 0) (o[f.slice(0, i)] ??= {})[f.slice(i + 1)] = t.value; else o[f] = t.value;
  if (U.sheet === 'taxCalc') $('#tcalc').innerHTML = calcRows(U.d); if (U.sheet === 'tax' && $('#tgs')) $('#tgs').textContent = taxGs(U.d);
  if (U.sheet === 'round' && U.d.m) { $('#gsum').innerHTML = dealSum(U.d); if (U.d.m === 'sev') { const w = dealOf(U.d).win; dlg.querySelectorAll('.gr').forEach(e => { e.classList.toggle('win', e.dataset.p === w); e.querySelector('[data-a=gZero]')?.setAttribute('aria-pressed', /^0+$/.test(U.d.c[e.dataset.p] ?? '')); }); } } else if (U.sheet === 'round') { const n = winSum(U.d), w = U.d.win && document.getElementById('f-s-' + U.d.win); if (w) w.value = U.d.s[U.d.win]; $('#gsum').className = n ? 'neg' : 'pos'; $('#gsum').textContent = sumTxt(n); }
  if (U.sheet === 'say') { if (f === 'txt') hear(); $('#saySum').innerHTML = saySum(); } if (U.sheet === 'exp') { $('#conv').textContent = conv(U.d); if ($('#cst')) $('#cst').textContent = customHint(U.d); } if (f === 'total') $('#scanSum').textContent = CUR[T().cur][1] + C.receiptTotal({ ...o, total: +o.total }).toLocaleString();
});
document.addEventListener('change', async e => {
  const t = e.target, s = t.dataset; if (s.ck) act(x => { const i = x.todo.flatMap(g => g.items).find(y => y.id === s.ck); if (!i) return false; i.done = t.checked; }); else if (s.pk) packMark(s.pk, 'check'); else if (s.mv !== undefined) U.d.mv = t.checked; else if (s.water !== undefined) A.packSet({ k: 'water', v: t.checked });
  else if (s.cut) A.scanSplit({ i: s.cut, n: t.value }); else if (s.own) { Object.assign(U.d.r.items[s.own], { owner_id: t.value, settled: false }); sheet(); } else if (s.paid) U.d.r.items[s.paid].settled = t.checked; else if (s.pick) { U.d.spot = t.value; U.d.sp = spotOf(U.d); U.open.sp = true; sheet(); }
  else if (s.file) gotFile(t);
});
const gotFile = async t => { const f = t.files[0]; if (!f) return; t.value = ''; try { await FILES[t.dataset.file](f, t.dataset); } catch (x) { toast('這個檔案讀不出來：' + x.message); } };
document.addEventListener('click', e => { const t = e.target; if (t.matches('input[data-file]')) t.onchange = () => { if (!t.isConnected) gotFile(t); }; }, true);   // 開相機的時候畫面剛好更新，原本的按鈕被換掉了，照片還是要收
document.addEventListener('toggle', e => { const k = e.target.dataset?.open; if (k) U.open[k] = e.target.open; }, true);
// 裁切頭像：一指移動、兩指放大
const pts = new Map(); document.addEventListener('pointerdown', e => { if (e.target.id === 'cv') { pts.set(e.pointerId, [e.clientX, e.clientY]); e.preventDefault(); } });
document.addEventListener('pointermove', e => {
  const o = pts.get(e.pointerId), d = U.d; if (!o || U.sheet !== 'crop') return; const n = [e.clientX, e.clientY], s = 480 / $('#cv').clientWidth, far = p => { const [q] = [...pts].filter(x => x[0] !== e.pointerId).map(x => x[1]); return Math.hypot(p[0] - q[0], p[1] - q[1]) || 1; };
  if (pts.size > 1) setZoom(d.z * far(n) / far(o)); else { d.x += (n[0] - o[0]) * s; d.y += (n[1] - o[1]) * s; }
  pts.set(e.pointerId, n); drawCrop();
}); for (const k of ['pointerup', 'pointercancel']) document.addEventListener(k, e => pts.delete(e.pointerId));
// 電腦上可以把收據照片拖進「記一筆」
document.addEventListener('dragover', e => { if (U.sheet === 'exp') e.preventDefault(); }); document.addEventListener('drop', async e => { if (U.sheet !== 'exp') return; e.preventDefault(); const f = [...e.dataTransfer.files].find(x => x.type.startsWith('image/')); if (f && !U.d.id) try { await FILES.scan(f); } catch (x) { toast('這個檔案讀不出來：' + x.message); } });
addEventListener('hashchange', () => { if (grab()) { if (user) invited(); else direct(); return; } if (dlg.open) { keepDraft(); close(); } U.sort = null; if (view() === 'game') loadOldGame(); if (view() === 'trips') loadList(); if (view() === 'ticket') loadTickets(); if (has() && view() !== 'today') buzzDone(buzzes().filter(x => x.go === view())); render(1); if (view() === 'drive') { HERE.try = 0; playTick(); } });
document.addEventListener('error', e => { if (e.target.tagName === 'IMG' && !e.target.closest('#dlg')) e.target.replaceWith(Object.assign(document.createElement('small'), { textContent: e.target.dataset.err || '照片' })); }, true);
addEventListener('unhandledrejection', e => { console.error(e.reason); toast('發生問題：' + (e.reason?.message || e.reason)); });

/* ── 分享與下載 ── */
const cleanName = s => s.replace(/[\\/:*?"<>|\n]/g, '') || '旅程';
function download(name, data, type) { const a = document.createElement('a'), u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type })); a.href = u; a.download = cleanName(name); a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
async function sendText(text) { if (navigator.share) try { return await navigator.share({ text }); } catch (e) { if (e.name === 'AbortError') return; } await A.copy({ v: text, m: '文字已複製，貼到 LINE 就能傳' }); }

/* ── 天氣（地點由使用者選一次，存在旅程裡大家共用） ── */
const WX = {}, wxKey = p => ['wx', T().id, T().start, T().end, p.area || '', p.lat, p.lon].join(':');   // 旅程、日期或地點換了，就不能用舊的天氣
const wxAt = area => T().wx.find(x => (x.area || '') === area);   // 空白的欄位存檔時會省略
// 沒設定天氣地點時，用那個地區代表景點的座標（只取到約一公里）
const wxAuto = area => { const s = G2.heart(T(), area); return s && { area, n: area || s.name, lat: +s.p[0].toFixed(2), lon: +s.p[1].toFixed(2) }; };
const wxFor = area => wxAt(area) || wxAuto(area), wxList = t => [...t.wx, ...[...new Set(t.days.map(d => d.area || ''))].filter(a => !wxAt(a)).map(wxAuto).filter(Boolean)];
const fresh = c => c?.cur != null && Date.now() - c.at < 4 * 3600e3;   // 四小時內查的才算「現在」
function wxLine(date, at) {
  if (date < today()) return ''; const area = at ?? (T().days.find(d => d.date === date)?.area || ''), p = wxFor(area), btn = (t, a = 'nowAt') => `<p style="margin-top:8px"><button class="btn sm" data-a="${a}" data-v="${esc(area)}">${t}</button></p>`; if (!p) return ro() ? '' : btn('看這天的天氣', 'wx');
  const c = WX[wxKey(p)], w = c?.d?.[date]; if (!w) return btn(esc(p.n) + '：還沒有天氣資料'); const t = n => String(Math.round(n)).replace('-', '−') + '°';
  if (date === today() && fresh(c) && c.now) { const n = c.now, [e, s] = X.sky(c.cur), more = [PL.feels(n.feel), ...X.snowText(n, w.s), ...(w.p == null ? [] : [`降水 ${w.p}%`])].filter(Boolean); return `<button class="wxnow num" data-a="nowAt" data-v="${esc(area)}"><span><b>${t(n.t)}</b><span class="g">${e} ${s}<small>${esc(p.n)}${n.feel == null ? '' : `・<span>體感 ${t(n.feel)}</span>`}</small></span><small class="r">最高 ${t(w.hi)}<br>最低 ${t(w.lo)}</small></span>${more.length ? `<span class="more">${more.map(x => `<span>${x}</span>`).join('')}</span>` : ''}</button>`; }
  const [e, s] = X.sky(w.c);
  return btn(`${w.y ? '去年同日 ' : ''}${e} ${s}　${t(w.hi)} / ${t(w.lo)}${w.p == null ? '' : `　降水 ${w.p}%`}`);
}
// 那天最後一站的日出日落，用當地時間顯示；不知道當地時差時只算今天（手機的時間就是當地時間）
function sunSpot(date) {
  const t = T(), i = t.days.findIndex(d => d.date === date); let w = wxFor(t.days[i]?.area || ''), p = i < 0 ? null : G2.stops(t, i).at(-1)?.p || (w && [w.lat, w.lon]), n = '';
  if (!p && date < t.start) { w = wxFor(nowArea()); if (w) { p = [w.lat, w.lon]; n = w.area || w.n; } } return p ? { p, w, n } : null;   // 還沒出發：看目的地的，並寫明是哪裡
}
function sunOf(date) {
  const o = sunSpot(date); if (!o) return null; const { p, w, n } = o, s = SC.sunTimes(date, ...p), tz = (w && WX[wxKey(w)]?.tz) ?? (date === today() && !n ? -60 * new Date().getTimezoneOffset() : null); return s && tz != null ? { ...s, n, next: SC.sunTimes(C.addDay(date, 1), ...p)?.rise, at: d => new Date(+d + tz * 1000).toISOString().slice(11, 16) } : null;
}
const sunLine = date => { const s = sunOf(date); return s ? `<p class="soft num" style="margin-top:8px">日出 ${s.at(s.rise)}・日落 ${s.at(s.set)}</p>` : ''; };
function sunCard(date) {
  const s = sunOf(date); if (!s) return ''; const now = Date.now(), up = (s.rise - now) / 6e4, left = (s.set - now) / 6e4, k = Math.max(0, Math.min(1, (now - s.rise) / (s.set - s.rise))), soon = left > 0 && left <= 60;
  const [open, end] = ownCover(T().covers?.[0]) ? ['<div', '</div>'] : ['<button data-a="sunPlay"', '</button>'], say = up > 0 ? '離日出還有 ' + X.span(up) : left > 0 ? `${soon ? '快天黑了，' : ''}離日落還有 ${X.span(left)}` : s.next ? `明天 ${s.at(s.next)} 日出` : '';
  return `${open} class="sunset num${soon ? ' soon' : ''}"><span class="ends"><span><small>日出</small> <b>${s.at(s.rise)}</b></span><svg viewBox="0 0 104 44" aria-hidden="true"><path d="M8 38Q52-14 96 38" fill="none" stroke="var(--ink)" stroke-width="2" stroke-dasharray="3 5" stroke-linecap="round"/><path d="M2 38H102" stroke="var(--ink)" stroke-width="2.5" stroke-linecap="round"/>${up > 0 || left <= 0 ? '<path d="M56 8a10 10 0 1 0 5 15A9 9 0 0 1 56 8z" fill="#FBE7A8" stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round"/>' : `<circle cx="${(8 + 88 * k).toFixed(1)}" cy="${(38 - 104 * k * (1 - k)).toFixed(1)}" r="8" fill="${soon ? '#F0805F' : '#F6D27A'}" stroke="var(--ink)" stroke-width="2.5"/>`}</svg><span><small>日落</small> <b>${s.at(s.set)}</b></span></span><span class="say">${s.n ? `${esc(s.n)}當地時間・` : ''}${say}</span>${end === '</button>' ? '<small class="go">▶ 看太陽走一遍</small>' : ''}${end}`;
}
function eveCard(t, date, up, next = '') {   // next：今天都結束時，把「明天第一站」整塊併進來
  const e = X.eve(t, date, nowMin(), up); if (!e) return ''; const d = e.day, p = wxFor(d.area || ''), w = p && WX[wxKey(p)]?.d?.[d.date], deg = n => String(Math.round(n)).replace('-', '−') + '°', row = (i, x, c = '') => `<div class="evr ${c}"><i aria-hidden="true">${i}</i><div class="g">${x}</div></div>`, name = h => esc(t.spots[h.spot]?.name || '住宿');
  const list = e.first.filter(i => !next || i !== up.item), warn = X.snowDrive(w, e.drive), sky = w && X.sky(w.c);
  return `<section class="card eve"><div class="evh"><p>${next ? '今天辛苦了！' : ''}明天 ${md(d.date)}（${wd(d.date)}）${d.area ? '・' + esc(d.area) : ''}</p><h3>${esc(d.title || '還沒有標題')}</h3><svg viewBox="0 0 56 56" aria-hidden="true"><path d="M38 8a20 20 0 1 0 10 30A17 17 0 0 1 38 8z" fill="#FBE7A8"/><circle cx="8" cy="12" r="1.8" fill="#FFF3CF"/><circle cx="50" cy="20" r="2.2" fill="#FFF3CF"/><circle cx="6" cy="46" r="1.4" fill="#FFF3CF"/></svg></div><div class="pad">
    ${warn ? row('⚠️', '明天' + warn, 'warn') : ''}${w ? row(sky[0], `${w.y ? '去年同日 ' : ''}${sky[1]}　<span class="num">${deg(w.hi)} / ${deg(w.lo)}</span>${Math.round(w.s || 0) ? `<small>新雪 ${Math.round(w.s)} 公分</small>` : ''}`) : ''}
    ${e.way ? row(e.drive ? '🚗' : '🧭', esc(e.way)) : ''}${d.risks?.length ? row('🚧', `路況風險 ${d.risks.length} 項，備案寫在明天的行程裡`) : ''}${e.out ? row('🧳', '明天退房，今晚先收行李' + (e.stay ? `<small>明晚住 ${name(e.stay)}</small>` : '')) : e.stay ? row('🛏️', '明晚住 ' + name(e.stay)) : ''}
    ${list.map(i => row('📍', `<span class="num">${esc(i.t || '未定')}</span>　${esc(i.txt)}`)).join('')}<button class="btn sm" data-a="goDay" data-v="${d.date}" style="margin-top:10px">看明天行程</button></div>${next}</section>`;
}
const getJson = async u => { const r = await fetch(u, { signal: AbortSignal.timeout?.(12000) }); if (!r.ok) throw new Error('查不到'); return r.json(); };
// 日本有積雪測站的地方，積雪改用氣象廳實測；附近沒有測站或查不到，就留著推估的
async function realSnow(p) {
  let s = await store.get('jma'); if (!s || Date.now() - s.at > 30 * 864e5) { s = { at: Date.now(), list: X.snowSites(await getJson(EXT.jma + 'const/amedastable.json')) }; store.put('jma', s); }
  const id = X.nearSite(s.list, [p.lat, p.lon]); if (id) for (const f of X.siteFiles(id, Date.now())) { const v = X.snowOf(await getJson(EXT.jma + 'data/point/' + f).catch(() => null)); if (v != null) return v; } return null;
}
// 把那天的實際天氣存進旅程，回憶錄用。三小時更新一次；前幾天沒存到的，用手機裡留著的預報補
let skyBusy = false; const SKY_GAP = 3 * 3600e3;
async function keepSky() {
  if (skyBusy || !has() || ro() || dlg.open) return; const t = T(), id = sync.id, d = today(), list = [];
  for (const { date, area } of t.days) {
    const p = date <= d && wxFor(area || ''), c = p && WX[wxKey(p)], w = c?.d?.[date], old = t.sky.find(x => x.d === date), live = date === d; if (!w || w.y || (live ? !fresh(c) : old)) continue;
    const n = live && c.now || {}, a = AW[awKey(p)], ws = live && known(a) ? a.l.filter(x => x.lv >= 30).map(x => x.n) : [], cm = n.snow ?? (n.depth == null ? null : n.depth * 100); if (old && Date.now() - old.at < SKY_GAP && ws.every(x => old.w?.includes(x)) && !(old.e && n.snow != null)) continue;
    list.push({ id: 'sky:' + date, d: date, n: p.n, c: w.c, hi: w.hi, lo: w.lo, s: w.s, cm: cm == null ? old?.cm : Math.round(cm), e: cm > 0 && n.snow == null, w: [...new Set([...(old?.w || []), ...ws])], at: Date.now() });
  }
  if (!list.length) return; skyBusy = true;
  try { await sync.sync(); if (sync?.id === id && sync.online && !dlg.open) await act(t => list.forEach(x => { if (x.d === d || !t.sky.some(o => o.id === x.id)) upsert(t.sky, x); })); } finally { skyBusy = false; }   // 先同步，旅伴存過的就不重複存
}
async function loadWx() {
  if (!has() || !navigator.onLine) return; let hit = false; const id = sync.id, jobs = []; for (const p of wxList(T())) WX[wxKey(p)] ||= await store.get(wxKey(p)) || { at: 0, try: 0 }; if (sync?.id !== id) return; keepSky();
  for (const p of wxList(T())) {
    const k = wxKey(p), c = WX[k] ||= await store.get(k) || { at: 0, try: 0 }; const near = hereArea() === (p.area || ''), here = near || T().days.some(d => d.date === today() && (d.area || '') === (p.area || '')); if (c.d) hit = true; if (Date.now() - c.at < (here ? 1 : 3) * 3600e3 || Date.now() - c.try < 300e3) continue; c.try = Date.now();
    const plan = X.wxPlan(T().days.filter(d => (d.area || '') === (p.area || '')).map(d => d.date).concat(near ? today() : []), today()), d = {}, q = ([s, e], x) => new URLSearchParams({ latitude: p.lat, longitude: p.lon, start_date: s, end_date: e, timezone: 'auto', daily: 'weather_code,temperature_2m_max,temperature_2m_min' + x }).toString();
    let tz = null; const put = (j, y) => (tz = j.utc_offset_seconds ?? tz, j.daily.time).forEach((k, i) => { if (j.daily.temperature_2m_max[i] != null) d[y ? X.addYear(k, y) : k] = { c: j.daily.weather_code[i], hi: j.daily.temperature_2m_max[i], lo: j.daily.temperature_2m_min[i], p: j.daily.precipitation_probability_max?.[i], s: j.daily.snowfall_sum?.[i], y }; });
    try { if (plan.past) put(await getJson(EXT.past + '?' + q(plan.past, '')), plan.years); let cur = null, now = null; if (plan.now) { const j = await getJson(EXT.wx + '?' + q(plan.now, ',precipitation_probability_max,snowfall_sum') + '&current=weather_code,temperature_2m,apparent_temperature,snow_depth'), n = j.current; put(j, 0); cur = n?.weather_code ?? null; if (n?.temperature_2m != null) now = { t: n.temperature_2m, feel: n.apparent_temperature, depth: n.snow_depth }; }
      Object.assign(c, { d, cur, now, tz, at: Date.now() }); store?.put(k, c); hit = true;
      if (here && now && COUNTRY[T().cur] === COUNTRY.JPY && (now.depth > 0 || now.t < 5)) jobs.push(realSnow(p).then(v => { if (v == null || c.now !== now) return; now.snow = v; store?.put(k, c); if (sync?.id === id) render(); }).catch(() => { /* 用推估的 */ })); } catch { /* 五分鐘後再試 */ }
  }
  if (hit && sync?.id === id) render(); await Promise.all(jobs); if (sync?.id === id) keepSky();
}

/* ── 當地現況：即時畫面、測站實測、逐時和一週預報 ── */
const NW = {}, nowKey = p => ['now', p.lat, p.lon].join(':'), degT = n => String(Math.round(n)).replace('-', '−') + '°', num = (o, k) => o?.[k] ?? null;
const camsIn = (t, a) => t.cam.filter(c => (c.area || '') === a);
// 旅途中先看今天的地區；還沒出發就先看有現場畫面的地區
function nowArea(pick) {
  const t = T(), l = X.areasOf(t), d = t.days.find(x => x.date === today()); if (l.includes(pick)) return pick; if (d && l.includes(d.area || '')) return d.area || '';
  return l.find(a => camsIn(t, a).length) ?? l.find(a => wxFor(a)) ?? l[0];
}
/* 直播停了就找新的：問 YouTube 官方的查詢服務（要有金鑰）。很多頻道每半天就換一次網址，所以記住頻道，再找名稱一樣的 */
const CS = { at: 0, busy: false, off: {} }, yt = (k, q) => getJson(EXT.yta + k + '?' + new URLSearchParams({ part: 'snippet', ...q, key: EXT.ytk })), ytLive = q => yt('search', { type: 'video', eventType: 'live', maxResults: 12, ...q }).then(X.liveHits), camOff = c => !!c.v && CS.off[c.id] === c.v;
async function checkCams() {
  if (!EXT.ytk || CS.busy || !has() || ro() || guest() || dlg.open || !navigator.onLine || Date.now() - CS.at < 18e5) return; const id = sync.id, l = T().cam.filter(c => c.v).slice(0, 50), fix = [], off = {}, byCh = {}; if (!l.length) return; CS.busy = true; CS.at = Date.now();
  try {
    const got = X.liveInfo(await yt('videos', { id: [...new Set(l.map(c => c.v))].join() }));
    for (const c of l) {
      const i = got[c.v], ch = c.ch || i?.ch || c.c, ti = c.ti || i?.ti; if (i?.live) { if (!c.ch || !c.ti) fix.push([c, { ch: i.ch, ti: i.ti }]); continue; }
      off[c.id] = c.v; const k = 'camtry_' + c.id; if (!ch || Date.now() - (ls(k) || 0) < 3 * 36e5) continue; ls(k, String(Date.now()));   // 找一次很花次數，同一支三小時內不重找
      const n = X.sameLive(await (byCh[ch] ||= ytLive({ channelId: ch })), ti || c.n); if (n) { fix.push([c, { v: n.v, ch, ti: n.ti }]); delete off[c.id]; }
    }
    if (sync?.id !== id) return; CS.off = off; if (fix.length) await act(t => { let n = 0; fix.forEach(([c, x]) => { const o = t.cam.find(o => o.id === c.id); if (o && o.v === c.v) { Object.assign(o, x); n++; } }); return n > 0; });
  } catch { /* 查不到就照舊顯示，半小時後再試 */ } finally { CS.busy = false; if (sync?.id === id && ['now', 'today'].includes(view())) render(); }
}
const shot = c => `<img src="${EXT.cam}${esc(c.v)}/hqdefault_live.jpg?t=${Math.floor(Date.now() / 3e5)}" alt="${esc(c.n)}" data-err="畫面暫時看不到">`;   // YouTube 約五分鐘換一次縮圖
function hereCard(on) { const a = nowArea(), c = on && camsIn(T(), a).find(c => c.v && !camOff(c)); return c ? `<button class="card nowbar" data-a="nowAt" data-v="${esc(a)}">${shot(c)}<span class="g"><b>${esc(a || c.n)}現場</b><small>看即時畫面和詳細天氣</small></span><span aria-hidden="true">›</span></button>` : ''; }
async function loadNow(force) {
  const p = wxFor(nowArea(U.na)); if (!p) return; const k = nowKey(p), id = sync.id, show = () => { if (view() === 'now' && sync?.id === id) render(); }; let c = NW[k]; if (!c) { const s = await store.get(k); c = NW[k] ||= s || { at: 0, try: 0 }; if (s?.d) show(); }
  if (c.busy || !navigator.onLine || !force && (Date.now() - c.at < 15 * 60e3 || Date.now() - c.try < 120e3)) return; c.busy = true; c.try = Date.now(); if (force) show();
  try {
    const q = new URLSearchParams({ latitude: p.lat, longitude: p.lon, timezone: 'auto', wind_speed_unit: 'ms', forecast_days: 7, forecast_hours: 24, current: 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,snow_depth,visibility,wind_speed_10m,wind_direction_10m,wind_gusts_10m', hourly: 'temperature_2m,weather_code,precipitation_probability,snowfall,visibility,wind_gusts_10m', daily: 'weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_min,precipitation_probability_max,snowfall_sum,wind_gusts_10m_max' });
    const [j, o] = await Promise.all([getJson(EXT.wx + '?' + q), COUNTRY[T().cur] === COUNTRY.JPY ? nearObs(p).catch(() => null) : null]), n = j.current, at = (b, f, i) => b[f]?.[i] ?? null;
    c.d = { tz: j.utc_offset_seconds || 0, now: { t: n.temperature_2m, feel: n.apparent_temperature, hum: num(n, 'relative_humidity_2m'), c: n.weather_code, snow: n.snow_depth == null ? null : n.snow_depth * 100, vis: num(n, 'visibility'), wind: num(n, 'wind_speed_10m'), dir: X.windDir(n.wind_direction_10m), gust: num(n, 'wind_gusts_10m') }, obs: o,
      h: j.hourly.time.map((t, i) => ({ d: t.slice(0, 13), h: t.slice(11, 16), t: at(j.hourly, 'temperature_2m', i), c: at(j.hourly, 'weather_code', i), p: at(j.hourly, 'precipitation_probability', i), s: at(j.hourly, 'snowfall', i), vis: at(j.hourly, 'visibility', i), gust: at(j.hourly, 'wind_gusts_10m', i) })),
      w: j.daily.time.map((d, i) => ({ d, c: at(j.daily, 'weather_code', i), hi: at(j.daily, 'temperature_2m_max', i), lo: at(j.daily, 'temperature_2m_min', i), feel: at(j.daily, 'apparent_temperature_min', i), p: at(j.daily, 'precipitation_probability_max', i), s: at(j.daily, 'snowfall_sum', i), gust: at(j.daily, 'wind_gusts_10m_max', i) })) }; c.at = Date.now(); store?.put(k, { d: c.d, at: c.at, try: c.try });
  } catch { /* 留著上次的，兩分鐘後再試 */ } finally { c.busy = false; show(); }
}
// 日本：15 公里內有測站就用氣象廳實測
async function obsList() {
  let s = await store.get('jmaobs'); if (!s || Date.now() - s.at > 30 * 864e5) { s = { at: Date.now(), list: X.obsSites(await getJson(EXT.jma + 'const/amedastable.json')) }; store.put('jmaobs', s); } return s.list;
}
async function nearObs(p) {
  const l = await obsList(), id = X.nearSite(l, [p.lat, p.lon]); if (!id) return null; for (const f of X.siteFiles(id, Date.now())) { const o = X.obsOf(await getJson(EXT.jma + 'data/point/' + f).catch(() => null)); if (o) return { ...o, n: l.find(x => x[0] === id)[3] }; } return null;
}
/* 氣象警報（只有日本）：座標查市町村，再看負責的氣象台發了什麼。查不到就說查不到，不說沒有 */
const AW = {}, awKey = p => ['warn', p.lat, p.lon].join(':'), inJP = () => COUNTRY[T().cur] === COUNTRY.JPY, hrs = c => Math.floor((Date.now() - c.at) / 36e5), known = c => c?.l && Date.now() - c.at < 12 * 3600e3;   // 超過 12 小時就不能再拿來用
const warnDays = d => { const o = new Map(); T().days.filter(x => x.date >= d && x.date <= C.addDay(d, 2)).forEach(x => o.has(x.area || '') || o.set(x.area || '', x.date)); return [...o]; };   // 今天起三天內要去的地區
async function townOf(p, files) {
  let m = await store.get('jmaarea'); if (!m || Date.now() - m.at > 30 * 864e5) { m = { at: Date.now(), m: W.areas(await (files.area ||= getJson(EXT.jmaw + 'common/const/area.json'))) }; store.put('jmaarea', m); }
  const ask = async (lat, lon) => (await getJson(EXT.muni + '?' + new URLSearchParams({ lat, lon }))).results?.muniCd, k = ['muni', p.lat, p.lon].join(':'); let u = await store.get(k);
  if (u == null) { u = await ask(p.lat, p.lon); if (!u) { const l = await obsList(), id = X.nearSite(l, [p.lat, p.lon]), s = l.find(x => x[0] === id); u = s && await ask(s[1], s[2]) || ''; } store.put(k, u); }   // 港口的座標常常落在海上，改用附近測站的
  if (!u) return null; const codes = W.codesOf(m.m, u); return { m, codes, f: codes.length && m.m[codes[0]][1] };
}
async function warnOf(p, files) {
  const w = await townOf(p, files); if (!w) return { out: true, l: null }; const { m, codes, f } = w, l = f ? W.alerts(await (files[f] ||= getJson(EXT.jmaw + `warning/data/r8/${f}.json`)), codes, Date.now()) : null; if (!l) throw new Error('查不到');
  return { out: false, codes, n: W.nameOf(m.m, codes), l: l.map(a => ({ ...a, at: a.c.length < codes.length ? a.c.map(c => m.m[c][0]).join('、') : '' })) };
}
async function loadWarn(force) {
  if (!has() || !inJP()) return; const id = sync.id, files = {}, v = view(), ps = (v === 'now' ? [nowArea(U.na)] : v === 'drive' ? drvAreas(drvNow().x) : warnDays(today()).map(x => x[0])).map(wxFor).filter(Boolean), show = () => { if (sync?.id === id && ['now', 'today', 'drive'].includes(view())) render(); };
  await Promise.all(ps.map(async p => {
    const k = awKey(p); if (!AW[k]) { const s = await store.get(k); AW[k] ||= { at: 0, try: 0, ...s, busy: false }; if (s) show(); } const c = AW[k];
    if (c.busy || !navigator.onLine || !force && (Date.now() - c.at < 10 * 60e3 || Date.now() - c.try < 120e3)) return; c.busy = true; c.try = Date.now(); if (force) show();
    try { Object.assign(c, await warnOf(p, files), { at: Date.now() }); store?.put(k, { ...c, busy: false }); } catch { /* 留著上次的，兩分鐘後再試 */ } finally { c.busy = false; show(); }
  }));
}
function warnCard(p) {
  if (!p || !inJP()) return ''; const c = AW[awKey(p)], h = c && hrs(c), page = W.page(c?.codes?.[0] || ''), link = (u, t) => `<a class="btn sm" target="_blank" rel="noopener" href="${esc(u)}">${t}</a>`; if (c?.out) return ''; const again = '<button class="btn sm" data-a="warnGo">重查警報</button>', road = link(W.road(p), '查道路封閉');
  if (!known(c)) return `<section class="card pad warns">${!c || c.busy || !c.try && navigator.onLine ? '<p>正在查有沒有警報</p>' : `<p><b>現在警報查不到</b></p><p class="soft">不代表沒有警報，開車前請看氣象廳網站</p><div class="row">${again}${link(c?.codes ? page : W.page('').split('#')[0], '看氣象廳網站')}${road}</div>`}</section>`;
  const at = h ? `${h} 小時前查的，現在可能不一樣` : new Date(c.at).toTimeString().slice(0, 5) + ' 查的'; if (!c.l.length) return `<section class="card pad warns ok"><p><b>${h ? `${h} 小時前沒有警報` : '目前沒有警報'}</b></p><p class="soft num">${esc(c.n)}・氣象廳資料・${at}</p><div class="row">${road}${h ? again : ''}</div></section>`;
  return `<section class="card pad warns l${c.l[0].lv}"><h2>${esc(c.n)}的警報和注意報</h2><ul>${c.l.map(a => `<li><b class="l${a.lv}">${esc(a.n)}</b>${a.jp !== a.n || a.at ? `<small>${esc([a.jp !== a.n && a.jp, a.at && '只有' + a.at].filter(Boolean).join('・'))}</small>` : ''}</li>`).join('')}</ul>${W.tips(c.l).map(x => `<p>${x}</p>`).join('')}<p class="soft">注意報是提醒小心，警報是可能發生災害</p><div class="row">${link(page, '看氣象廳原文')}${road}${h ? again : ''}</div><p class="soft num">氣象廳資料・${at}</p></section>`;
}
// 首頁：三天內要去的地方有警報以上才出現，注意報太常有就不吵人
const warnBars = d => !inJP() ? '' : warnDays(d).map(([a, date]) => { const p = wxFor(a), c = p && AW[awKey(p)], l = known(c) ? c.l.filter(x => x.lv >= 30) : []; if (!l.length) return ''; const h = hrs(c); return `<button class="card warnbar" data-a="nowAt" data-v="${esc(a)}"><span aria-hidden="true">⚠️</span><span class="g"><small>${['今天', '明天', '後天'][diffDay(d, date)]}要去的${esc(a || c.n)}${h ? `・${h} 小時前查的` : ''}</small><b>${l.map(x => esc(x.n)).join('、')}</b><small>點一下看該怎麼做</small></span><span aria-hidden="true">›</span></button>`; }).join('');
const camCard = c => { const pic = camOff(c) ? '<span class="nopic"><small>直播停了</small></span>' : c.v ? shot(c) : `<span class="nopic">${qi('now')}</span>`; return `<div class="card cam">${c.url ? `<a class="shot" target="_blank" rel="noopener" href="${esc(c.url)}">${pic}<i>打開網頁</i></a>` : `<button class="shot" data-a="camPlay" data-id="${esc(c.id)}" aria-label="播放 ${esc(c.n)}">${pic}${camOff(c) && !c.c ? '' : '<i>▶ 看即時</i>'}</button>`}<div class="li"><div class="g">${esc(c.n)}</div>${camOff(c) && !ro() ? `<button class="btn sm y" data-a="camFind" data-id="${esc(c.id)}">找新的</button>` : ''}${edit('cam', c.id, '修改 ' + c.n)}</div></div>`; };
function nowWx(a, p) {
  const set = ro() ? '' : `<button class="btn sm" data-a="wx" data-v="${esc(a)}">${p ? '換天氣地點' : '設定天氣地點'}</button>`; if (!p) return `<div class="empty" style="margin-bottom:18px"><p>還不知道${a ? `「${esc(a)}」` : '這裡'}在哪裡，所以沒有天氣</p>${set}</div>`;
  const c = NW[nowKey(p)], d = c?.d; if (!d) return `<div class="empty" style="margin-bottom:18px"><p>${!navigator.onLine ? '沒有網路，連上後就會顯示' : c?.try && !c.busy ? '現在查不到天氣' : '正在查天氣'}</p>${navigator.onLine && c?.try && !c.busy ? `<div class="row" style="justify-content:center"><button class="btn sm" data-a="nowGo">再查一次</button>${set}</div>` : ''}</div>`;
  const old = (Date.now() - c.at) / 6e4, o = old < 60 ? d.obs : null, n = { ...d.now, ...o }, here = new Date(Date.now() + d.tz * 1e3).toISOString(), hs = old < 60 ? d.h : d.h.filter(x => x.d >= here.slice(0, 13)), ws = d.w.filter(x => old < 60 || x.d >= here.slice(0, 10)), [e, s] = X.sky(n.c), warn = X.wxWarn(n, hs), ms = v => `每秒 ${Math.round(v)} 公尺`;
  const box = [['濕度', n.hum, v => Math.round(v) + '%'], ['風', n.wind, v => `${n.dir ? n.dir + '風 ' : ''}${ms(v)}`], ['最大陣風', n.gust > (n.wind ?? 0) ? n.gust : null, ms], ['能見度', n.vis, v => G2.km(v / 1000)], ['積雪', n.snow, v => `${o?.snow == null ? '約 ' : ''}${Math.round(v)} 公分`], ['24 小時新雪', n.snow24, v => Math.round(v) + ' 公分']].filter(x => x[1] != null);
  return `<section class="card nowc"><div class="pad num"><div class="hd"><b>${degT(n.t)}</b><span class="g">${e} ${s}<small>${esc(p.n)}・體感 ${degT(n.feel)}</small></span></div>${n.feel == null ? '' : `<p class="feelz">${PL.feels(n.feel)}</p>`}<div class="st">${box.map(([l, v, f]) => `<div><small>${l}</small>${f(v)}</div>`).join('')}</div><p class="soft">${o ? `氣象廳${esc(o.n)}測站 ${o.at} 實測，陣風、體感和預報來自 Open-Meteo` : '數字是 Open-Meteo 推估'}${old >= 60 ? `・${Math.floor(old / 60)} 小時前的資料` : ''}</p></div></section>
    ${warn.length ? `<section class="card pad warnc"><h2 style="margin-top:0">要注意</h2>${warn.map(w => `<p>⚠️ ${w}</p>`).join('')}</section>` : ''}
    ${hs.length ? `<section><h2>接下來 24 小時</h2><div class="card hours num" tabindex="0" role="group" aria-label="逐時預報，可以左右滑">${hs.map(x => `<div><small>${x.h}</small><i>${X.sky(x.c)[0]}</i><b>${degT(x.t)}</b><small>${x.s >= .5 ? `雪 ${Math.round(x.s)} 公分` : x.p == null ? '' : `降水 ${x.p}%`}</small><small>${x.gust == null ? '' : `陣風 ${Math.round(x.gust)}`}</small></div>`).join('')}</div><p class="soft" style="margin-top:6px">陣風的單位是每秒公尺</p></section>` : ''}
    ${ws.length ? `<section><h2>接下來 7 天</h2><div class="card pad week num">${ws.map(x => `<div class="li"><span>${md(x.d)}<small>（${wd(x.d)}）</small></span><div class="g">${X.sky(x.c).join(' ')}<small>${[x.feel != null && `體感最低 ${degT(x.feel)}`, x.s >= .5 ? `新雪 ${Math.round(x.s)} 公分` : x.p != null && `降水 ${x.p}%`, x.gust != null && `陣風 ${Math.round(x.gust)}`].filter(Boolean).map(v => `<span>${v}</span>`).join('・')}</small></div><span>${degT(x.hi)} / ${degT(x.lo)}</span></div>`).join('')}</div></section>` : ''}<p>${set}</p>`;
}
Object.assign(V, { now() {
  const t = T(), l = X.areasOf(t), a = nowArea(U.na), p = wxFor(a), cs = camsIn(t, a), k = LIVE[t.cur] || 'live camera';
  return back('當地現況') + (l.length > 1 ? `<div class="chips">${l.map(x => `<button data-a="ui" data-k="na" data-v="${esc(x)}" aria-pressed="${x === a}">${esc(x || '其他')}</button>`).join('')}</div>` : '') + warnCard(p) + `<section><h2>現場畫面 ${add('cam', '＋ 新增')}</h2>${cs.map(camCard).join('') || '<div class="empty">把當地的直播加進來，出發前就能先看雪況</div>'}<p class="row" style="margin-top:10px">${EXT.ytk && !ro() ? '<button class="btn sm" data-a="camFind">找這裡的直播</button>' : `<a class="btn sm" target="_blank" rel="noopener" href="https://www.youtube.com/results?${esc(new URLSearchParams({ search_query: `${a || p?.n || t.name} ${k}`, sp: 'EgJAAQ==' }))}">在 YouTube 找這裡的直播</a>`}</p>${cs.some(c => c.v) ? '<p class="soft" style="margin-top:6px">縮圖是最近的畫面，點一下才會播放</p>' : ''}</section>` + nowWx(a, p);
} });

/* ── 備份整趟旅程、從備份還原 ── */
async function loadBackup() { const id = sync.id; if (U.bk?.id === id) return; const s = await store.get('bk:' + id); if (sync?.id !== id || U.bk?.id === id) return; U.bk = { id, skip: [], ...s }; if (view() === 'backup') render(); }
const saveBk = () => store.put('bk:' + U.bk.id, { skip: U.bk.skip, at: U.bk.at }), bkSkip = () => U.bk.skip.filter(k => exps().some(e => e.id === k));   // 已經刪掉的帳不用再記
Object.assign(V, { backup() {
  const t = T(), b = U.bk?.id === t.id ? U.bk : null, head = back('備份整趟旅程'); if (!b) return head + '<p class="soft">讀取中</p>';
  const all = [...exps()].sort((x, y) => y.date.localeCompare(x.date) || C.byOrder(x, y)), skip = bkSkip(), nP = BK.photosOf(t, skip).length;
  return head + `<section class="card pad"><p>把行程、帳目、還款、日記、集章、牌局、旅伴和 ${nP} 張照片存成一個檔案。以後不小心刪掉，可以用它還原成一趟新的旅程。</p><p class="soft" style="margin-top:8px">不包含票券夾（機票、門票截圖），那些請自己留好。檔案裡有帳目和照片，不要傳給不認識的人。</p>${b.at ? `<p style="margin-top:8px">上次備份：${md(b.at)}（${wd(b.at)}）</p>` : ''}</section>
    ${b.run ? `<section class="card pad"><p id="bkMsg">${bkMsg(b.run)}</p></section>` : `<button class="btn main wide" data-a="bkGo" style="margin-bottom:18px">下載備份檔</button>`}
    ${b.done ? `<section class="card pad" style="background:var(--green-l)"><h2 style="margin-top:0">備份好了</h2><p>${esc(b.done.name)}，${b.done.size}。電腦通常在「下載」資料夾，手機在「檔案」或「下載」裡，建議再傳到雲端硬碟留一份。</p>${b.done.miss ? `<p style="margin-top:8px">有 ${b.done.miss} 張照片沒抓到，其他都存好了。網路好的時候可以再備份一次。</p>` : ''}</section>` : ''}
    ${all.length ? `<section><h2>要備份的帳目 <span class="tag num">${all.length - skip.length} / ${all.length} 筆</span></h2><p class="soft" style="margin-bottom:8px">測試的、不要的，取消勾選就不會放進備份。只影響備份檔，旅程裡的帳不會刪掉。</p><div class="card pad">${all.map(e => `<label class="ck"><input type="checkbox" data-bk="${esc(e.id)}" ${skip.includes(e.id) ? '' : 'checked'} ${b.run ? 'disabled' : ''}><span style="text-decoration:none;color:var(--ink)">${esc(e.name)}<small class="num">${md(e.date)}・${fmt(e.amt, e.cur)}・${esc(M(e.by).n)}付</small></span></label>`).join('')}</div></section>` : ''}`;
} });
const bkMsg = r => r.total ? `正在放進照片 ${r.done} / ${r.total}` : '正在整理';
Object.assign(A, { async bkGo() {
  const b = U.bk, t = T(), skip = bkSkip(), urls = BK.photosOf(t, skip), photos = {}, r = b.run = { done: 0, total: urls.length }; let i = 0, miss = 0; b.done = null; render();
  const data = blob => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = () => no(f.error); f.readAsDataURL(blob); });
  try {
    await Promise.all(Array.from({ length: 4 }, async () => { while (i < urls.length) { const u = urls[i++]; try { const x = await fetch(img(u)).catch(() => null) || await caches.match(u), p = x?.ok && await x.blob(); if (!p || !/^image\//.test(p.type)) throw new Error('不是照片'); photos[u] = await data(p); } catch { miss++; } r.done++; const m = $('#bkMsg'); if (m) m.textContent = bkMsg(r); } }));
    const name = `${t.name} 備份 ${today()}.json`, blob = new Blob([JSON.stringify(BK.make(t, { skip, photos, at: new Date().toISOString() }))], { type: 'application/json' }); download(name, blob);
    b.at = today(); b.done = { name: cleanName(name), miss, size: blob.size > 1e6 ? (blob.size / 1e6).toFixed(1) + ' MB' : Math.ceil(blob.size / 1e3) + ' KB' }; await saveBk();
  } catch (e) { toast('備份沒有完成：' + e.message); } finally { b.run = null; if (view() === 'backup') render(); }
} });
SH.restore = ({ f, pick, name }) => ['從備份還原', `<p>會建立一趟新的旅程，原本的旅程不會動到。</p><p class="soft" style="margin:6px 0 14px">${range(f.start, f.end)}・${f.mem.length} 人・${f.exp.length} 筆帳・${f.docs.filter(d => d.kind === 'item').length} 個行程・${Object.keys(f.photos || {}).length} 張照片${f.at ? `<br>${md(C.local(new Date(f.at)))} 備份的` : ''}</p>${field('旅程名稱', 'name', name)}<span class="lab">你是哪一位？</span>${chips('pick', f.mem.map(m => who({ id: m.id, n: m.name, e: m.emoji, a: m.avatar_url })), pick)}<p class="soft">還原後會有新的邀請連結，要再傳給旅伴。</p>`, '還原'];
SV.restore = async d => {
  const { f } = d; if (!d.name.trim()) return fail('請填旅程名稱'); if (!f.mem.some(m => m.id === d.pick)) return fail('請選你是哪一位'); if (!navigator.onLine) return fail('還原需要網路');
  const urls = {}, up = [], base = photoUrl('');   // 雲端還在的照片直接用，不見的才從備份檔重新上傳
  for (const [u, p] of Object.entries(f.photos || {})) { if (!/^data:image\//.test(p) || u.startsWith(base) && await fetch(u, { method: 'HEAD' }).then(r => r.ok, () => false)) continue; const k = await keepPhoto(await (await fetch(p)).blob(), 'receipts'); urls[u] = k.url; up.push(k); }
  const id = uid('trip'), r = BK.open(f, { me: d.pick, user: user.id, uid, urls }); await api.create({ ...r, trip: { ...r.trip, id, name: d.name.trim(), invite_code: newCode() } });
  await openTrip(id); up.forEach(k => k.send()); loadList(); location.hash = 'today'; toast('已還原成新的旅程'); return true;
};
document.addEventListener('change', e => { const id = e.target.dataset?.bk; if (!id || !U.bk) return; const s = bkSkip(); U.bk.skip = e.target.checked ? s.filter(x => x !== id) : [...s, id]; U.bk.done = null; saveBk(); render(); });

/* ── 票券夾：只存在這支手機 ── */
const loadTickets = async () => { const pre = `tk:${sync.id}:`, a = []; for (const k of await store.keys()) if (String(k).startsWith(pre)) { const v = await store.get(k); if (v) a.push({ k, ...v, url: URL.createObjectURL(v.blob) }); } U.tk = a.sort((x, y) => x.at - y.at); render(); };

/* ── 想去、換算、回憶錄等頁面 ── */
const findList = () => { const q = U.fq.trim(), r = X.find(T(), q); return !q ? '<p class="soft">可以找行程、地點、帳目、待辦、想去、當地資料和日記；打兩個詞會找同時符合的</p>' : r.length ? `<p class="soft" style="margin-bottom:8px">找到 ${r.length} 項</p><div class="card pad">${r.slice(0, 60).map(x => `<button class="li" data-a="${x.go.a}" ${Object.entries(x.go).filter(([k]) => k !== 'a').map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}><span class="tag">${x.kind}</span><div class="g">${esc(x.t)}<small>${esc(x.s)}</small></div></button>`).join('')}</div>` : '<div class="empty"><p>找不到符合的內容</p></div>'; };
const bookNow = () => PL.daybook(T(), me(), today(), nowMin());
const wallOf = t => [...t.stamp.filter(s => s.ph).map(s => [s.ph, s.n]), ...t.wild.filter(s => s.ph).map(s => [s.ph, s.n]), ...t.exps.filter(e => e.photo && !isReceipt(e)).map(e => [e.photo, e.name]), ...t.diary.flatMap(d => (d.ph || []).map(p => [p, md(d.d)])), ...t.snap.map(s => [s.ph, md(s.d) + ' 同一刻'])];
const diaryOf = t => [...t.diary].sort((a, b) => a.d.localeCompare(b.d));
Object.assign(V, {
  find: () => back('搜尋') + `<input type="search" id="fq" placeholder="例：帝王蟹" aria-label="搜尋整趟旅程" value="${esc(U.fq)}"><div style="height:14px"></div><div id="fl">${findList()}</div>`,
  wish() {
    const t = T(), r = X.tally(t), names = l => l.map(id => esc(M(id).n)).join('、'), left = r.filter(x => x.wait.includes(t.me)).length, others = r.some(x => x.wait.some(m => m !== t.me));
    const TAG = { yes: ['大家都想去', 'green'], ok: ['大家都可以', 'green'], no: ['有人不想去', 'coral'], none: ['還沒有人投票', 'card'] }, KIND = [['yes', '想去'], ['ok', '都可以'], ['no', '不想去']];
    const sum = r.length ? `<section class="card pad" id="tally" style="background:var(--yellow-l)"><h2 style="margin-top:0">投票統計</h2><p class="soft">${r.length} 個地方${ro() ? '' : left ? `，你還有 ${left} 個沒投` : '，你都投完了'}</p>${r.slice(0, 5).map(x => `<div class="li"><div class="g">${esc(x.w.t)}<small>${[x.no.length && `${x.no.length} 人不想去`, x.wait.length && `${x.wait.length} 人還沒投`].filter(Boolean).join('・')}</small></div><b class="num">${x.yes.length} 想去</b></div>`).join('')}${r.length > 5 ? `<p class="soft" style="margin-top:8px">還有 ${r.length - 5} 個在下面</p>` : ''}${others && !ro() ? '<button class="btn sm" style="margin-top:12px" data-a="voteAsk">提醒還沒投的人</button>' : ''}</section>` : '';
    const cards = t.wish.map(w => { const x = r.find(y => y.w === w), [tag, c] = TAG[x.state] || [`還差 ${x.wait.length} 人`, 'yellow'];   // 照加入順序排，投票時卡片才不會跳走
      return `<section class="card pad wish"><div style="display:flex;align-items:flex-start;gap:8px"><div style="flex:1;min-width:0"><h3 style="font-size:20px">${esc(w.t)}</h3><span class="tag" style="background:var(--${c})">${tag}</span>${w.note ? `<p class="soft" style="white-space:pre-wrap;overflow-wrap:anywhere;margin-top:6px">${esc(w.note)}</p>` : ''}</div>${edit('wish', w.id, '修改 ' + w.t)}</div><div class="votes" aria-hidden="true">${KIND.map(([k]) => x[k].length ? `<i class="${k}" style="flex:${x[k].length}"></i>` : '').join('')}${x.wait.length ? `<i style="flex:${x.wait.length}"></i>` : ''}</div>${[...KIND, ['wait', '還沒投']].map(([k, n]) => x[k].length ? `<p class="soft">${n} ${x[k].length}：${names(x[k])}</p>` : '').join('')}${x.says.length ? `<div class="says">${x.says.map(s => `<p><b>${esc(M(s.by).n)}（${KIND.find(([k]) => k === s.v)[1]}）</b>${esc(s.txt)}</p>`).join('')}</div>` : ''}${ro() ? '' : `<div class="cast">${KIND.map(([k, n]) => `<button class="btn sm" data-a="vote" data-id="${esc(w.id)}" data-v="${k}" aria-pressed="${x[k].includes(t.me)}">${n}</button>`).join('')}</div>${x.wait.includes(t.me) ? '' : `<button class="btn sm wide say" data-a="voteSay" data-id="${esc(w.id)}">${x.says.some(s => s.by === t.me) ? '修改我的意見' : '說說為什麼（選填）'}</button>`}`}<div class="row go">${ro() ? '' : `<button class="btn sm" ${x.state === 'yes' ? 'style="background:var(--coral)"' : ''} data-a="wishPlan" data-id="${esc(w.id)}">決定要去，排進某一天</button>`}<a class="btn sm" target="_blank" rel="noopener" href="${esc(mapUrl(w.t))}">看地圖</a></div></section>`; }).join('');
    return back('想去清單') + sum + (cards || `<div class="empty" style="margin-bottom:14px">${sights('bowl', 'torii', 'spa')}<p>先把想去的地方丟進來，大家投票再決定</p></div>`) + (ro() ? '' : '<button class="btn wide" data-a="wish">＋ 新增想去</button>');
  },
  conv() {
    const t = T(), c = CUR[t.cur] || [t.cur, t.cur]; if (t.cur === 'TWD') return back('匯率換算') + '<div class="empty">這趟旅程用台幣，不需要換算</div>'; const base = 10 ** Math.max(0, Math.ceil(Math.log10(20 / t.rate)));
    return back('匯率換算') + `<section class="card pad"><label class="f"><span>${c[0]}</span><input id="cA" type="text" inputmode="decimal" autocomplete="off" placeholder="0"></label><label class="f" style="margin:0"><span>台幣</span><input id="cB" type="text" inputmode="decimal" autocomplete="off" placeholder="0"></label></section><p class="soft" style="margin-bottom:12px">1 ${c[0]} ＝ ${t.rate} 台幣，用旅程設定的匯率</p><section class="card pad"><table>${[1, 2, 3, 5, 10, 20, 50, 100].map(n => `<tr><td class="num">${fmt(base * n, t.cur)}</td><td class="num">${nt(base * n * t.rate)}</td></tr>`).join('')}</table></section>`;
  },
  ticket: () => back('票券夾') + `<p class="soft" style="margin-bottom:14px">機票、門票、QR Code 的截圖或 PDF。只存在這支手機，沒有網路也打得開，不會上傳也不會給旅伴看到。登出或清除瀏覽器資料就會不見，原檔請留著。</p>${(U.tk || []).map(x => `<section class="card pad"><div class="li" style="border:0;padding:0"><div class="g" style="overflow-wrap:anywhere">${esc(x.name)}</div>${/^image/.test(x.type) ? `<button class="btn y" data-a="photo" data-v="${esc(x.url)}">打開</button>` : `<a class="btn y" target="_blank" href="${esc(x.url)}">打開</a>`}<button class="btn sm" data-a="tkDel" data-id="${esc(x.k)}">刪除</button></div></section>`).join('') || `<div class="empty" style="margin-bottom:14px">${U.tk ? '還沒有票券' : '載入中'}</div>`}<label class="btn wide">＋ 加入票券<input type="file" accept="image/*,application/pdf" data-file="ticket" hidden></label>`,
  look: () => back('外觀') + seg('theme', ls('theme') || 'light', [['light', '淺色'], ['dark', '深色'], ['auto', '跟著手機']]) + '<p class="soft">只影響這支手機。字想放大，可以用手機本身的字體或縮放設定。</p>',
  memoir() {
    const t = T(), r = X.recap(t), cv = t.covers?.[0], w = wallOf(t), can = !ro(), box = (l, v) => `<div class="card">${l}<b class="num" style="overflow-wrap:anywhere">${v}</b></div>`;
    return back('回憶錄') + `<section class="card"><div class="hero">${ownCover(cv) ? `<img src="${esc(img(cv))}" alt="封面照片">` : `<button class="live" data-a="honk" aria-label="風景，點一下打招呼">${liveScene()}</button>`}<div class="pad"><h1>${esc(t.name)}</h1><p>${range(t.start, t.end)}${t.archived ? '・已封存' : ''}</p><p>${t.members.length} 人：${esc(r.who)}</p></div></div></section>
      <section class="two">${box('旅行天數', r.days + ' 天')}${box('消費筆數', r.n + ' 筆')}${box('總花費', nt(r.twd))}${box('花最多在', esc(r.cats[0]?.[0] || '—'))}</section>
      <section><h2>旅途日記 ${add('diary', '＋ 寫日記')}</h2>${diaryOf(t).map(d => `<div class="card pad" style="margin-bottom:12px"><div style="display:flex;align-items:center;gap:8px"><span style="flex:1">${md(d.d)}（${wd(d.d)}）・${esc(M(d.by).n)}</span>${d.by === t.me ? edit('diary', d.id, '修改日記') : ''}</div><p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(d.txt)}</p>${d.ph?.length ? `<div class="wall">${d.ph.map(p => `<button data-a="photo" data-v="${esc(p)}" aria-label="放大照片"><img src="${esc(img(p))}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}</div>`).join('') || '<div class="empty">每天寫一句、放一張照片，回家就是一本回憶錄</div>'}</section>
      <section><h2>回憶文字 ${can && !guest() ? `<button class="btn sm" data-a="memo">${t.memoir ? '修改' : '貼上'}回憶文字</button>` : ''}</h2>${t.memoir ? `<div class="card pad rich">${X.rich(t.memoir)}</div>` : '<div class="empty">可以自己寫，或按下面的「AI 素材」複製給 ChatGPT、Claude 等，再把寫好的文章貼回來</div>'}</section>
      <section><h2>每天的紀錄</h2>${bookNow().map((d, i) => fold('bk' + d.k, `<span class="g">${d.no}${d.d ? `　${md(d.d)}（${wd(d.d)}）` : ''}<small>${esc([d.area, d.title].filter(Boolean).join('・') || `${d.rows.length} 件事`)}</small></span>`, CC[4 + i % 4], `<div>${d.plan.length ? `<p class="soft">行程：${esc(d.plan.join('　'))}</p>` : ''}${d.rows.map(r => `<div class="evr"><i aria-hidden="true">${r.ic}</i><div class="g bk">${esc(r.x)}${r.s ? `<p class="soft">${esc(r.s)}</p>` : ''}${r.ph.length ? `<div class="wall">${r.ph.map(p => `<button data-a="photo" data-v="${esc(p)}" aria-label="放大照片"><img src="${esc(img(p))}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}</div>${r.t ? `<small class="num">${esc(r.t)}</small>` : ''}</div>`).join('')}</div>`)).join('') || '<div class="empty">出發後，每天的天氣、花費、集章、任務、照片都會自動記在這裡</div>'}</section>
      ${w.length ? `<section><h2>照片牆 <span class="soft">${w.length} 張</span></h2><div class="wall">${w.map(([p, a]) => `<button data-a="photo" data-v="${esc(p)}" aria-label="放大 ${esc(a)}"><img src="${esc(img(p))}" alt="${esc(a)}" loading="lazy"></button>`).join('')}</div></section>` : ''}
      ${r.games.length ? `<section><h2>牌局戰績</h2>${r.games.map(g => { const p = x => esc(pn(x.p).n), b = [...g.st].sort((x, y) => y.best - x.best)[0], lo = [...g.st].sort((x, y) => x.worst - y.worst)[0], sk = [...g.st].sort((x, y) => y.streak - x.streak)[0]; return `<div class="card pad" style="margin-bottom:12px"><h3 style="font-size:19px">${esc(g.name)}<small class="soft">　${g.n} 局</small></h3>${g.st.map((x, i) => `<div class="li"><span>第 ${i + 1} 名</span><div class="g">${p(x)}<small>${x.win} 勝 ${x.lose} 負</small></div><span class="num ${gc(x.tot)}">${sg(x.tot)}</span></div>`).join('')}<p class="soft">${[b?.best > 0 && `單局贏最多：${p(b)} ${sg(b.best)}`, lo?.worst < 0 && `單局輸最多：${p(lo)} ${sg(lo.worst)}`, sk?.streak >= 2 && `最長連勝：${p(sk)} ${sk.streak} 連勝`].filter(Boolean).join('・')}</p></div>`; }).join('')}</section>` : ''}
      <section><h2>匯出與分享</h2><div class="card pad">${[['film', '旅行影片', '照片、路線、日記自動剪成有配樂的影片'], ['poster', '旅程海報', '一張圖，適合傳 LINE 或發限動'], ['pdf', '存成 PDF', '在列印畫面選「儲存為 PDF」'], ['html', '網頁檔', '下載後用瀏覽器打開'], ['mail', '寄 Email', '打開你的信箱 App，內容先填好'], ['ai', 'AI 素材', '整趟紀錄整理成文字，貼給 AI 寫文章']].map(([k, a, b]) => `<button class="li" data-a="${k}"><div class="g" style="font-size:18px">${a}<small>${b}</small></div><span aria-hidden="true">›</span></button>`).join('')}</div></section>`;
  }
});
Object.assign(SH, {
  spot: d => [T().spots[d.k]?.name || '地點', spotBox(d.k) + `<div class="row" style="padding:0 14px 8px">${G2.ll(T().spots[d.k]) ? `<button type="button" class="btn sm" data-a="mapAt" data-k="${esc(d.k)}">在地圖上看</button>` : ''}${ro() ? '' : `<button type="button" class="btn sm" data-a="pinSet" data-k="${esc(d.k)}">${G2.ll(T().spots[d.k]) ? '位置不對，重新標' : '標出位置'}</button>`}</div>`],
  wish: d => [d.id ? '修改想去' : '新增想去', field('想去哪裡', 't', d.t, 'text', 'placeholder="例：流冰館"') + area('備註或網址', 'note', d.note, 'style="min-height:90px"'), '儲存', d.id],
  cam: d => [d.id ? '修改現場畫面' : '新增現場畫面', field('名稱', 'n', d.n, 'text', 'placeholder="例：港口"') + field('網址', 'link', d.link, 'text', 'inputmode="url" autocapitalize="off" placeholder="YouTube 直播或頻道網址"') + '<p class="soft" style="margin:-6px 0 12px">YouTube 的可以直接在這裡看，其他網站會另外打開。</p>' + (X.areasOf(T()).filter(Boolean).length ? `<span class="lab">哪個地區</span>${chips('area', [...X.areasOf(T()).filter(Boolean).map(a => [a, a]), ['', '不分地區']], d.area)}` : ''), '儲存', d.id],
  camFind: d => [d.id ? '換一個直播' : '找到的直播', `<p class="soft">${d.id ? `「${esc(d.n)}」停播了。` : ''}這些現在正在播：</p>` + d.l.map((x, i) => `<div class="card cam"><div class="shot">${shot({ v: x.v, n: x.ti })}</div><div class="li"><div class="g">${esc(x.ti)}<small class="soft" style="display:block">${esc(x.by)}</small></div>${T().cam.some(c => c.v === x.v) ? '<small class="soft">已經加了</small>' : `<button class="btn sm y" data-a="camUse" data-i="${i}">${d.id ? '換成這個' : '加進來'}</button>`}</div></div>`).join('')],
  camPlay: d => [d.n, `<div class="player"><iframe src="${EXT.yt}${d.c ? `live_stream?channel=${esc(d.c)}&` : esc(d.v) + '?'}autoplay=1&mute=1&playsinline=1&rel=0" title="${esc(d.n)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div><p class="soft" style="margin:10px 0">影片會用掉行動網路流量，不看了就關掉。沒有畫面表示直播停了，或換了網址。</p><a class="btn sm" target="_blank" rel="noopener" href="https://www.youtube.com/${d.c ? `channel/${esc(d.c)}/live` : `watch?v=${esc(d.v)}`}">在 YouTube 打開</a>`],
  voteSay: d => ['說說為什麼', area(`對「${d.t}」的意見，旅伴都看得到`, 'say', d.say, 'maxlength="200" style="min-height:90px" placeholder="例：太遠了，開車要兩小時"'), '儲存'],
  fund: d => ['收公費', `<p class="soft" style="margin-bottom:12px">大家先各繳一筆，之後記帳的付款人選「公費」。旅程結束沒花完的，會算進還款建議裡退回去。</p><span class="lab">誰繳了</span>${chips('sel', mems(), d.sel)}${field('每個人繳多少（台幣）', 'amt', d.amt, 'text', 'inputmode="decimal"')}${field('日期', 'date', d.date, 'date')}`, '儲存'],
  wx: d => ['這天的天氣', `<p class="soft" style="margin-bottom:12px">${d.area ? `設定「${esc(d.area)}」是哪裡，同地區的每一天都會有天氣。` : '設定地點，沒填地區的日子都會用這裡的天氣。'}16 天內是預報，更遠的日子先看去年同一天。</p>${field('地點名稱', 'q', d.q, 'text', 'placeholder="例：網走市"')}${d.res ? `<span class="lab">是哪一個？</span>${chips('pick', d.res.map((r, i) => [String(i), r.n]), d.pick)}` : ''}<p class="soft">地點 © OpenStreetMap，天氣 Open-Meteo.com，日本的積雪是氣象廳（気象庁）測站實測，寫「約」的是推估</p>`, d.res && d.pick !== '' ? '用這個地點' : '查詢', d.id],
  diary: d => [d.id ? '修改日記' : '寫日記', field('日期', 'd', d.d, 'date') + area('今天發生什麼事', 'txt', d.txt, 'style="min-height:160px"') + `<div class="photo">${[...d.ph.map(p => img(p)), ...d.blobs.map(b => URL.createObjectURL(b))].map((u, i) => `<span class="ph" style="position:relative"><img src="${esc(u)}" alt=""><button type="button" class="phx" data-a="diaryX" data-i="${i}" aria-label="拿掉這張照片">✕</button></span>`).join('')}${d.ph.length + d.blobs.length < 9 ? '<label class="btn sm">＋ 加照片<input type="file" accept="image/*" data-file="diary" hidden></label>' : ''}</div>`, '儲存', d.id],
  memo: d => ['回憶文字', '<p class="soft" style="margin-bottom:8px">開頭打「## 」是標題，用 ** 包起來是粗體。</p>' + area('內容', 'txt', d.txt, 'style="min-height:300px"'), '儲存'],
  mail: d => ['寄 Email', field('寄給誰（多位用逗號隔開）', 'to', d.to, 'text', 'inputmode="email" autocapitalize="off"') + field('寄件人名稱', 'from', d.from), '打開信箱 App'],
  ai: d => ['AI 素材', `<p class="soft" style="margin-bottom:10px">複製後貼給 ChatGPT、Claude 或 Gemini，寫好再貼回「回憶文字」。內容包含旅伴名字、花費和照片連結。</p><div class="row" style="margin-bottom:12px"><button type="button" class="btn y" data-a="aiCopy">複製全部</button><button type="button" class="btn" data-a="aiSave">下載文字檔</button></div><textarea readonly rows="12" style="width:100%;border:var(--thin);border-radius:12px;padding:10px;background:var(--card);font-size:14px">${esc(d.txt)}</textarea>`],
  pdf: d => ['存成 PDF', d.ready ? `<p>${d.miss ? `有 ${d.miss} 張照片讀不到，沒有放進去${d.all > d.miss ? `，其他 ${d.all - d.miss} 張都好了` : ''}。網路好的時候可以關掉再做一次。` : `${d.all} 張照片都放好了。`}</p><button type="button" class="btn main wide" data-a="pdfGo" style="margin-top:14px">打開列印畫面</button>` : `<div class="show"><p id="pdfMsg">${pdfMsg(d)}</p><p class="soft" style="margin-top:8px">照片多的時候要等一下，先不要關掉</p></div>`],
  poster: d => ['旅程海報', d.url ? `<img class="full" src="${esc(d.url)}" alt="旅程海報"><div class="row" style="margin-top:14px"><button type="button" class="btn y" data-a="posterSave">下載圖片</button>${d.share ? '<button type="button" class="btn" data-a="posterShare">分享</button>' : ''}</div>` : '<div class="show"><p>製作中</p></div>']
});
Object.assign(SV, {
  async wish(d) { if (!d.t.trim()) return fail('請填想去哪裡'); const w = { id: d.id || uid('w'), ...pickF(d, 't', 'note'), by: d.by || me() }, ok = await act(t => upsert(t.wish, w), '已儲存'); if (ok && !d.id && T().members.length > 1) toast('已儲存，要告訴旅伴嗎？', () => sendText(X.wishText(T(), w) + '\n' + link()), '傳給旅伴'); return ok; },
  cam(d) {
    const u = d.id && d.link === d.link0 ? {} : X.camOf(d.link); if (!u) return fail('請貼 YouTube 直播或頻道的網址，或 https 開頭的攝影機網頁'); if (d.link !== d.link0) for (const k of ['v', 'c', 'url', 'ch', 'ti']) u[k] ??= '';
    return act(t => upsert(t.cam, { id: d.id || uid('cam'), n: d.n.trim() || (d.area || '當地') + '現場', area: d.area, ...u }), '已儲存');
  },
  voteSay(d) { return act(t => { const v = t.vote.find(v => v.id === d.id); if (!v) return fail('你的票已經取消了，先投票再寫'); v.say = d.say.trim(); }, '已儲存'); },
  fund(d) { const amt = X.calc(d.amt); if (!d.sel.length) return fail('請選誰繳了'); if (!(amt > 0)) return fail('請填金額'); if (!d.date) return fail('請選日期'); return act(t => { d.sel.forEach(k => t.settles.push({ id: uid('st'), from: k, to: X.FUND, amt, date: d.date })); }, '已記下公費'); },
  async wx(d) {
    const q = d.q.trim(); if (!q) return fail('請填地點名稱'); const r = d.res && d.q0 === q && d.res[d.pick]; if (r) { const ok = await act(t => { t.wx = t.wx.filter(x => (x.area || '') !== d.area); t.wx.push({ id: 'wx:' + (d.area || '-'), area: d.area, n: r.n.split(/[,，]/)[0].trim(), lat: r.lat, lon: r.lon }); }, '天氣地點已設定'); setTimeout(loadWx); return ok; }
    if (!navigator.onLine) return fail('查地點需要網路'); let a; try { a = await getJson(EXT.geo + '?' + new URLSearchParams({ q, format: 'jsonv2', limit: 5, 'accept-language': 'zh-TW', ...(COUNTRY[T().cur] ? { countrycodes: [...new Set([COUNTRY[T().cur], COUNTRY.TWD])].join() } : {})   /* 頭尾幾天常在台灣，一起找 */ })); if (!Array.isArray(a)) throw new Error('看不懂的回應'); } catch { return fail('現在查不到地點，請稍後再試'); }
    if (!a.length) return fail('找不到這個地點，試試完整名稱，例如「網走市」'); d.res = a.map(x => ({ n: x.display_name, lat: +(+x.lat).toFixed(2), lon: +(+x.lon).toFixed(2) })); d.q0 = q; d.pick = d.res.length === 1 ? '0' : ''; sheet(); return false;
  },
  async diary(d) { if (!d.txt.trim() && !d.ph.length && !d.blobs.length) return fail('寫點什麼，或放一張照片'); if (!d.d) return fail('請選日期'); const p = []; for (const b of d.blobs) p.push(await keepPhoto(b, 'receipts')); const ok = await act(t => upsert(t.diary, { id: d.id || uid('dy'), d: d.d, by: d.by || me(), txt: d.txt.trim(), ph: [...d.ph, ...p.map(x => x.url)] }), '已儲存'); if (ok) p.forEach(x => x.send()); return ok; },
  memo: d => act(t => { t.memoir = d.txt.trim(); }, '已儲存'),
  mail(d) { const to = d.to.split(/[,，;；\s]+/).filter(Boolean); if (!to.length || to.some(x => !/^[^@\s?&]+@[^@\s?&]+\.[^@\s?&]+$/.test(x))) return fail('請檢查收件人的信箱'); open(`mailto:${to.join(',')}?subject=${encodeURIComponent(`📖 ${T().name} 旅程回憶錄`)}&body=${encodeURIComponent(X.mailText(T(), d.from.trim() || M(me()).n))}`, '_self'); return true; }
});
Object.assign(FILES, {
  async diary(f) { U.d.blobs.push(await shrink(f, 1568, 1568, .78)); sheet(); },
  async ticket(f) { if (f.size > 20e6) return toast('檔案太大，請小於 20 MB'); if (!/^image\/|pdf$/.test(f.type)) return toast('只能放圖片或 PDF'); await store.put(`tk:${sync.id}:${uid('k')}`, { name: f.name.replace(/\.\w+$/, ''), type: f.type, blob: new Blob([await f.arrayBuffer()], { type: f.type }), at: Date.now() }); await loadTickets(); toast('已放進票券夾'); }
});

/* ── 說一句話記帳 ── */
let mic = null; const SR = () => window.SpeechRecognition || window.webkitSpeechRecognition;
const MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3" fill="none"/></svg>', MIC_ERR = { 'not-allowed': '沒有麥克風的權限，請到手機設定允許，或直接打字', 'service-not-allowed': '這個瀏覽器不能用語音，請按鍵盤上的麥克風', network: '語音辨識需要網路，沒網路時請直接打字', 'no-speech': '沒有聽到聲音，再說一次', 'audio-capture': '找不到麥克風' };
const opt = (v, t, now) => `<option value="${esc(v)}" ${v === now ? 'selected' : ''}>${esc(t)}</option>`;
// 重新解析文字。每一筆放在 d.s0、d.s1…，欄位改了會直接寫回去
function hear() {
  const t = T(), d = U.d, l = say(d.txt, { members: t.members, me: me(), cur: t.cur, today: today(), fund: X.fund(t).on }); Object.keys(d).filter(k => /^s\d+$/.test(k)).forEach(k => delete d[k]);
  d.n = l.length; d.twin = false; l.forEach((e, i) => { d['s' + i] = { ...e, amt: String(e.amt), rate: e.cur === 'TWD' ? 1 : e.cur === t.cur ? t.rate : CUR[e.cur][2], split: e.mode === 'own' ? e.parts[0] : e.parts.length === t.members.length ? 'ALL' : 'SOME' }; }); $('#sayOut').innerHTML = sayOut();
}
const sayAll = () => Array.from({ length: U.d.n || 0 }, (_, i) => U.d['s' + i]);
const saySum = () => { const a = sayAll(), g = {}; a.forEach(e => { g[e.cur] = (g[e.cur] || 0) + (X.calc(e.amt) || 0); }); return a.length ? `聽到 ${a.length} 筆，共 ${Object.entries(g).map(([c, v]) => fmt(v, c)).join(' ＋ ')}${Object.keys(g).some(c => c !== 'TWD') ? `，約 ${nt(sum(a, e => (X.calc(e.amt) || 0) * e.rate))}` : ''}` : U.d.txt.trim() ? '還沒聽到金額。試試「晚餐拉麵三千二，小美付」' : ''; };
const sayOut = () => sayAll().map((e, i) => { const t = T(), k = 's' + i, sel = (f, label, o) => `<select class="btn sm" data-f="${k}.${f}" aria-label="${label}">${o}</select>`; return `<div class="card pad say"><div class="sayt"><input data-f="${k}.name" value="${esc(e.name)}" aria-label="買了什麼"><button type="button" class="x" data-a="sayDel" data-i="${i}" aria-label="拿掉「${esc(e.name)}」">✕</button></div><label class="sayt"><span>${CUR[e.cur][1]}</span><input class="num" data-f="${k}.amt" inputmode="decimal" value="${esc(e.amt)}" aria-label="金額"></label><div class="row">
  ${sel('by', '誰付的', [...t.members.map(m => opt(m.id, m.n + ' 付', e.by)), X.fund(t).on ? opt(X.FUND, '公費付', e.by) : ''].join(''))}${sel('split', '怎麼分', (t.members.length > 1 ? opt('ALL', '大家平分', e.split) : '') + (e.split === 'SOME' ? opt('SOME', e.parts.map(p => M(p).n).join('、') + ' 平分', e.split) : '') + t.members.map(m => opt(m.id, '算 ' + m.n + ' 的', e.split)).join(''))}${sel('cat', '分類', CATS.map(c => opt(c, c, e.cat)).join(''))}${sel('pay', '付款方式', PAYS.map(c => opt(c, c, e.pay)).join(''))}<input type="date" class="btn sm" data-f="${k}.date" value="${e.date}" aria-label="日期"></div>${e.store || e.note ? `<p class="soft">${esc([e.store && '店家：' + e.store, e.note && '備註：' + e.note].filter(Boolean).join('　'))}</p>` : ''}${![t.cur, 'TWD'].includes(e.cur) ? `<p class="soft">1 ${CUR[e.cur][0]}先用概略匯率 ${e.rate} 台幣，存好後可以再改</p>` : ''}</div>`; }).join('');
SH.say = d => ['說一句話就記帳', `<div class="micbox">${SR() ? `<button type="button" class="mic${d.on ? ' on' : ''}" data-a="mic" aria-label="${d.on ? '停止' : '開始說'}">${MIC}</button><p>${d.on ? '正在聽，說完再按一下' : '按一下開始說'}</p>` : '<p>點下面的框，再按鍵盤上的麥克風就能用說的</p>'}${d.err ? `<p class="err">${esc(d.err)}</p>` : ''}</div>
  <label class="f"><span>也可以打字，好幾筆一起說也行</span><textarea data-f="txt" rows="3" placeholder="例：昨天晚餐拉麵三千二，小美付，門票兩千刷卡">${esc(d.txt)}</textarea></label><p id="saySum" style="margin-bottom:10px">${saySum()}</p><div id="sayOut">${sayOut()}</div>`, '全部儲存'];
SV.say = async d => {
  const a = sayAll(); if (!a.length) return fail('還沒聽到金額，沒有可以儲存的內容'); const ids = T().members.map(m => m.id), out = [];
  for (const { split, ...e } of a) {
    const amt = X.calc(e.amt); if (!amt) return fail(`「${e.name || '這一筆'}」的金額要填`); if (!e.name.trim()) return fail('有一筆沒填買了什麼'); if (!e.date) return fail(`「${e.name}」要選日期`);
    const time = e.time || (e.date === today() ? now() : ''), own = !['ALL', 'SOME'].includes(split); out.push(C.priced({ ...e, amt, name: e.name.trim(), time, id: uid('exp'), photo: '', created: me(), ord: toMin(time) ?? nowMin() + out.length / 100, manual: false, mode: own ? 'own' : 'equal', parts: own ? [split] : split === 'ALL' ? ids : e.parts }));
  }
  const tw = !d.twin && out.map(e => X.twin(exps(), e)).find(Boolean); if (tw) { d.twin = true; return fail(`${M(tw.created).n}同一天已經記了一筆一樣金額的「${tw.name}」。如果不是同一筆，再按一次儲存。`); }
  mic?.stop(); out.forEach(e => { U.days[e.date] = true; }); return act(t => { t.exps.push(...out); }, `已記好 ${out.length} 筆`);
};
Object.assign(A, {
  say() { if (ro()) return toast('旅程已封存，不能新增花費'); sheet('say', { txt: '', n: 0, on: false, err: '' }); },
  sayDel(b) { const l = sayAll(); l.splice(b.i, 1); l.forEach((e, i) => { U.d['s' + i] = e; }); delete U.d['s' + l.length]; U.d.n = l.length; sheet(); },
  mic() {
    const d = U.d; if (d.on) return mic?.stop(); const r = mic = new (SR())(), pre = d.txt.trim(); d.err = ''; Object.assign(r, { lang: 'zh-TW', continuous: true, interimResults: true });
    const live = () => U.sheet === 'say' && U.d === d && mic === r;
    r.onresult = e => { if (!live()) return; d.txt = [pre, ...Array.from(e.results, x => x[0].transcript.trim())].filter(Boolean).join('，'); $('[data-f=txt]').value = d.txt; hear(); $('#saySum').innerHTML = saySum(); };   // 每次停頓都算一個逗號，解析時會自己接回去
    r.onerror = e => { if (e.error !== 'aborted') d.err = MIC_ERR[e.error] || '語音辨識沒有成功，請再試一次或直接打字'; }; r.onend = () => { d.on = false; if (live()) { mic = null; sheet(); } };
    try { r.start(); d.on = true; } catch { d.err = '麥克風正在使用中，請稍後再試'; } sheet();
  }
});

/* ── 入境卡、海關申報單範本 ── */
const entryBar = () => { const t = T(); return GD.soon(t, today()) ? `<a class="card votebar" href="#entry">${qi('entry')}<span class="g"><b>${GD.arrive(t).date > today() ? '明天' : '今天'}入境日本</b><small>看入境卡和申報單怎麼寫</small></span><span aria-hidden="true">›</span></a>` : ''; };
V.entry = () => {
  const a = GD.arrive(T()), h = a.hotel, d = a.date.split('-'), own = x => `<span class="own">${x}</span>`, fill = x => x ? `<span class="pen">${esc(x)}</span>` : own('自己填'), row = (n, en, v) => `<div class="fr"><small>${n}${en ? `<br><i>${en}</i>` : ''}</small><div>${v}</div></div>`;
  const ask = (q, i, yes) => `<div class="ask" data-v="${yes ? 'yes' : 'no'}"><div>${i + 1}．${esc(q.t)}${q.tip ? `<small>${esc(q.tip)}</small>` : ''}</div><span class="yn"><span class="${yes ? 'on' : ''}">${yes ? '☑' : '☐'} 是</span><span class="${yes ? '' : 'on'}">${yes ? '☐' : '☑'} 否</span></span></div>`, asks = GD.asks(a.date);
  const stay = h ? `${fill(h.name)}<br>${fill(h.addr)}<br>電話 ${fill(h.tel)}` : own('第一晚的飯店名稱、地址、電話'), copy = h ? `<div class="row" style="margin-top:12px"><button class="btn sm" data-a="copy" data-v="${esc([h.name, h.addr].filter(Boolean).join(' '))}" data-m="已複製飯店名稱和地址">複製飯店地址</button>${h.tel ? `<button class="btn sm" data-a="copy" data-v="${esc(h.tel)}">複製電話</button>` : ''}</div>` : '';
  return back('入境卡怎麼寫') + `<section class="card pad"><h3>兩種方法，選一種就好</h3><ul class="dots"><li><b>手機先填</b>：出發前用 Visit Japan Web 填好，到了出示 QR 碼。要填的內容和下面一樣，免費。</li><li><b>寫紙本</b>：在飛機上或機場拿兩張，每人都要寫入境卡；海關申報單同一家人寫一張就好，朋友要各寫一張。</li></ul><a class="btn sm" style="margin-top:10px" target="_blank" rel="noopener" href="${GD.LINKS.vjw}">打開 Visit Japan Web 說明</a></section>
  <section class="card pad"><p><span class="pen">藍字</span>　已經帶入你們的旅程，照抄就好</p><p style="margin-top:6px"><span class="own">虛線框</span>　只是範例，要換成你自己的</p><p class="soft" style="margin-top:8px">用英文或日文寫，名字照護照。這裡不會要你輸入護照資料，也不會存。</p>${copy}</section>
  <section><h2>第一張：入境卡</h2><div class="card form" id="edcard"><p class="ft">外國人入國記錄<br><i>DISEMBARKATION CARD FOR FOREIGNER</i></p>${row('姓', 'Family Name', own('WANG'))}${row('名', 'Given Names', own('XIAO MING'))}${row('出生日期', '日／月／年', own('15 / 08 / 1990'))}${row('現住址', '國名／城市', `${own('TAIWAN')}　${own('TAIPEI')}`)}${row('來日本的目的', '', '<span class="pen">☑ 觀光</span>')}${row('班機', 'Flight No.', fill(a.no))}${row('停留幾天', '', a.days ? `<span class="pen">${a.days} 天（${a.days} days）</span>` : own('自己填'))}${row('在日本的聯絡處', '第一晚的飯店', stay)}${asks.map((q, i) => ask(q, i, q.yes)).join('')}${row('簽名', '和護照一樣', own('王小明'))}</div>
    <ul class="dots" style="margin-top:12px"><li>出生日期先寫<b>日</b>，再寫月，最後寫年，和我們平常的順序相反。</li>${asks.some(q => q.yes) ? '<li><b>第 4 題要勾「是」</b>，其他三題照實情，一般是「否」。不要順手一路勾「否」，不然會被叫去確認。這題是 2027 年 1 月起預定新增的，拿到的卡片如果只有三題，就不用管它。</li>' : ''}</ul></section>
  <section><h2>第二張：海關申報單</h2><div class="card form" id="cucard"><p class="ft">攜帶品・後送物品申報單<br><i>有繁體中文版</i></p>${row('搭乘班機', '', fill(a.no))}${row('出發地', '', fill(a.from))}${row('入國日', '年／月／日', `<span class="pen">${d[0]} 年 ${+d[1]} 月 ${+d[2]} 日</span>`)}${row('姓名', '護照英文名', own('WANG XIAO MING'))}${row('日本住宿地點', '第一晚的飯店', stay)}${row('國籍', '', own('TAIWAN'))}${row('職業', '', own('會社員'))}${row('出生日期', '年／月／日', own('1990 年 8 月 15 日'))}${row('護照號碼', '', own('300000000'))}${row('同行家人', '', own('沒有就寫 0'))}${GD.CUSTOMS.map((q, i) => ask(q, i, false)).join('')}${row('簽名', '和護照一樣', own('王小明'))}</div>
    <ul class="dots" style="margin-top:12px"><li>這張的日期是年、月、日，和入境卡不一樣。</li><li>題目照實情勾。全部都是「否」，背面就不用寫。</li><li>不確定的東西勾「是」，拿給海關看。沒申報或亂報，可能會被罰。</li></ul><a class="btn sm" style="margin-top:12px" target="_blank" rel="noopener" href="${GD.LINKS.customs}">看官方的申報單</a></section>`;
};

/* ── 退稅清單 ── */
const yen = n => fmt(n, 'JPY'), TAXC = { got: 'green-l', wait: 'sky-l', reg: 'yellow-l', cus: 'yellow-l', off: 'card' }, names = l => l.map(x => x.shop).join('、');
const taxRow = x => { const t = T(), s = R.status(t, x, today()); return `<div class="li" data-a="tax" data-id="${esc(x.id)}" role="button" tabindex="0"><div class="g">${esc(x.shop)}<small>${md(x.d)}・${esc(M(x.who).n)}的護照${x.firm ? '・' + esc(R.firm(x.firm)?.n || '') : ''}</small><span class="tag" style="background:var(--${TAXC[s.k] || 'coral-l'})">${esc(s.t)}</span></div><span class="num">${yen(x.got || +x.amt || 0)}</span></div>`; };
const lowTxt = x => { const n = R.low(T(), x); return n ? `<p class="err" style="background:var(--yellow-l)">${esc(M(x.who).n)}這天在這家店記了含稅 ${yen(n)}，還不到門檻。未稅要滿 ¥5,000（含稅大約 ¥5,500，食品 ¥5,400）。</p>` : ''; };
// 首頁的提醒條；在退稅清單那一頁，回國當天另外有大卡片可以直接勾
const taxBars = () => ro() ? '' : R.nag(T(), me(), today()).map(n => { const c = n.l?.length, [a, b] = { shop: () => [`「${names(n.l)}」的退稅，離開店之前要辦完`, 'PIE VAT 出了店通常不能補辦'], air: () => [n.eve ? '明天先退稅，再託運行李' : '先刷護照退稅，再託運行李', `${n.eve ? '收行李時放在拿得到的地方：' : ''}${n.who.map(w => `${M(w.id).n} ${w.l.length + w.used.length} 張收據${w.used.length ? '（要先找海關人員）' : ''}`).join('、')}`], due: () => [`還有 ${c} 筆退稅沒登錄`, (n.d ? `最晚 ${md(n.d)}：` : '') + names(n.l)], wait: () => [`${c} 筆退稅的錢還沒收到`, '收到後記一下，會自動退給大家'] }[n.k](); return `<a class="card votebar" href="#tax">${qi('tax')}<span class="g"><b>${esc(a)}</b><small>${esc(b)}</small></span><span aria-hidden="true">›</span></a>`; }).join('');
const firmHow = f => { const h = GD.HOW[f?.id]; return h ? `<details class="fold how" data-open="how_${f.id}" ${U.open['how_' + f.id] ? 'open' : ''}><summary style="background:var(--green-l)">${esc(f.n)} 怎麼辦</summary><div><p><b class="tag" style="background:var(--yellow-l);white-space:normal">${esc(GD.limit(f))}</b></p>${h.steps.map(([w, l]) => `<h3 style="margin-top:12px">${w}</h3><ul>${l.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`).join('')}<p class="soft" style="margin:12px 0">${esc(h.stuck)}</p><a class="btn sm" target="_blank" rel="noopener" href="${esc(h.url)}">打開官方網站</a></div></details>` : ''; };
const taxGs = d => { const n = +d.amt, g = R.guess(n, d.firm); return !(n > 0) ? '' : `裡面的稅大約 ${yen(R.tax(n, 8))}～${yen(R.tax(n))}` + (g ? `，扣手續費後大概拿回 ${yen(R.guess(n, d.firm, 8)[0])}～${yen(g[1])}` : '') + '。'; };
const calcRows = d => { const n = +d.amt, r = +d.rate; if (!(n > 0)) return '<p class="soft">填金額就會算。</p>'; const few = n < (r === 8 ? 5400 : 5500); return `${few ? '<p class="err" style="background:var(--yellow-l)">還沒到門檻，要未稅滿 5,000 日圓才能退。</p>' : ''}<div class="li"><div class="g">裡面的消費稅</div><b class="num">${yen(R.tax(n, r))}</b></div>${R.FIRMS.map(f => [f, R.guess(n, f.id, r)]).filter(x => x[1]).map(([f, [a, b]]) => `<div class="li"><div class="g">${esc(f.n)}</div><span class="num">${yen(a)}～${yen(b)}</span></div>`).join('')}`; };
SH.taxCalc = d => ['能拿回多少', `${field('含稅金額（日圓）', 'amt', d.amt, 'number', 'inputmode="numeric" min="0"')}<span class="lab">買的東西</span>${chips('rate', [['10', '一般商品（稅 10%）'], ['8', '食品（稅 8%）']], d.rate)}<div class="card pad" id="tcalc" style="margin-bottom:14px">${calcRows(d)}</div><p class="soft">手續費由店家決定，沒有官方統一數字。這是照旅客回報估的，實際以店家說的為準。</p><p class="soft" style="margin-top:8px">有些店每張收據固定扣約 300 日圓，剛好買到門檻的可能只拿回一半；買得多才划算。</p>`];
V.tax = () => {
  const t = T(), end = x => x.got || x.off || x.used, l = [...t.tax].sort((a, b) => !!end(a) - !!end(b) || a.d.localeCompare(b.d) || a.id.localeCompare(b.id)), left = l.filter(x => !end(x)), got = sum(l, x => x.got || 0), air = ro() ? null : R.nag(t, me(), today()).find(n => n.k === 'air');
  const list = l => l.map(([h, a]) => `<h3 style="margin-top:12px">${esc(h)}</h3><ul>${a.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`).join(''), air2 = GD.airport(t), near = today() >= addDay(t.end, -1) && today() <= t.end;
  const how = `<section style="margin-top:26px"><h2>退稅怎麼辦</h2>${fold('taxHow', '先看這四步', 'sky-l', `<div><ol class="steps"><li><b>結帳</b>：出示護照，先付含稅價。</li><li><b>登錄</b>：照收據上的說明，選好退到哪裡。</li><li><b>回國那天</b>：先到國際線出發大廳刷護照，亮綠燈再託運行李。退到信用卡也一樣要刷。</li><li><b>拿錢</b>：退到信用卡，或在機場領現金。</li></ol></div>`, !l.length)}
    ${GD.TAX.map(x => fold('tax_' + x.id, x.t, x.c, `<div>${list(x.l)}${x.id === 'shop' ? `<h3 style="margin-top:12px">給店員看</h3><p class="soft">點一下會放大，也可以唸出來。</p>${GD.SAY.map(([zh, jp]) => `<button type="button" class="btn wide sayb" data-a="show" data-x="${esc(jp)}" data-y="${esc(zh)}">${esc(zh)}<small>${esc(jp)}</small></button>`).join('')}` : ''}</div>`)).join('')}
    ${fold('taxAirp', `回國那天在${air2.n}怎麼走`, 'coral-l', `<div><ol class="steps">${air2.steps.map(([h, a]) => `<li><b>${esc(h)}</b>${a.map(x => `<br>${esc(x)}`).join('')}</li>`).join('')}</ol></div>`, near)}
    <button type="button" class="btn wide" data-a="taxCalc" style="margin-top:4px">算算看能拿回多少</button><p class="soft" style="margin-top:10px">2026/12/26 依日本觀光廳、海關和機場的公告整理。規定可能會變，出發前再看一次<a target="_blank" rel="noopener" href="${esc(GD.RULES)}">官方說明</a>。</p></section>`;
  return back('退稅清單') + (air ? `<section class="card pad" style="background:var(--yellow-l)"><h3>${air.eve ? '明天先退稅，再託運行李' : '先刷護照退稅，再託運行李'}</h3>${air.who.map(w => `<div class="li" style="flex-wrap:wrap">${av(w.id)}<div class="g">${esc(M(w.id).n)}<small>${esc(names(w.l))}</small></div>${air.eve ? '' : `<button class="btn sm" data-a="taxAir" data-id="${esc(w.id)}">${w.used.length ? '跟海關辦好了' : '都刷好了'}</button>`}${w.used.length ? `<p class="err" style="flex:0 0 100%;margin:0">先別刷機器，找海關人員說「${esc(names(w.used))}」有東西用掉了</p>` : ''}</div>`).join('')}</section>` : '')
    + (l.length ? `<section class="card pad"><p style="font-size:20px">${left.length ? `還有 ${left.length} 張收據沒退完` : '全部處理好了'}</p><p class="soft num">共 ${l.length} 張${got ? `・已收到 ${yen(got)}` : ''}</p></section><section><div class="card" style="padding:0 16px">${l.map(taxRow).join('')}</div></section>` : '<div class="empty">還沒有要退稅的收據。買完東西記帳時按「要退稅」，就會出現在這裡。</div>')
    + (ro() ? '' : '<button class="btn wide y" data-a="taxNew" style="margin:16px 0">＋ 加一張收據</button>') + how
    + `<section style="margin-top:26px"><h2>四家退稅公司</h2><p class="soft" style="margin-bottom:12px">用哪家由店家決定，看收據或說明單上的名字。</p>${R.FIRMS.map(firmHow).join('')}</section>`;
};
SH.tax = d => {
  const t = T(), f = R.firm(d.firm), rec = t.exps.find(e => d.exp?.includes(e.id) && e.photo), see = rec ? `<button type="button" class="btn sm" data-a="photo" data-v="${esc(rec.photo)}" style="margin-bottom:12px">看收據照片</button>` : '';
  if (d.got || ro()) { const line = (k, v) => v ? `<div class="li"><div class="g"><small>${k}</small>${v}</div></div>` : '', e = t.exps.find(e => e.id === d.back); return [d.shop, `<div class="card pad" style="margin-bottom:14px">${line('收據', `${md(d.d)}・${yen(+d.amt || 0)}`)}${line('誰的護照', esc(M(d.who).n))}${line('退稅公司', esc(f?.n || ''))}${line('狀態', esc(R.status(t, d, today()).t))}${line('收到的錢', d.got ? yen(d.got) : '')}${line('退給', e ? esc(Object.keys(C.shares(e)).map(k => M(k).n).join('、')) : d.got ? '帳裡的退款已經被刪掉了' : '')}</div>${see}${ro() ? '' : '<div class="row"><button type="button" class="btn" data-a="taxGot">改收到的金額</button><button type="button" class="btn" data-a="taxUn">其實還沒收到</button></div>'}`, '', false]; }
  return [d.id ? '退稅收據' : '加一張退稅收據', `${field('店家', 'shop', d.shop)}<div class="two">${field('含稅金額（日圓）', 'amt', d.amt || '', 'number', 'inputmode="numeric" min="0"')}${field('哪天買的', 'd', d.d, 'date')}</div>${d.id ? lowTxt(d) : ''}<p id="tgs" class="soft" style="margin:-4px 0 14px">${taxGs(d)}</p>${see}
    <span class="lab">用誰的護照</span>${chips('who', mems([d.who]), d.who)}<span class="lab">哪家退稅公司（看收據或說明單）</span>${chips('firm', R.FIRMS.map(x => [x.id, x.n]), d.firm)}${f ? `<p class="${f.shop ? 'err' : 'soft'}" style="margin:-4px 0 14px">${esc(f.how)}</p>${firmHow(f)}` : ''}
    <span class="lab">辦到哪裡了</span><div class="chips">${[['reg', '登錄好了'], ['cus', '回國那天刷過護照'], ['used', '裡面有東西吃掉或用掉了'], ['off', '沒有退到，不追了']].map(([k, n]) => `<button type="button" data-a="set" data-k="${k}" aria-pressed="${!!d[k]}">${d[k] ? '✓ ' : ''}${n}</button>`).join('')}</div>${d.used ? '<p class="err">這張整張都不能退。回國那天，用這本護照的人先別刷機器，直接找海關人員說明。衣服、鞋子、電器先穿先用沒關係，不用勾。</p>' : ''}${d.id ? '<button type="button" class="btn wide" data-a="taxGot" style="margin:6px 0 12px;background:var(--green-l)">錢收到了</button>' : ''}`, '儲存', d.id];
};
SH.taxGot = d => { const t = T(), x = t.tax.find(y => y.id === d.id); if (!x) return ['收到退稅', '<p>這張收據已經被刪除了</p>']; const l = R.split(t, x).map(y => M(y[0]).n); return ['收到退稅', `${field('實際收到多少日圓', 'got', d.got, 'number', 'inputmode="numeric" min="1"')}<p class="soft" style="margin:-6px 0 14px">填扣掉手續費以後真正拿到的。退到信用卡的，看帳單換算成日圓。</p><span class="lab">怎麼拿到的</span>${chips('pay', [['現金', '機場領現金'], ['信用卡', '退到信用卡']], d.pay)}<p>錢在${esc(M(x.who).n)}手上，會照原本的花費退給：${esc(l.join('、'))}。</p>`, '儲存']; };
const taxFlag = (d, date, cat) => R.can(T(), { amt: 1, date, cat }) ? `<button type="button" class="btn sm" data-a="set" data-k="rf" aria-pressed="${!!d.rf}" style="margin-bottom:12px">${d.rf ? '✓ ' : ''}要退稅</button>` : '';
const taxBtn = d => { if (!d.id) return ro() || amtOf(d) < 0 ? '' : taxFlag(d, d.date, d.cat); const x = R.of(T(), d.id), b = (a, id, t) => ` <button type="button" class="btn sm" data-a="${a}" data-id="${esc(id)}" style="margin-bottom:12px">${esc(t)}</button>`; return x ? b('tax', x.id, '退稅：' + R.status(T(), x, today()).t) : !ro() && R.can(T(), T().exps.find(e => e.id === d.id) || { amt: 0 }) ? b('taxFrom', d.id, '要退稅') : ''; };
// 記完帳接著填退稅。回傳 false，讓剛打開的這個視窗留著
const taxOpen = e => { sheet('tax', R.from(T(), T().exps.find(x => x.id === e.id) || e)); render(); toast('花費存好了，接著選退稅公司'); return false; };
SV.tax = d => { if (!d.shop.trim()) return fail('請填店家'); if (!d.d) return fail('請選哪天買的'); if (!T().members.some(m => m.id === d.who)) return fail('請選用誰的護照'); if (+d.amt < 0) return fail('金額不能是負的');
  d.id ||= uid('tax'); return act(t => { upsert(t.tax, { id: d.id, ...pickF(d, 'shop', 'd', 'who', 'firm'), amt: Math.round(+d.amt || 0), exp: d.exp || [], reg: d.reg ? 1 : 0, cus: d.cus ? 1 : 0, off: d.off ? 1 : 0, used: d.used ? 1 : 0 }); }, '退稅收據已儲存'); };
SV.taxGot = d => { const got = Math.round(+d.got), x = T().tax.find(y => y.id === d.id); if (!x) return fail('這張收據已經被刪除了'); if (!(got > 0)) return fail('請填收到多少'); const old = T().exps.find(e => e.id === x.back); if (old && locked(old)) return fail(`這筆是${M(old.created).n}記的，要由本人來改`);
  return act(t => { const y = t.tax.find(y => y.id === d.id); if (!y) return false; const e = R.back(t, y, { got, pay: d.pay, date: old?.date || C.nearDay(t, today()), me: old?.created || me(), id: old?.id || 'exp_' + y.id }); e.ord = old?.ord ?? nowMin(); Object.assign(y, { got, back: e.id, off: 0 }); upsert(t.exps, e); }, '收到的錢已經退到帳裡'); };
Object.assign(A, {
  taxCalc: () => sheet('taxCalc', { amt: '', rate: '10' }),
  tax(b) { const x = T().tax.find(x => x.id === b.id); x ? sheet('tax', structuredClone(x)) : toast('這張收據已經被刪除了'); }, taxNew: () => sheet('tax', { shop: '', d: today(), amt: '', who: me(), firm: '', exp: [] }), taxFrom(b) { const e = T().exps.find(e => e.id === b.id); if (e) sheet('tax', R.from(T(), e)); },
  async taxGot() { const d = U.d; if (!d.got && !await SV.tax(d)) return; const x = T().tax.find(x => x.id === d.id), e = T().exps.find(e => e.id === x?.back); sheet('taxGot', { id: d.id, got: x?.got || '', pay: e?.pay || '現金' }); render(); },
  async taxUn() { const { id, back } = U.d, e = T().exps.find(e => e.id === back); if (e && locked(e)) return fail(`這筆是${M(e.created).n}記的，要由本人來改`); if (await act(t => { const x = t.tax.find(x => x.id === id); if (!x) return false; x.got = 0; x.back = ''; t.exps = t.exps.filter(e => e.id !== back); }, '改回還沒收到，帳裡的退款也拿掉了')) { close(); render(); } },
  async taxAir(b) { const ids = R.nag(T(), me(), today()).find(n => n.k === 'air')?.who.find(w => w.id === b.id), all = [...ids?.l || [], ...ids?.used || []].map(x => x.id); if (await act(t => { t.tax.forEach(x => { if (all.includes(x.id)) x.cus = 1; }); }, `${M(b.id).n}的${ids?.used?.length ? '跟海關辦好了' : '都刷好了'}，可以託運行李`)) render(); }
});

/* ── 活的首頁 ── */
const ART = /\/art\/[\w-]+\.svg$/, ownCover = c => (/^https?:/.test(c || '') || LOCAL.has(c)) && !ART.test(c);   // 自己的照片（或指定要看的插畫）才照原樣顯示，其他都換成會動的風景
// 出發前看第一天、旅途中看今天：天氣、地點、下一站怎麼去，決定風景長什麼樣子
const QI = { poker: '<path d="M7 11V4h2.500v7M10.500 11V2.500H13V11M14 11V4.500h2.500V11" fill="#F6D27A"/><path d="M5 10h14l-1.500 11h-11z" fill="#F2A497"/><path d="M12 13.500c-2 1.600-2.600 2.400-2.600 3.300 0 1.300 1.700 1.600 2.600.6.900 1 2.600.7 2.600-.6 0-.9-.6-1.700-2.600-3.300z" fill="#3E3A39"/>', entry: '<rect x="4" y="3" width="16" height="18" rx="2" fill="#fff"/><path d="M8 8h8M8 12h4"/><path d="M10 17l1.500 1.500 4-4.500"/><circle cx="18.500" cy="6" r="3" fill="#A8D3E6"/>', tax: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" fill="#fff"/><path d="M9 8l3 4 3-4M12 12v4M9.500 13h5"/><circle cx="18.500" cy="6" r="3" fill="#A8D5A2"/>', wild: '<path d="M12 11.500c3.500 0 6 3.800 5.300 6.300-.900 2.600-3.200 1.200-5.300 1.200s-4.400 1.400-5.300-1.200c-.700-2.500 1.800-6.300 5.300-6.300z" fill="#F6D27A"/><circle cx="5" cy="10.500" r="2" fill="#F6D27A"/><circle cx="9.500" cy="6" r="2.200" fill="#F6D27A"/><circle cx="14.500" cy="6" r="2.200" fill="#F6D27A"/><circle cx="19" cy="10.500" r="2" fill="#F6D27A"/>', drive: '<circle cx="12" cy="12" r="9" fill="#A9D2E6"/><circle cx="12" cy="12" r="2.500" fill="#fff"/><path d="M3.500 10.500l6.200.8M20.500 10.500l-6.200.8M12 14.500V21"/>', push: '<path d="M6 10a6 6 0 0 1 12 0c0 5 2 6 2 7H4c0-1 2-2 2-7z" fill="#F6D27A"/><path d="M10 20a2 2 0 0 0 4 0M12 4V2.500"/>', cap: '<rect x="3" y="5" width="18" height="14" rx="2" fill="#FBE1DB"/><path d="M3 7l9 7 9-7"/><circle cx="12" cy="14" r="2.500" fill="#E8604C"/>', bet: '<rect x="4" y="4" width="16" height="16" rx="4" fill="#A9D2E6"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.800.400-1 .900-1 1.700M12 16.500v.1"/>', quest: '<path d="M3 11h18l-3-2-1.500-5h-9L6 9z" fill="#B9DAA5"/><circle cx="7.500" cy="16" r="3" fill="#fff"/><circle cx="16.500" cy="16" r="3" fill="#fff"/><path d="M10.500 15.500q1.500-1 3 0"/>', snap: '<path d="M4 7h3l2-3h6l2 3h3v12H4z" fill="#F6D27A"/><circle cx="12" cy="13" r="4" fill="#fff"/><path d="M12 11v2l1.500 1"/>', paper: '<path d="M4 4h13v16H6a2 2 0 0 1-2-2zM17 9h3v9a2 2 0 0 1-3 1.700" fill="#F6EFDD"/><path d="M7 8h7M7 12h3M12 12h2M7 16h7"/>', award: '<path d="M7 3h10v7a5 5 0 0 1-10 0zM7 5H3c0 4 2 5 4 5M17 5h4c0 4-2 5-4 5M12 15v3M8 21c0-2 2-3 4-3s4 1 4 3z" fill="#F6D27A"/>', backup: '<rect x="3" y="4" width="18" height="5" rx="1.500" fill="#F6D27A"/><path d="M5 9v11h14V9" fill="#fff"/><path d="M12 11v6M9.500 14.500L12 17l2.500-2.500"/>', now: '<rect x="2.500" y="7" width="13" height="11" rx="3" fill="#A9D2E6"/><path d="M15.500 11l6-3v9l-6-3z" fill="#F6D27A"/><circle cx="6.500" cy="11" r="1.200" fill="#F2A497"/>', map: '<path d="M12 21s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z" fill="#F2A497"/><circle cx="12" cy="9" r="2.5" fill="#fff"/>', stamp: '<path d="M9 13c0-3-2-4-2-6a5 5 0 0 1 10 0c0 2-2 3-2 6z" fill="#A9D2E6"/><path d="M4 13h16v4H4z" fill="#A9D2E6"/><path d="M5 21h14"/>', film: '<rect x="3" y="5" width="18" height="14" rx="3" fill="#F6D27A"/><path d="M10 9l5 3-5 3z" fill="#fff"/>', say: '<rect x="9" y="3" width="6" height="11" rx="3" fill="#B9DAA5"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  todo: '<rect x="4" y="3" width="16" height="18" rx="3" fill="#FCEFC9"/><path d="M7.500 8.500l1.500 1.500 2.500-3M7.500 15.500l1.500 1.500 2.500-3M14 9h3M14 16h3"/>', pack: '<path d="M9 7V4h6v3"/><rect x="4" y="7" width="16" height="13" rx="3" fill="#F2A497"/><path d="M9 7v13M15 7v13"/>', wish: '<path d="M12 20C5 15 3 11 4 8c1-4 6-4 8 0 2-4 7-4 8 0 1 3-1 7-8 12z" fill="#F2A497"/>', ticket: '<path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z" fill="#F6D27A"/><path d="M14 7v10" stroke-dasharray="2 2.500"/>',
  find: '<circle cx="10.500" cy="10.500" r="6.500" fill="#A9D2E6"/><path d="M15.500 15.500L21 21"/>', phrases: '<path d="M4 4h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-8l-5 5v-5H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" fill="#B9DAA5"/><path d="M8 8.500h8M8 12h5"/>', sos: '<path d="M5 18v-5a7 7 0 0 1 14 0v5z" fill="#F2A497"/><path d="M3 21h18v-3H3zM12 3V1.500M4 6L2.500 5M20 6l1.500-1"/>', local: '<path d="M4 11h16c0 5-3 8-8 8s-8-3-8-8z" fill="#F6D27A"/><path d="M8 21h8M9 8c-1-2 1-3 0-5M14 8c-1-2 1-3 0-5"/>', conv: '<circle cx="8.500" cy="8.500" r="5.500" fill="#F6D27A"/><circle cx="15.500" cy="15.500" r="5.500" fill="#B9DAA5"/><path d="M7 7l1.500 2L10 7M8.500 9v2.500"/>',
  memoir: '<path d="M12 6c-2-2-5-2-9-2v14c4 0 7 0 9 2 2-2 5-2 9-2V4c-4 0-7 0-9 2z" fill="#A9D2E6"/><path d="M12 6v14"/>', game: '<rect x="4" y="5" width="10" height="15" rx="2" fill="#fff" transform="rotate(-10 9 12)"/><rect x="10" y="4" width="10" height="15" rx="2" fill="#F2A497" transform="rotate(10 15 12)"/><path d="M15 8l2.500 3.500L15 15l-2.500-3.500z" fill="#fff"/>', info: '<circle cx="8" cy="8" r="3.500" fill="#F6D27A"/><circle cx="16.500" cy="9" r="3" fill="#A9D2E6"/><path d="M2 20c0-9 12-9 12 0zM16 14c4 0 6 2 6 6h-5" />', look: '<circle cx="12" cy="12" r="8.500" fill="#fff"/><path d="M12 3.500a8.500 8.500 0 0 1 0 17z" fill="#F6D27A"/>', trips: '<path d="M3 11l18-7-6 17-4-7z" fill="#A9D2E6"/><path d="M11 14l10-10"/>', pw: '<rect x="5" y="10" width="14" height="11" rx="3" fill="#B9DAA5"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>', save: '<path d="M7 18a4 4 0 0 1-.5-7.97 5 5 0 0 1 9.6-1.2A3.75 3.75 0 0 1 17 18z" fill="#A9D2E6"/><path d="M12 11.5v5M9.5 14l2.5 2.5 2.5-2.5"/>' };
const qi = k => `<svg class="qi" viewBox="0 0 24 24" aria-hidden="true">${QI[k]}</svg>`;
// 空白頁的插圖：三個景物站一排
const sights = (...l) => `<svg class="sights" viewBox="0 0 400 118" aria-hidden="true"><path d="M8 112H392" stroke="#3E3A39" stroke-width="3" stroke-linecap="round"/>${l.map((k, i) => `<g transform="translate(${72 + i * 128} 111) scale(.9)">${sightArt(k)}</g>`).join('')}</svg>`;
const quick = () => { const s = (k, t) => qi(k) + t; return `<div class="quick" role="navigation" aria-label="捷徑"><a href="#map">${s('map', '旅程地圖')}</a><a href="#stamp">${s('stamp', '集章冊')}</a><a href="#film">${s('film', '旅行影片')}</a>${ro() ? '' : `<button data-a="say">${s('say', '用說的記帳')}</button>`}</div>`; };
function sceneNow(day, ms) {   // day：行程頁看的那一天；不給就是現在。ms：要看幾點的天空
  const t = T(), d = today(), date = day || C.nearDay(t, d), live = date === d, i = t.days.findIndex(x => x.date === date), ar = t.days[i]?.area || '', hw = !day && live ? hereWx() : null, w = hw || wxFor(ar) || (ar ? null : t.wx[0]), c = w && WX[wxKey(w)], f = c?.d?.[date], p = !day && live && hereArea() != null && HERE.p || !day && sunSpot(d)?.p || G2.stops(t, i)[0]?.p || (w ? [w.lat, w.lon] : G2.stops(t)[0]?.p) || [];
  const at = new Date(ms ?? Math.floor(Date.now() / 6e5) * 6e5), tz = -at.getTimezoneOffset(), when = day && !live ? new Date(Date.parse(date + 'T12:00Z') - (p[1] ?? tz / 4) * 24e4) : at;   // 看別天就畫中午
  const go = SC.dayScene(t, date, day ? undefined : live ? nowMin() : undefined); if (!day && !live && d < t.start && t.flights.length) go.ride = 'plane'; return { ...SC.sceneOf({ when, lat: p[0], lon: p[1], tz, code: live && fresh(c) ? c.cur : f?.c, lo: f?.lo }), ...go, deco: SC.decoOf(t, date, day || !live ? undefined : nowMin(), !day && live && Date.now() - HERE.at < 18e5 ? HERE.k : ''), pile: live && fresh(c) && c.now ? SC.pileOf(c.now.snow ?? (c.now.depth || 0) * 100) : 0 };
}
const riders = t => t.members.map(m => m.a ? { img: img(m.a) } : { t: m.e || (m.n || '?')[0] }), liveScene = day => SC.draw(sceneNow(day), riders(T()));
// 封面上的路牌：我們在哪、離下一站多遠。位置只留在這支手機，不存、不傳給旅伴
function herePos(t, d) {
  if (d < t.start || d > t.end || !navigator.geolocation) return ''; const p = hereP(), a = p && G2.around(t, p, C.nextUp(t, d, nowMin())?.item);
  return a ? `<a class="herepos" href="#map">${PIN}<span>${esc([a.t, a.s].filter(Boolean).join('・'))}</span></a>` : !p && HERE.ask ? `<button class="herepos" data-a="hereOn">${PIN}<span>顯示我們在哪</span></button>` : '';
}
const PIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22C6 15 4.500 12 4.500 9a7.500 7.500 0 0 1 15 0c0 3-1.500 6-7.500 13z" fill="#F2A497" stroke="#3E3A39" stroke-width="2.500" stroke-linejoin="round"/><circle cx="12" cy="9" r="2.500" fill="#fff" stroke="#3E3A39" stroke-width="2"/></svg>';
// 旅伴剛做的事：從他的頭像冒出泡泡。按過、或已經去看過那一頁，就換下一則
const buzzKey = () => 'buzz_' + T().id, buzzSeen = () => { try { return JSON.parse(ls(buzzKey())) || {}; } catch { return {}; } };
const buzzes = () => ro() ? [] : PL.buzz(T(), me(), { at: Object.fromEntries(Object.values(sync.base?.doc || {}).map(x => [x.id, Date.parse(x.updated_at)])), now: Date.now(), today: today(), seen: buzzSeen() });
const buzzDone = l => { if (l.length) ls(buzzKey(), JSON.stringify(Object.fromEntries([...Object.entries(buzzSeen()).filter(x => Date.now() - x[1] < 2 * 864e5), ...l.map(x => [x.id, Date.now()])]))); };
const agoT = ms => { const m = Math.max(0, Math.floor((Date.now() - ms) / 6e4)); return m < 1 ? '剛剛' : m < 60 ? m + ' 分鐘前' : Math.floor(m / 60) + ' 小時前'; };
function bubble(t) {
  const l = buzzes(), x = l[0]; if (!x) return ''; const i = t.members.findIndex(m => m.id === x.by), own = ownCover(t.covers?.[0]), s = SC.seat(own ? 'car' : sceneNow('').ride, i, t.members.length);
  return `<div class="buzz ${own ? 'own' : ''}" style="--x:${(s.x / 6.4).toFixed(1)}%;--y:${((300 - s.y) / 3).toFixed(1)}%"><button data-a="buzz" data-id="${esc(x.id)}"><span><b>${esc(t.members[i].n)}</b> ${esc(x.t)}</span><small>${agoT(x.ms)}${l.length > 1 ? `・還有 ${l.length - 1} 則` : ''}</small></button></div>`;
}
const HONK = { n: 0, stop: null };
// 首頁的太陽跟著時間慢慢移動：只改有變的地方，山和車不會重來
let lapse = false; const morph = (a, b) => { if (a.nodeType === 3) { if (a.data !== b.data) a.data = b.data; return; } for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value); const x = [...a.childNodes], y = [...b.childNodes]; if (x.length === y.length && x.every((n, i) => n.nodeName === y[i].nodeName)) x.forEach((n, i) => morph(n, y[i])); else a.replaceChildren(...y); };
const svgOf = h => { const x = document.createElement('div'); x.innerHTML = `<svg>${h}</svg>`; return x.firstChild.firstChild; };
function sunTick() {
  const o = $('#app .scene'); if (lapse || HONK.stop || !o || !user || U.going || !has() || view() !== 'today') return; morph(o, svgOf(SC.draw(sceneNow('', Date.now()), riders(T()))));
  const c = $('#app .sunset'), h = c && sunCard(today()); if (h && Date.now() - held > 2000) { const x = document.createElement('div'); x.innerHTML = h; if (x.innerHTML !== c.outerHTML) c.replaceWith(x.firstChild); }
}
SH.cover = () => { const c = T().covers?.[0] || '', art = /^(.*\/art\/(?!live)[\w-]+\.svg)(#still)?$/.exec(c)?.[1]; return ['換封面', `<div class="covers"><button type="button" data-a="coverSet" data-v="${esc(art || new URL('art/live.svg', location).href.split('#')[0])}">${liveScene()}<b>會動的風景<small class="soft" style="display:block">跟著當地的時間和天氣、接下來要去的地方、搭的交通工具自動變</small></b></button>${art ? `<button type="button" data-a="coverSet" data-v="${esc(art)}#still"><img src="${esc(art)}" alt=""><b>行程附的插畫</b></button>` : ''}<button type="button" data-a="coverPick"><b>＋ 選一張照片</b></button></div>`]; };
Object.assign(A, {
  sunPlay() {   // 用九秒播完今天的太陽，日出和日落前後放慢；看不到太陽的天氣就當多雲，才看得到
    const s = sunOf(today()); let o = $('#app .hero .scene'); if (!s || !o || lapse) return; HONK.stop?.(); lapse = true; const H = 6e4, pts = [[0, +s.rise - 45 * H], [.4, +s.rise + 75 * H], [.6, +s.set - 75 * H], [1, +s.set + 45 * H]], t0 = performance.now(); let full = 0, last = 0; scrollTo({ top: 0, behavior: 'smooth' });
    const f = t => {
      const k = (t - t0) / 9000; if (!o.isConnected) { o = $('#app .hero .scene'); full = 0; } /* 背景同步重畫了，接著播 */ if (!o || k >= 1) { lapse = false; lastHtml = ''; render(); return; } if (t - last < 33) return requestAnimationFrame(f); last = t; const i = Math.max(1, pts.findIndex(p => k < p[0])), [a, b] = [pts[i - 1], pts[i]], ms = a[1] + (b[1] - a[1]) * Math.max(0, k - a[0]) / (b[0] - a[0]), v = sceneNow('', ms); if (!['clear', 'cloud'].includes(v.wx)) v.wx = 'cloud';
      if (t - full > 250) { full = t; morph(o, svgOf(SC.draw(v, riders(T())))); } else { const y = o.querySelector('.sky'); if (y) morph(y, svgOf(SC.sky(v))); } const say = $('#app .sunset .say'); if (say) say.textContent = s.at(ms); requestAnimationFrame(f);
    }; requestAnimationFrame(f);
  },
  honk() {   // 喊一聲、跳起來、風景衝快一下；連點就重來
    const s = $('#app .scene'); if (!s) return; HONK.stop?.(); const t0 = performance.now(), go = s.getAnimations({ subtree: true }).filter(a => /^(roll|spin|leg|flake|drop)$/.test(a.animationName)); go.forEach(a => a.updatePlaybackRate(5));
    s.getBoundingClientRect(); s.classList.add('honk'); s.insertAdjacentHTML('beforeend', SC.cheer(s.dataset.ride, HONK.n++, s.dataset.wx === 'snow')); navigator.vibrate?.([35, 45, 70]);
    const t = setTimeout(() => HONK.stop?.(), 1600); HONK.stop = () => { clearTimeout(t); HONK.stop = null; ahead += (performance.now() - t0) / 1000 * 4; go.forEach(a => a.updatePlaybackRate(1)); s.classList.remove('honk'); s.querySelector('.cheer')?.remove(); };
  },
  async coverSet(b) { if (await act(t => { t.covers = [b.v, ...(t.covers || []).slice(1)]; }, '封面已更新')) close(); }
});

/* ── 集章冊 ── */
const slotBtn = s => `<button class="slot${s.got ? ' got' : s.d <= today() && !ro() ? ' now' : ''}" data-a="stamp" data-id="${esc(s.id)}" aria-label="${s.got ? '看' : '蓋'}「${esc(s.n)}」的章">${s.got ? ST.stampSvg(s.got) : `<svg viewBox="0 0 48 48" aria-hidden="true">${ST.glyph(s.ic)}</svg><span>${esc(s.n)}</span>`}</button>`;
const todayStamps = (t, d) => { const l = ST.slots(t).filter(s => s.d === d); return l.length ? `<section><h2>今天可以蓋的章 <a class="btn sm" href="#stamp">集章冊</a></h2><div class="stamps">${l.map(slotBtn).join('')}</div></section>` : ''; };
V.stamp = () => {
  const t = T(), l = ST.slots(t), p = ST.progress(t), days = [...new Set(l.map(s => s.d))], own = ro() ? '' : '<button class="btn wide" data-a="stampOwn">＋ 蓋一個自己的章</button>';
  if (!l.length) return back('集章冊') + `<div class="empty" style="margin-bottom:14px">${sights('torii', 'castle', 'fall')}<p>行程裡的景點會自動變成一格一格，到了就能蓋章</p></div>${own}`;
  return back('集章冊') + `<section class="card pad" style="background:var(--${p.got === p.all ? 'yellow-l' : 'green-l'})"><h2 style="margin:0">${p.got === p.all ? '全部蓋完了，太厲害了' : `蓋了 ${p.got} / ${p.all} 個`}</h2><div class="prog"><i style="width:${p.got / p.all * 100}%"></i></div><p class="soft">到了景點就按那一格。大家共用一本，誰蓋都算。</p></section>
    ${days.map(d => `<section><h2>${md(d)}（${wd(d)}）${esc(t.days.find(x => x.date === d)?.title || '')}</h2><div class="stamps">${l.filter(s => s.d === d).map(slotBtn).join('')}</div></section>`).join('')}${own}`;
};
/* ── 動物圖鑑：大家共用一本，拍到才點亮。每人每種留一筆 ── */
const wildDays = x => x.days.slice(0, 3).map(y => `${md(y.d)}（${wd(y.d)}）${y.n.replace(/\s*[（(].*$/, '')}`).join('、');
const wildCell = x => { const p = x.got.find(w => w.ph)?.ph; return `<button class="wcell ${x.state}" data-a="wild" data-id="${esc(x.id)}" aria-label="${esc(x.n)}，${{ shot: '拍到了', seen: '看到了，還沒拍到' }[x.state] || '還沒遇到'}"><span class="pic">${p ? `<img src="${esc(img(p))}" alt="" loading="lazy">` : WL.art(x.id)}</span><b>${esc(x.n)}</b>${x.state === 'seen' ? '<small>看到了</small>' : ''}</button>`; };
V.wild = () => {
  const t = T(), z = WL.zoo(t), c = WL.count(t, z), full = c.all && c.got === c.all, soon = z.l.filter(x => x.rare), kinds = id => new Set(t.wild.filter(w => w.by === id && w.ph).map(w => w.sp)).size, who = t.members.map(m => [m.n, kinds(m.id)]).filter(x => x[1]), own = ro() ? '' : '<button class="btn wide" data-a="wildOwn">＋ 加一種別的動物</button>', grid = l => `<div class="stamps">${l.map(wildCell).join('')}</div>`;
  const mine = z.more.length ? `<section><h2>自己加的</h2>${grid(z.more)}</section>` : ''; if (!z.l.length) return back('動物圖鑑') + (mine || `<div class="empty wempty">${WL.art('tit')}${WL.art('fox')}${WL.art('deer')}<p>路上遇到什麼動物，拍下來放進這一本</p></div>`) + own;
  return back('動物圖鑑') + `<section class="card pad" style="background:var(--${full ? 'yellow-l' : 'green-l'})"><h2 style="margin:0">${full ? '全部集滿了，太厲害了' : `拍到 ${c.got} / ${c.all} 種`}</h2><div class="prog"><i style="width:${c.got / c.all * 100}%"></i></div><p class="soft">${who.length ? esc(who.map(x => `${x[0]} ${x[1]} 種`).join('・')) + (c.seen ? `；看到還沒拍到 ${c.seen} 種` : '') : '大家共用一本，誰拍到都算。按一格看去哪裡找'}</p></section>
    <section><h2>${esc(z.n)}的動物</h2>${grid(z.l.filter(x => !x.rare))}</section>${soon.length ? `<section><h2>夢幻動物</h2><p class="soft" style="margin:-4px 0 10px">很難遇到，沒拍到不影響集滿</p>${grid(soon)}</section>` : ''}${mine}${own}`;
};
const wildToday = (t, d) => { const l = WL.chance(t, d); return l.length ? `<section><h2>今天可能遇到 <a class="btn sm" href="#wild">動物圖鑑</a></h2><div class="wrow">${l.map(wildCell).join('')}</div></section>` : ''; };
const wildOf = id => { const z = WL.zoo(T()); return [...z.l, ...z.more].find(x => x.id === id); }, wildId = sp => `wild:${sp}:${me()}`;
// 記一筆：已經有就更新。第一次放上照片時，日期改成拍到的這天
const putWild = (sp, n, ph) => act(t => { const id = wildId(sp), x = t.wild.find(w => w.id === id), at = { d: C.nearDay(t, today()), t: t.days.some(d => d.date === today()) ? now() : '' }; if (!x) t.wild.push({ id, sp, n, by: me(), ...at, ...(ph ? { ph } : {}) }); else if (!ph) return false; else Object.assign(x, x.ph ? {} : at, { ph }); });
const wildSaved = async (sp, n, ph) => { const was = WL.count(T()), had = wildOf(sp)?.state; if (!await putWild(sp, n, ph)) return false; const c = WL.count(T()), first = !!ph && had !== 'shot'; navigator.vibrate?.(40); if (!dlg.open || ['wild', 'one'].includes(U.sheet)) sheet('wild', { sp, id: wildId(sp), fresh: first, full: first && c.got > was.got && c.got === c.all }); render(); return true; };
SH.wild = d => {
  const x = wildOf(d.sp); if (!x) return ['動物圖鑑', '<p>這一筆已經不在了</p>']; const my = x.got.find(w => w.by === me()), c = WL.count(T()), main = my?.ph || x.got.find(w => w.ph)?.ph, line = (k, v) => v ? `<div class="li"><div class="g"><small>${k}</small>${esc(v)}</div></div>` : '';
  return [d.fresh ? '圖鑑點亮了' : x.n, `<div class="bigstamp wbig${d.fresh ? ' fresh' : ''}">${main ? `<button data-a="photo" data-v="${esc(main)}" aria-label="放大照片"><img src="${esc(img(main))}" alt="${esc(x.n)}的照片"></button>` : WL.art(x.id)}${d.full ? `<div class="party" aria-hidden="true">${Array.from({ length: 28 }, (_, i) => `<i style="left:${i * 37 % 100}%;background:var(--${FC[i % 4]});animation-delay:${i * 53 % 700}ms"></i>`).join('')}</div>` : ''}</div><p style="text-align:center;font-size:20px">${d.full ? '全部集滿了，太厲害了' : esc(x.n)}</p><p class="soft" style="text-align:center;margin-bottom:12px">${d.fresh && !x.rare && x.jp ? `第 ${c.got} 種，全部 ${c.all} 種` : esc(x.jp)}</p>
    ${ro() ? '' : `<label class="btn wide${my?.ph ? '' : ' y'}">${my?.ph ? '換一張照片' : '放上拍到的照片'}<input type="file" accept="image/*" data-file="wild" hidden></label>${my ? `<button class="btn wide" data-a="wildDay" style="margin-top:8px">改成別天遇到的</button>` : '<button class="btn wide" data-a="wildSeen" style="margin-top:8px">只有看到，沒拍到</button>'}`}
    ${x.got.map(w => `<div class="li">${w.ph ? `<button class="proof" data-a="photo" data-v="${esc(w.ph)}" aria-label="放大${esc(M(w.by).n)}拍的照片"><img src="${esc(img(w.ph))}" alt="" loading="lazy"></button>` : ''}<div class="g">${esc(M(w.by).n)}${w.ph ? '拍到了' : '看到了'}<small>${md(w.d)}（${wd(w.d)}）${esc(w.t || '')}</small></div></div>`).join('')}${line('去哪裡找', x.where)}${line('行程會經過', wildDays(x))}${line('要注意', x.tip)}`, '', !ro() && !!my && !d.fresh];
};
FILES.wild = async f => { const { sp } = U.d, x = wildOf(sp); if (!x || ro()) return; const p = await keepPhoto(await shrink(f, 1568, 1568, .78), 'receipts'); if (await wildSaved(sp, x.n, p.url)) p.send(); };
Object.assign(A, {
  wild: b => sheet('wild', { sp: b.id, id: wildId(b.id) }), async wildSeen() { const x = wildOf(U.d.sp); if (x && await wildSaved(x.id, x.n)) toast('記下來了，下次再拍'); },
  wildDay() { const sp = U.d.sp, w = T().wild.find(w => w.id === wildId(sp)); if (w) sheet('one', { title: '哪一天遇到的', label: '日期', type: 'date', v: w.d, btn: '儲存', async fn(v) { if (!T().days.some(d => d.date === v)) return fail('請選旅程裡的日期'); await act(t => { const x = t.wild.find(x => x.id === w.id); if (!x) return false; if (x.d !== v) { x.d = v; delete x.t; } }); sheet('wild', { sp, id: w.id }); render(); toast('日期改好了'); return false; } }); },
  wildOwn: () => sheet('one', { title: '加一種別的動物', label: '是什麼動物', v: '', x: 'placeholder="例：烏鴉、雪地上的貓" maxlength="12"', btn: '下一步', async fn(v) { const z = WL.zoo(T()), old = [...z.l, ...z.more].find(x => x.n === v); if (old) sheet('wild', { sp: old.id, id: wildId(old.id) }); else await wildSaved('x_' + Math.random().toString(36).slice(2, 12), v); return false; } })
});
/* ── 連線打牌：把牌桌遊戲開在這裡面，每一局的成績存進這趟旅程 ── */
const coin = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toLocaleString('en-US'), pkOpen = () => ro() ? [] : PK.waiting(T(), me(), Date.now()), pkName = x => { const m = PK.who(T(), x); return m.id === me() ? '我' : m.n; };
const pokerBar = () => pkOpen().slice(0, 1).map(x => `<button class="card votebar pkbar" data-a="pkJoin" data-v="${x.code}">${qi('poker')}<span class="g"><b>${esc(M(x.by).n)}開了一桌牌，等你來</b><small>點一下就坐上去，不用打房號</small></span><span aria-hidden="true">›</span></button>`).join('');
const pkRow = r => { const l = [...r.s].map((s, i) => ({ ...s, i })).sort((a, b) => (b.i === r.w) - (a.i === r.w) || b.p - a.p); return `<div class="pkr"><p class="soft"><span class="num">${esc(r.t || '')}</span>　${PK.GAMES[r.k]}</p><div>${l.map(s => `<span class="${s.i === r.w ? 'win' : ''}${s.bot ? ' bot' : ''}">${s.bot ? '' : face(PK.who(T(), s), 'av sm')}<b>${esc(pkName(s))}</b><i class="num ${gc(s.p)}">${coin(s.p)}</i></span>`).join('')}</div></div>`; };
V.poker = () => {
  const t = T(), k = U.pk || '', l = PK.board(t, k), all = PK.rounds(t, k), any = t.poker.length, md0 = PK.medals(t, me()), got = md0.filter(x => x.who.length).length, rs = [...all].reverse(), show = U.pkAll ? rs : rs.slice(0, 8), days = [...new Set(show.map(r => r.d))], top = l.slice(0, 3);
  const step = x => `<div class="step r${x.rank}" data-rank="${x.rank}">${x.rank === 1 ? CD.crown : ''}${face(M(x.m), 'av lg')}<b>${esc(M(x.m).n)}</b><span class="num sc pksc">${coin(x.c)}</span><div class="base">${x.rank}</div></div>`;
  const door = ro() ? '' : `${pkOpen().map(x => `<section class="card pad pkt">${face(M(x.by), 'av md')}<div class="g"><b>${esc(M(x.by).n)}開了一桌</b><small class="soft">等你來</small></div><button class="btn y" data-a="pkJoin" data-v="${x.code}">加入</button></section>`).join('')}<button class="btn main wide" data-a="pkGo" data-v="open">開一桌</button><p class="soft" style="margin:8px 0 14px">開桌後，旅伴打開這一頁或首頁就會看到，按一下就能坐上來。人不夠的位子由電腦補。</p><button class="btn sm" data-a="pkGo" data-v="hall">進遊戲大廳（自己練牌、換角色）</button>`;
  return back('連線打牌') + `<section>${door}</section>` + (!any ? felt(`${CD.fan()}<p class="t">還沒有戰績</p><p>從這裡開桌，兩個人以上一起打，每一局都會記下來</p>`) : `${seg('pk', k, [['', '全部'], ...Object.entries(PK.GAMES)])}
    ${l.length ? felt(`<div class="podium">${[top[1], top[0], top[2]].filter(Boolean).map(step).join('')}</div>`, 'win') + `<section class="card pad" style="margin-top:14px"><h2>排名<small class="soft">照贏的金幣</small></h2>${l.map(x => `<div class="li"><span class="num pkno">${x.rank}</span>${face(M(x.m), 'av md')}<div class="g">${esc(M(x.m).n)}<small>${x.n} 局贏 ${x.w} 局・勝率 ${Math.round(x.w / x.n * 100)}%${x.best > 1 ? `・最長連贏 ${x.best} 局` : ''}${k ? `・${coin(x.p)} ${PK.UNIT[k]}` : ''}</small></div><span class="num ${gc(x.c)}">${coin(x.c)}</span></div>`).join('')}</section>` : '<div class="empty" style="margin-bottom:18px">這種玩法還沒有戰績</div>'}
    <section><h2>成就<small class="soft">${got} / ${md0.length}</small></h2><div class="stamps pkm">${md0.map(x => `<button class="${x.who.length ? 'on' : ''}" data-a="pkMedal" data-v="${x.id}" aria-label="${esc(x.n)}，${x.who.length ? '有人拿到' : '還沒有人拿到'}"><span class="ic" aria-hidden="true">${x.ic}</span><b>${esc(x.n)}</b>${x.who.length ? `<span class="fs">${x.who.slice(0, 4).map(m => face(M(m), 'av sm')).join('')}</span>` : `<small>${esc(x.say)}</small>`}</button>`).join('')}</div></section>
    ${rs.length ? `<section><h2>每一局<small class="soft">共 ${rs.length} 局</small></h2>${days.map(d => `<div class="card pad" style="margin-bottom:12px"><p class="soft">${md(d)}（${wd(d)}）</p>${show.filter(r => r.d === d).map(pkRow).join('')}</div>`).join('')}${rs.length > 8 ? `<button class="btn wide" data-a="pkAll">${U.pkAll ? '只看最近 8 局' : `看全部 ${rs.length} 局`}</button>` : ''}</section>` : ''}`) + '<p class="soft" style="margin-top:14px">只算從這趟旅程開的桌，而且要兩個人以上一起打。自己跟電腦打的不算，金幣是遊戲裡的分數，不是真的錢。</p>';
};
SH.medal = d => { const x = PK.medals(T(), me()).find(x => x.id === d.v), mine = x.who.includes(me()); return [`${x.ic} ${x.n}`, `<p style="font-size:19px;margin-bottom:12px">${esc(x.say)}</p>${x.who.length ? `<span class="lab">拿到的人</span>${x.who.map(m => `<div class="li">${face(M(m), 'av md')}<div class="g">${esc(M(m).n)}</div></div>`).join('')}` : '<p class="soft">還沒有人拿到，來當第一個</p>'}${mine || x.goal < 2 ? '' : `<p style="margin-top:12px">你目前 <span class="num">${x.at} / ${x.goal}</span></p><div class="prog"><i style="width:${x.at / x.goal * 100}%"></i></div>`}`, '']; };
// 牌桌：同一個網站的遊戲用內嵌的方式開，不會跳出 App。旅程和你是誰用訊息交過去，不放在網址
let TB = null; V.table = () => '';
const pkOwn = by => act(t => { if (!t.table.some(x => x.by === by)) return false; t.table = t.table.filter(x => x.by !== by); });   // 收掉自己開的桌子
function showTable() {
  if (TB) return; const go = U.tb; U.tb = null; if (!go || ro()) { location.replace('#poker'); return; }
  const el = document.createElement('div'); el.className = 'tbl'; el.innerHTML = `<div class="wait"><p>牌桌準備中</p><button class="btn" data-a="pkBye">回旅程</button></div><iframe src="${GAME}?trip" title="薯條三缺一" allow="autoplay; screen-wake-lock; web-share; clipboard-write"></iframe>`; document.body.append(el); document.body.classList.add('tabled');
  TB = { el, f: el.querySelector('iframe'), go, id: sync.id, by: me(), t: setTimeout(() => { const p = el.querySelector('.wait p'); if (p) p.textContent = '載入比較久，請檢查網路'; }, 12000) };
}
function shutTable() { if (!TB) return; const { el, t, id, by, code } = TB; TB = null; clearTimeout(t); el.remove(); document.body.classList.remove('tabled'); if (code && id === sync?.id) pkOwn(by); }
addEventListener('message', e => {
  if (!TB || e.source !== TB.f.contentWindow || e.origin !== location.origin || TB.id !== sync?.id) return; const m = e.data || {}, { by } = TB;
  if (m.pz === 'ready') { clearTimeout(TB.t); TB.el.querySelector('.wait')?.remove(); TB.f.contentWindow.postMessage({ pz: 'trip', key: TB.id, me: { id: by, n: M(by).n }, ...TB.go }, location.origin); }
  if (m.pz === 'open' && /^\d{6}$/.test(m.code)) { TB.code = m.code; act(t => { t.table = [...t.table.filter(x => x.by !== by), { id: 'table:' + m.code, code: m.code, by, at: Date.now() }]; }); }
  if (m.pz === 'end') { const r = PK.take(m.id, m.x, { d: today(), t: now(), at: Date.now(), by }); if (r) act(t => { if (t.poker.some(x => x.id === r.id)) return false; t.poker.push(r); const w = t.table.find(x => x.by === by); if (w) w.at = r.at; }); }
  if (m.pz === 'shut' && TB.code) { TB.code = ''; pkOwn(by); }
  if (m.pz === 'bye') A.pkBye();
});
Object.assign(A, {
  pkGo(b) { U.tb = { go: b.v }; location.hash = 'table'; }, pkJoin(b) { U.tb = { go: 'join', code: b.v }; location.hash = 'table'; }, pkBye() { location.replace('#poker'); },
  pkAll() { U.pkAll = !U.pkAll; render(); }, pkMedal: b => sheet('medal', { v: b.v })
});
// 到站小卡：人到了行程的地點，首頁最上面直接給三個按鈕。照片第一張放在章上，之後的放進自己今天的日記
const arrHid = () => { try { const [d, l] = JSON.parse(ls('arr_' + T().id)); return d === today() ? l : []; } catch { return []; } }, arrNow = () => ro() ? null : ST.arrive(T(), hereP(), today(), arrHid());
const arrCard = x => { if (!x) return ''; const t = T(), n = +!!x.got?.ph + sum(t.diary.filter(y => y.sp === x.id && y.d === today()), y => (y.ph || []).length), w = [x.on ? '' : `原本排在 ${md(x.d)}（${wd(x.d)}）`, x.item?.sub].filter(Boolean).join('・'); return `<section class="card arr"><div class="top">${x.got ? ST.stampSvg(x.got) : `<svg viewBox="0 0 48 48" aria-hidden="true">${ST.glyph(x.ic)}</svg>`}<div class="g"><p>到了</p><h3>${esc(x.n)}</h3>${w ? `<p class="soft">${esc(w)}</p>` : ''}</div><button class="phx" data-a="arrX" data-id="${esc(x.id)}" aria-label="收起來，今天不再顯示">✕</button></div><div class="do"><button data-a="stamp" data-here="1" data-id="${esc(x.id)}" class="${x.got ? 'ok' : ''}">${qi('stamp')}${x.got ? '已蓋章' : '蓋章'}</button><label>${qi('snap')}<span>拍照${n ? `<small> ${n} 張</small>` : ''}</span><input type="file" accept="image/*" capture="environment" data-file="arr" data-id="${esc(x.id)}" hidden></label><button data-a="addFrom" data-id="${esc(x.item?.id)}">${qi('conv')}記帳</button></div></section>`; };
A.arrX = b => { ls('arr_' + T().id, JSON.stringify([today(), [...arrHid(), b.id]])); render(); };
FILES.arr = async (f, { id }) => {
  const s = ST.slots(T()).find(x => x.id === id), d = today(); if (!s || ro()) return; const p = await keepPhoto(await shrink(f, 1568, 1568, .78), 'receipts'); let say = '照片已放在章上';
  if (await act(t => { const x = t.stamp.find(x => x.id === id), y = t.diary.find(y => y.sp === id && y.d === d && y.by === me()); if (!x) { say = '章蓋好了，照片也放上去了'; t.stamp.push({ id, n: s.n, d, ic: s.ic, by: me(), t: now(), ph: p.url }); } else if (!x.ph) x.ph = p.url; else { say = '照片已放進今天的日記'; y ? y.ph = [...(y.ph || []), p.url] : t.diary.push({ id: uid('dy'), d, by: me(), txt: '在' + s.n, ph: [p.url], sp: id }); } })) { p.send(); toast(say); }
};
const putStamp = s => act(t => { if (!t.stamp.some(x => x.id === s.id)) t.stamp.push(s); });
Object.assign(SH, { stamp(d) { const s = T().stamp.find(x => x.id === d.id) || d.s, p = ST.progress(T()); return [d.fresh ? '蓋好了' : s.n, `<div class="bigstamp${d.fresh ? ' fresh' : ''}">${ST.stampSvg(s)}${d.fresh && p.got === p.all ? `<div class="party" aria-hidden="true">${Array.from({ length: 28 }, (_, i) => `<i style="left:${i * 37 % 100}%;background:var(--${FC[i % 4]});animation-delay:${i * 53 % 700}ms"></i>`).join('')}</div>` : ''}</div><p style="text-align:center;font-size:18px">${d.fresh && p.got === p.all ? '全部蓋完了，太厲害了' : esc(s.n)}</p><p class="soft" style="text-align:center;margin-bottom:14px">${md(s.d)}（${wd(s.d)}）${s.t ? ' ' + esc(s.t) : ''}・${esc(M(s.by).n)}蓋的${d.fresh ? `・第 ${p.got} 個章` : ''}</p>${s.ph ? `<img class="full" src="${esc(img(s.ph))}" alt="${esc(s.n)}的照片" style="margin-bottom:14px">` : ''}${ro() ? '' : `<label class="btn wide">${s.ph ? '換一張照片' : '＋ 加一張在這裡拍的照片'}<input type="file" accept="image/*" data-file="stamp" hidden></label>`}`, '', !ro() && !d.fresh]; } });
FILES.stamp = async f => { const { id } = U.d, p = await keepPhoto(await shrink(f, 1568, 1568, .78), 'receipts'); if (await act(t => { const s = t.stamp.find(x => x.id === id); if (!s) return false; s.ph = p.url; }, '照片已加上')) { p.send(); if (dlg.open && U.sheet === 'stamp') sheet(); } };
Object.assign(A, {
  async stamp(b) {
    const s = ST.slots(T()).find(x => x.id === b.id); if (!s) return; if (s.got || ro()) return s.got ? sheet('stamp', { id: s.id, s: s.got }) : toast('旅程已封存，只能查看'); if (b.here) s.d = today(); if (s.d > today()) return toast(`還沒到這一天，${md(s.d)} 再來蓋`);
    const x = { id: s.id, n: s.n, d: s.d, ic: s.ic, by: me(), t: s.d === today() ? now() : '' }; if (await putStamp(x)) { navigator.vibrate?.(40); sheet('stamp', { id: x.id, s: x, fresh: true }); render(); }
  },
  stampOwn: () => sheet('one', { title: '蓋一個自己的章', label: '在哪裡、看到什麼', v: '', x: 'placeholder="例：路邊的狐狸" maxlength="20"', btn: '蓋章', async fn(v) { const x = { id: 'stamp:x_' + uid('s'), n: v, d: C.nearDay(T(), today()), ic: ST.iconOf(v), by: me(), t: now() }; if (!await putStamp(x)) return false; navigator.vibrate?.(40); sheet('stamp', { id: x.id, s: x, fresh: true }); render(); return false; } })
});

/* ── 一起玩：給未來的信、打賭、祕密任務、同一刻、報紙、頒獎 ── */
document.head.insertAdjacentHTML('beforeend', `<style>${PL.PAPER_CSS}</style>`);
const HERE = { k: '', p: null, at: 0, try: 0, ok: false, ask: false }; let told = '', snapWas = '';   // HERE：已經允許定位時，人在行程的哪個地點旁邊
const seenKey = k => `seen_${k}_${T().id}`, nudge = () => PL.nudges(T(), T().me, today(), nowMin(), { open: ls(seenKey('open')), award: ls(seenKey('award')) });
const NUDGE = { snap: n => ['snap', n.now ? '就是現在！大家一起拍一張' : '今天的同一刻還沒拍', n.now ? '拍你正在做的事，二十分鐘內算準時' : `時間是 ${C.toTime(n.at)}，現在補拍還來得及`], quest: () => ['quest', '抽今天的祕密任務', '先不要告訴別人'], open: n => ['cap', `有 ${n.n} 封信可以拆了`, '出發前寫給現在的你們'], award: () => ['award', '頒獎典禮開始了', '看看誰拿到什麼獎'], bet: n => ['bet', `有 ${n.n} 題還沒押`, '押了才看得到別人選什麼'], cap: () => ['cap', '寫一封給未來的信', `${md(T().end)} 才能一起拆開`] };
const playBar = () => { const l = nudge(); return l.length ? `<section class="card plays">${l.map(n => { const [k, a, b] = NUDGE[n.k](n); return `<a href="#${k}" class="${n.now ? 'soon' : ''}">${qi(k)}<span class="g"><b>${a}</b><small>${b}</small></span><span aria-hidden="true">›</span></a>`; }).join('')}</section>` : ''; };
// 今日運勢：自己搖過才看得到，旅伴的也要等旅伴搖過。搖過的存在旅程裡，回憶錄會用到
let shook = 0;
function luckCard() {
  const t = T(), d = today(); if (ro() || d > t.end || !t.members.some(m => m.id === t.me)) return ''; const of = id => t.luck.find(l => l.d === d && l.by === id), x = of(t.me);
  if (!x) return `<button class="card luckbar" data-a="luckDraw">${LUCK_ART}<span class="g"><b>今日運勢</b><small>搖一支籤，看今天的手氣</small></span><span class="btn sm y" aria-hidden="true">搖籤</span></button>`;
  const rest = t.members.filter(m => m.id !== t.me), tag = r => `<span class="tag" style="background:var(--${r?.bg || 'card'})">${esc(r?.rank || '還沒搖')}</span>`;
  return `<section class="card luck${Date.now() - shook < 1200 ? ' fresh' : ''}"><div class="top"><div class="rank" style="background:var(--${x.bg})">${[...x.rank].map(c => `<span>${c}</span>`).join('')}</div><div class="g"><p class="soft num">${md(d)} 今日運勢</p><h3>${esc(x.line)}</h3></div></div><dl><div><dt>幸運色</dt><dd><i style="background:${x.color[1]}"></i>${x.color[0]}</dd></div><div><dt>幸運小物</dt><dd>${x.item}</dd></div><div><dt>幸運時刻</dt><dd class="num">${C.toTime(x.hour * 60)}</dd></div></dl>${rest.length ? `<div class="mates">${rest.map(m => `<span>${face(m)}${esc(m.n)} ${tag(of(m.id))}</span>`).join('')}</div>` : ''}</section>`;
}
const LUCK_ART = '<svg viewBox="0 0 44 52" aria-hidden="true"><g stroke="#3E3A39" stroke-width="2.500" stroke-linejoin="round" stroke-linecap="round"><path d="M14 18L9 4l5-1 5 15M21 18V2h5v16M29 18l5-13 5 2-5 13" fill="#FBE7C6"/><path d="M7 18h30l-3 31H10z" fill="#E8604C"/><path d="M14 26h16v15H14z" fill="#fff"/><path d="M18 31h8M22 28.500v10M18.500 38.500h7" fill="none"/></g></svg>';
function agoCard() {
  const t = T(), x = PL.yearsAgo(t, today()); if (!x) return ''; const s = x.txt.split('\n')[0];
  return `<section class="card ago">${x.pic ? `<button data-a="photo" data-v="${esc(x.pic)}" aria-label="放大照片"><img src="${esc(img(x.pic))}" alt=""></button>` : ''}<div class="pad"><p class="soft">${x.y} 年前的今天・${x.no ? `第 ${x.no} 天` : '行前'}${x.day.area ? '・' + esc(x.day.area) : ''}</p><h3>${esc(x.day.title || '那天你們在旅行')}</h3>${s ? `<p>「${esc([...s].length > 60 ? [...s].slice(0, 60).join('') + '…' : s)}」</p>` : ''}${x.n ? `<p class="soft num">那天花了 ${nt(x.twd)}，共 ${x.n} 筆</p>` : ''}<div class="row" style="margin-top:10px"><button class="btn sm" data-a="paperAt" data-v="${x.date}">看那天的報紙</button><a class="btn sm" href="#memoir">打開回憶錄</a></div></div></section>`;
}
const hereP = () => HERE.p && Date.now() - HERE.at < 18e5 && today() >= T().start && today() <= T().end ? HERE.p : null;   // 半小時內抓到的才算
// 人最靠近哪個天氣地區；不是把位置拿去查天氣，是挑旅程裡本來就有的那幾個。hereWx 還要有現在的天氣才算
const hereAt = () => { const p = hereP(); return p && G2.closest(wxList(T()), p, 40); }, hereArea = () => { const w = hereAt(); return w ? w.area || '' : null; }, hereWx = () => { const w = hereAt(); return w && fresh(WX[wxKey(w)]) ? w : null; };
const hereGet = say => navigator.geolocation.getCurrentPosition(r => {
  if (!has()) return; const old = hereArea(); Object.assign(HERE, { p: [r.coords.latitude, r.coords.longitude], at: Date.now(), ok: true, ask: false }); HERE.k = SC.nearKind(T(), HERE.p); if (hereArea() !== old) loadWx(); render(); if (say && view() !== 'drive' && !G2.around(T(), HERE.p, null)) toast('離行程的地點還很遠，封面先照行程顯示');
}, e => { if (e.code === 1) { HERE.ok = HERE.ask = false; render(); } if (say) toast(HERE_ERR[e.code] || '現在抓不到位置'); /* 自己更新時抓不到，就照行程 */ }, view() === 'drive' ? { enableHighAccuracy: true, timeout: 14000, maximumAge: 1e4 } : { timeout: 15000, maximumAge: 12e4 });
Object.assign(A, { hereOn() { toast('正在找你的位置'); hereGet(true); }, buzz(b) { const x = buzzes().find(x => x.id === b.id); if (!x) return; buzzDone([x]); if (x.go === 'today') { render(); $('.luckbar')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); } else { if (x.go === 'money') U.money = 'list'; location.hash = x.go; } } });
// 每 15 秒看一次：同一刻到了就提醒；允許過定位的手機，順便看人在哪個地點旁邊
function playTick() {
  if (!has()) return; sunTick(); const t = T(), d = today(), s = PL.snapState(t, t.me, d, nowMin())?.k || ''; if (s !== snapWas) { snapWas = s; render(); }
  if (s === 'now' && !ro() && told !== t.id + d && tip.hidden && !dlg.open) { told = t.id + d; navigator.vibrate?.([60, 60, 60]); if (view() !== 'snap') toast('就是現在！拍一張你正在做的事', () => { location.hash = 'snap'; }, '去拍'); }
  if (d < t.start || d > t.end || Date.now() - HERE.try < (view() === 'drive' ? 14e3 : 18e4) || !navigator.geolocation) return; HERE.try = Date.now(); if (HERE.ok) return hereGet();   // 三分鐘更新一次，副駕模式每 15 秒
  const ask = v => { if (HERE.ask !== v) { HERE.ask = v; render(); } }; (navigator.permissions?.query({ name: 'geolocation' }) || Promise.reject()).then(p => p.state === 'granted' ? hereGet() : ask(p.state === 'prompt'), () => ask(true));   // 沒允許過的，不自己跳出詢問，等人按
}
const env = open => `<svg viewBox="0 0 120 84" aria-hidden="true"><rect x="6" y="20" width="108" height="60" rx="6" fill="#FFF8EA" stroke="#3E3A39" stroke-width="3"/>${open ? '<path d="M8 24L60-2 112 24" fill="#FBE1DB" stroke="#3E3A39" stroke-width="3" stroke-linejoin="round"/><path d="M20 26V6h80v20L60 56z" fill="#fff" stroke="#3E3A39" stroke-width="3" stroke-linejoin="round"/><path d="M32 18h56M32 28h40" stroke="#C9BFB0" stroke-width="3" stroke-linecap="round"/><path d="M8 24l52 34 52-34" fill="none" stroke="#3E3A39" stroke-width="3" stroke-linejoin="round"/>' : '<path d="M8 24l52 34 52-34" fill="#FBE1DB" stroke="#3E3A39" stroke-width="3" stroke-linejoin="round"/><circle cx="60" cy="54" r="12" fill="#E8604C" stroke="#3E3A39" stroke-width="3"/><path d="M60 60c-5-3-7-6-6-8 1-2 4-2 6 0 2-2 5-2 6 0 1 2-1 5-6 8z" fill="#fff"/>'}</svg>`;
const manyMem = () => T().members.length > 1, inTrip = d => d >= T().start && d <= T().end;
Object.assign(V, {
  cap() {
    const t = T(), d = today(), l = PL.letters(t, t.me, d), to = c => c.to ? '給' + esc(M(c.to).n) : '給大家', can = !ro() && d < t.end;
    return back('給未來的信') + `<section class="card pad" style="background:var(--yellow-l)"><p>${d < t.end ? `現在寫一段話，或猜一件會發生的事。信會鎖到旅程最後一天 <b class="num">${md(t.end)}</b>，再一起拆開。` : '今天可以拆信了。'}</p>${d < t.end ? `<p class="soft num">還有 ${diffDay(d, t.end)} 天</p>` : ''}</section>${can ? '<button class="btn main wide" data-a="cap" style="margin-bottom:18px">＋ 寫一封信</button>' : ''}
      ${l.map(c => `<div class="card letter">${env(c.open)}<div class="g"><b>${esc(M(c.by).n)}寫${to(c)}</b><small class="soft">${c.open ? '可以拆了' : d >= t.end ? '只有收信的人能拆' : '封起來了'}</small></div>${c.open ? `<button class="btn sm y" data-a="capShow" data-id="${esc(c.id)}">拆開</button>` : c.by === t.me && can ? edit('cap', c.id, '修改這封信') : ''}</div>`).join('') || '<div class="empty">還沒有信。猜猜誰會第一個喊冷？</div>'}`;
  },
  bet() {
    const t = T(), d = today(), l = PL.bets(t, t.me, d).sort((a, b) => a.done - b.done), sc = PL.score(t), idea = ro() ? [] : betIdeas(t);
    const card = b => `<section class="card pad betc"><div style="display:flex;gap:8px;align-items:start"><h3 style="flex:1">${esc(b.q)}</h3>${!b.done && b.by === t.me ? edit('bet', b.id, '修改題目') : ''}</div><p class="soft">${esc(M(b.by).n)}出題・${b.n} 人押了${b.d && !b.done ? `・${md(b.d)} 揭曉` : ''}</p>
      ${b.opts.map((o, i) => { const who = b.who[o] || []; return `<button class="opt${b.done && o === b.ans ? ' ans' : ''}" data-a="betPick" data-id="${esc(b.id)}" data-i="${i}" aria-pressed="${b.mine === o}" ${b.lock || ro() ? 'disabled' : ''}><span class="g">${esc(o)}${b.done && o === b.ans ? '<small>答案</small>' : ''}</span>${who.length ? stack(who) : ''}</button>`; }).join('')}
      ${b.done ? `<p style="margin-top:10px"><b>${b.right.length ? esc(b.right.map(k => M(k).n).join('、')) + ' 猜對了' : '沒有人猜對'}</b></p>` : `<p class="soft" style="margin-top:8px">${b.show ? b.lock ? '不能再改了，等公布答案' : '按別的可以改，再按一次收回' : b.lock ? '已經截止' : '押了才看得到別人選什麼'}</p>`}${ro() ? '' : `<button class="btn sm" data-a="betAns" data-id="${esc(b.id)}" style="margin-top:8px">${b.done ? '改答案' : '公布答案'}</button>`}</section>`;
    return back('打賭') + (sc.length ? `<section class="card pad" style="background:var(--yellow-l)"><h2 style="margin-top:0">猜對次數</h2>${sc.map(x => `<div class="li">${face(M(x.id))}<div class="g">${esc(M(x.id).n)}</div><b class="num">${x.ok} / ${x.all}</b></div>`).join('')}</section>` : '') + (ro() ? '' : `<button class="btn main wide" data-a="bet" style="margin-bottom:14px">＋ 出一題</button>`) + (l.map(card).join('') || '<div class="empty">還沒有題目。猜輸的請吃冰淇淋</div>') + (idea.length ? `<section style="margin-top:22px"><h2>現成的題目<small class="soft num">${idea.length} 題</small></h2>${[...new Set(idea.map(x => x.g))].map((g, n) => { const a = idea.filter(x => x.g === g); return fold('bet' + g, `<span class="g">${g}</span><small class="num">${a.length} 題</small>`, 'yellow-l', `<div class="chips">${a.map(x => `<button data-a="betIdea" data-q="${esc(x.q)}">${esc(x.q)}</button>`).join('')}</div>`, !n); }).join('')}</section>` : '');
  },
  quest() {
    const t = T(), d = today(), l = PL.quests(t, t.me, d, nowMin()), my = l.find(q => q.d === d && q.by === t.me), rest = l.filter(q => q !== my), days = [...new Set(rest.map(q => q.d))], doneN = l.filter(q => q.ok && q.by === t.me).length, proof = q => { const ph = q.ok && t.stamp.find(s => s.id === `stamp:x_q:${q.d}:${q.by}`)?.ph; return ph ? `<button class="proof" data-a="photo" data-v="${esc(ph)}" aria-label="放大${esc(M(q.by).n)}的證明照片"><img src="${esc(img(ph))}" alt="" loading="lazy"></button>` : ''; };
    const top = ro() ? '' : !inTrip(d) ? `<div class="empty" style="margin-bottom:18px"><p>${d < t.start ? `${md(t.start)} 出發那天開始，每人每天可以抽一張` : '旅程結束了，任務也結束了'}</p></div>` : !my ? `<section class="mcard down"><p>今天的任務</p><span aria-hidden="true">？</span><button class="btn main" data-a="qDraw">抽一張</button></section>` : `<section class="mcard${my.ok ? ' ok' : ''}"><p>${my.ok ? '任務完成' : '你的祕密任務'}</p><h3>${esc(my.t)}</h3>${my.ok ? proof(my) + '<p>集章冊多了一個章</p>' : `<div class="row" style="justify-content:center"><label class="btn y">拍照完成<input type="file" accept="image/*" capture="environment" data-file="quest" hidden></label><label class="btn">選照片<input type="file" accept="image/*" data-file="quest" hidden></label></div><p>要有照片才算完成，旅伴看得到</p>${my.sw ? '' : '<button class="btn sm" data-a="qSwap" style="margin-top:10px">換一張（只能換一次）</button>'}<p style="margin-top:10px">晚上九點才會公布給大家看</p>`}</section>`;
    return back('祕密任務') + top + (doneN ? `<p class="soft num" style="text-align:center;margin:-6px 0 16px">你完成了 ${doneN} 個</p>` : '') + days.map(x => `<section><h2>${md(x)}（${wd(x)}）</h2><div class="card pad">${rest.filter(q => q.d === x).map(q => `<div class="li">${av(q.by)}<div class="g">${q.t ? esc(q.t) : '祕密，晚上九點公布'}<small>${esc(M(q.by).n)}</small></div>${proof(q)}${q.ok ? '<span class="tag" style="background:var(--green-l)">完成</span>' : q.d < d ? '<span class="tag">沒完成</span>' : ''}</div>`).join('')}</div></section>`).join('');
  },
  snap() {
    const t = T(), d = today(), s = PL.snapState(t, t.me, d, nowMin()), r = PL.rolls(t).reverse(), shoot = x => `<label class="btn main wide">${x}<input type="file" accept="image/*" capture="environment" data-file="snap" hidden></label>`;
    const top = ro() ? '' : !s ? `<div class="empty" style="margin-bottom:18px"><p>${d < t.start ? '旅程開始後，每天會有一個神祕時間，大家同時拍一張' : '旅程結束了'}</p></div>` : `<section class="card pad snapc ${s.k}">${s.k === 'wait' ? '<h3>今天的時間還沒到</h3><p>早上十點到晚上八點之間，會突然出現。App 開著就會提醒你。</p>' : s.k === 'done' ? '<h3>今天拍好了</h3><p>看看其他人在做什麼</p>' : `<h3>${s.k === 'now' ? '就是現在！' : `今天是 ${C.toTime(s.at)}`}</h3><p>${s.k === 'now' ? '不用擺姿勢，拍你正在做的事' : '錯過了也可以補拍，會標出晚了多久'}</p>${shoot(s.k === 'now' ? '拍一張' : '補拍一張')}`}</section>`;
    return back('同一刻') + top + r.map(x => `<section><h2>${md(x.d)}（${wd(x.d)}）<span class="soft num">${C.toTime(x.at)}</span></h2><div class="snaps" style="--n:${Math.min(3, x.cells.length)}">${x.cells.map(c => `<figure>${c.ph ? `<button data-a="photo" data-v="${esc(c.ph)}" aria-label="放大${esc(M(c.m).n)}的照片"><img src="${esc(img(c.ph))}" alt="" loading="lazy"></button>` : `<span class="none">${x.d === d ? '還沒拍' : '沒拍到'}</span>`}<figcaption>${esc(M(c.m).n)}${c.late ? `<small>晚 ${X.span(c.late)}</small>` : ''}</figcaption>${c.ph && c.m === t.me && !ro() ? `<button class="phx" data-a="snapDel" data-id="${esc(c.id)}" aria-label="刪除這張">✕</button>` : ''}</figure>`).join('')}</div></section>`).join('') + (r.length ? '<button class="btn wide" data-a="snapRoll">存成一張長圖</button>' : '');
  },
  paper() {
    const t = T(), l = PL.issues(t, today()); if (!l.length) return back('旅行報紙') + '<div class="empty">還沒有出刊。有記帳、寫日記、蓋章或拍照的那天，就會自動排成一張報紙</div>'; const d = l.includes(U.pd) ? U.pd : l.at(-1);
    return back('旅行報紙') + (l.length > 1 ? `<div class="days">${l.map(x => `<button data-a="ui" data-k="pd" data-v="${x}" aria-pressed="${x === d}"><b class="num">${md(x)}</b>${wd(x)}</button>`).join('')}</div>` : '') + `<div class="card" style="overflow:hidden;margin-bottom:16px">${PL.paperHtml(paperOf(d), t, img)}</div><button class="btn wide" data-a="paperAll">${l.length > 1 ? `${l.length} 天全部存成一本 PDF` : '存成 PDF'}</button><p class="soft" style="margin-top:8px">照片和標題來自當天的日記、帳目和集章，多記一點，新聞就越多</p>`;
  },
  award() {
    const t = T(), l = PL.awards(t), d = today(), i = U.aw ?? -1, x = l[i], list = a => `<section class="card pad">${a.map(x => `<div class="li"><span aria-hidden="true">🏆</span><div class="g">${esc(x.t)}<small>${esc(x.why)}</small></div><span class="awho">${stack(x.who)}<small>${esc(x.who.map(k => M(k).n).join('、'))}</small></span></div>`).join('')}</section>`;
    if (d < t.end && !U.reh) return back('頒獎典禮') + `<section class="stage"><h3>${md(t.end)} 揭曉</h3><p>旅程最後一天，用大家的帳目、照片、集章和任務，頒出各種獎，每個人都有</p><button class="btn y" data-a="awGo" data-v="1">先彩排看看</button></section>`;
    if (i < 0) return back('頒獎典禮') + `<section class="stage"><h3>${esc(t.name)}</h3><p>${U.reh ? '彩排：照目前的紀錄算，之後還會變' : `今天要頒 ${l.length} 個獎`}</p><button class="btn y" data-a="awGo" data-v="2">開始頒獎</button></section>`;
    if (!x) return back('頒獎典禮') + `<section class="stage"><h3>典禮結束</h3><p>${U.reh ? '這是彩排，結果還會變' : '謝謝每一位得獎的人'}</p></section>${list(l)}<div class="row"><button class="btn y" data-a="awSend">傳給旅伴</button><button class="btn" data-a="awGo" data-v="0">重看一次</button></div>`;
    return back('頒獎典禮') + `<section class="stage reveal" data-i="${i}"><p class="num">第 ${i + 1} 個獎，共 ${l.length} 個</p><h3>${esc(x.t)}</h3><p>得獎的是</p><div class="win">${x.who.map(k => `<span>${face(M(k), 'av xl')}<b>${esc(M(k).n)}</b></span>`).join('')}<p>${esc(x.why)}</p></div><div class="party" aria-hidden="true">${Array.from({ length: 24 }, (_, j) => `<i style="left:${j * 37 % 100}%;background:var(--${FC[j % 4]});animation-delay:${900 + j * 53 % 600}ms"></i>`).join('')}</div><button class="btn y" data-a="awNext">${i + 1 < l.length ? '下一個獎' : '看全部結果'}</button></section>`;
  }
});
const paperOf = d => { const old = T().sky.find(x => x.d === d); if (old) return PL.paper(T(), d, old); const p = wxFor(T().days.find(x => x.date === d)?.area || ''), w = p && WX[wxKey(p)]?.d?.[d]; return PL.paper(T(), d, w && !w.y ? w : null); };
Object.assign(SH, {
  cap: d => [d.id ? '修改這封信' : '寫一封信', (manyMem() ? `<span class="lab">寫給誰</span>${chips('to', [['', '大家'], ...T().members.filter(m => m.id !== T().me).map(who)], d.to)}` : '') + area('想說什麼', 'txt', d.txt, 'maxlength="2000" style="min-height:200px" placeholder="例：我猜小美會第一個喊冷。希望這趟大家都平安開心。"') + `<p class="soft">${md(T().end)} 之前只有你看得到內容</p>`, '封起來', d.id],
  capShow: d => [`${M(d.by).n}的信`, `<div class="paperl"><p>${esc(d.txt)}</p><p class="soft num" style="text-align:right;margin-top:14px">${esc(M(d.by).n)}${d.d ? `<br>寫於 ${md(d.d)}` : ''}</p></div>`],
  bet: d => [d.id ? '修改題目' : '出一題', field('問題', 'q', d.q, 'text', 'maxlength="40" placeholder="例：看得到流冰嗎？"') + area('選項（一行一個）', 'opt', d.opt, 'style="min-height:110px"') + field('哪一天揭曉（可不填）', 'd', d.d, 'date') + '<p class="soft">到了那天就不能再改，等人公布答案。</p>', '儲存', d.id],
  betAns: d => ['公布答案', `<p style="margin-bottom:10px;font-size:18px">${esc(d.q)}</p>${chips('ans', d.opts.map(o => [o, o]), d.ans)}`, '公布']
});
Object.assign(SV, {
  cap(d) { if (!d.txt.trim()) return fail('寫點什麼再封起來'); return act(t => upsert(t.cap, { id: d.id || uid('cap'), by: me(), to: d.to, txt: d.txt.trim(), d: d.d || today() }), '已經封起來了'); },
  bet(d) { const opts = [...new Set(d.opt.split('\n').map(x => x.trim().slice(0, 24)).filter(Boolean))]; if (!d.q.trim()) return fail('請填問題'); if (opts.length < 2) return fail('至少要有兩個不一樣的選項'); if (opts.length > 8) return fail('選項最多 8 個'); return act(t => upsert(t.bet, { id: d.id || uid('bt'), by: d.by || me(), q: d.q.trim(), opts, d: d.d }), '已儲存'); },
  betAns(d) { if (!d.opts.includes(d.ans)) return fail('請選答案'); return act(t => { const b = t.bet.find(b => b.id === d.id); if (!b) return false; b.ans = d.ans; b.ad = today(); }, '答案公布了'); }
});
// 雪地的題目看今天要去的地方有沒有雪，不看行李清單（行李是每個人自己選的）
const snowHere = () => { const w = sunSpot(today())?.w, c = w && WX[wxKey(w)], n = fresh(c) ? c.now : null; return SC.snowy(n?.snow ?? (n?.depth == null ? null : n.depth * 100), sceneNow('')); };
const byCar = t => t.days.some(d => d.items.some(i => (i.tr || []).some(x => rideOf(x) === 'car'))), betIdeas = t => PL.ideas(t, BETS, { today: today(), cold: snowHere(), car: byCar(t) });
const drawOne = (t, not) => PL.draw(t, MISSIONS, Math.random, { cold: snowHere(), car: byCar(t), here: PL.hereOf(t, today()), not }), myQ = t => t.quest.find(q => q.d === today() && q.by === me());
const finish = ph => act(t => { const q = myQ(t); if (!q || q.ok) return false; q.ok = true; const n = [...q.t]; t.stamp.push({ id: `stamp:x_q:${q.d}:${q.by}`, n: n.length > 9 ? n.slice(0, 9).join('') + '…' : q.t, d: q.d, ic: ST.iconOf(q.t), by: q.by, t: now(), ph }); }, '任務完成，集章冊多了一個章');
Object.assign(FILES, {
  async quest(f) { const p = await keepPhoto(await shrink(f, 1568, 1568, .78), 'receipts'); if (await finish(p.url)) p.send(); },
  async snap(f) {
    const d = today(), n = nowMin(), s = PL.snapState(T(), T().me, d, n); if (!s || !['now', 'late'].includes(s.k)) return toast('現在不能拍'); const p = await keepPhoto(await shrink(f, 1200, 1200, .78), 'receipts');
    if (await act(t => { if (t.snap.some(x => x.d === d && x.by === me())) return false; t.snap.push({ id: `snap:${d}:${me()}`, d, by: me(), ph: p.url, t: C.toTime(n), at: s.at }); }, s.k === 'now' ? '拍到了，很準時' : '補拍好了')) p.send();
  }
});
Object.assign(A, {
  cap: b => sheet('cap', { to: '', txt: '', ...T().cap.find(c => c.id === b.id) }), capShow(b) { ls(seenKey('open'), '1'); const c = PL.letters(T(), T().me, today()).find(c => c.id === b.id); if (c?.open) sheet('capShow', c); },
  bet(b) { const x = T().bet.find(x => x.id === b.id); sheet('bet', x ? { id: x.id, by: x.by, q: x.q, opt: x.opts.join('\n'), d: x.d || '' } : { q: '', opt: '會\n不會', d: '' }); }, betIdea(b) { const x = betIdeas(T()).find(x => x.q === b.q); if (x) sheet('bet', { q: x.q, opt: x.opts.join('\n'), d: x.d }); },
  betAns: b => sheet('betAns', { ...T().bet.find(x => x.id === b.id) }),
  betPick(b) { act(t => { const x = PL.bets(t, me(), today()).find(x => x.id === b.id), v = x?.opts[b.i]; if (!x || x.lock || !v) return false; const id = `pick:${x.id}:${me()}`, had = t.pick.find(p => p.id === id)?.v; t.pick = t.pick.filter(p => p.id !== id); if (had !== v) t.pick.push({ id, bet: x.id, by: me(), v }); }); },
  luckDraw() { shook = Date.now(); navigator.vibrate?.([30, 60, 30, 60, 60]); act(t => { const d = today(), id = `luck:${d}:${me()}`; if (t.luck.some(l => l.id === id)) return false; t.luck.push({ id, d, by: me(), t: now(), ...PL.luck(t, me(), d, LUCK, snowHere()) }); }); },
  qDraw: () => act(t => { if (myQ(t)) return false; t.quest.push({ id: `quest:${today()}:${me()}`, d: today(), by: me(), t: drawOne(t) }); }), qSwap: () => act(t => { const q = myQ(t); if (!q || q.ok || q.sw) return false; q.t = drawOne(t, q.t); q.sw = true; }, '換好了，這張不能再換'),
  snapDel: b => act(t => { t.snap = t.snap.filter(s => s.id !== b.id); }, '已刪除'), async snapRoll() { toast('正在拼圖'); const b = await drawRoll(), n = cleanName(T().name) + ' 同一刻.png', f = new File([b], n, { type: 'image/png' }); if (navigator.canShare?.({ files: [f] })) try { return await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') return; } download(n, b); toast('長圖已下載'); },
  paperAt(b) { U.pd = b.v; location.hash = 'paper'; }, paperAll: () => printHtml(PL.bookHtml(T(), PL.issues(T(), today()).map(paperOf), img), '日報'),
  awGo(b) { if (b.v === '1') { U.reh = true; U.aw = -1; } else U.aw = 0; if (today() >= T().end) { U.reh = false; ls(seenKey('award'), '1'); } render(1); }, awNext() { U.aw++; navigator.vibrate?.(30); render(1); }, awSend: () => sendText(PL.awardText(T()))
});
// 每天一排，拼成一張長圖
async function drawRoll() {
  const t = T(), r = PL.rolls(t), W = 1080, per = Math.min(3, t.members.length), s = Math.min(520, (W - 60 - (per - 1) * 16) / per), rows = Math.ceil(t.members.length / per), dayH = 70 + rows * (s + 52), H = 150 + r.length * dayH, c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d'), F = 'Huninn,"PingFang TC","Microsoft JhengHei",sans-serif', ink = '#3E3A39';
  await document.fonts?.load('40px Huninn', t.name + t.members.map(m => m.n).join('') + '同一刻沒拍到0123456789/:（）日一二三四五六').catch(() => {}); g.fillStyle = '#FFFCF6'; g.fillRect(0, 0, W, H); g.strokeStyle = ink; g.lineWidth = 5; const put = (x, y, z, v, w) => { g.fillStyle = ink; g.font = `${z}px ${F}`; g.fillText(v, x, y, w); }; put(30, 88, 58, `${t.name}・同一刻`, W - 60);
  for (const [i, x] of r.entries()) {
    const y = 150 + i * dayH; put(30, y + 40, 36, `${md(x.d)}（${wd(x.d)}）${C.toTime(x.at)}`, W - 60);
    for (const [j, q] of x.cells.entries()) { const px = 30 + j % per * (s + 16), py = y + 64 + Math.floor(j / per) * (s + 52); g.save(); g.beginPath(); g.roundRect(px, py, s, s, 24); g.fillStyle = '#EFE7DA'; g.fill(); g.clip(); let b = null; if (q.ph) try { b = await loadImg(q.ph); } catch { /* 這張讀不到就留空 */ } if (b) { const k = Math.max(s / b.width, s / b.height); g.drawImage(b, px + (s - b.width * k) / 2, py + (s - b.height * k) / 2, b.width * k, b.height * k); } else put(px + 24, py + s / 2, 30, '沒拍到', s - 48); g.restore(); g.stroke(); put(px + 6, py + s + 34, 28, M(q.m).n, s - 12); }
  }
  return new Promise(ok => c.toBlob(ok, 'image/png'));
}

/* ── 手機通知 ── */
const PS = { s: '', busy: false }; let goTrip = '', told2 = 0;
const quiet = () => Promise.race([PU.turnOff(), new Promise(r => setTimeout(r, 4000))]).catch(() => { /* 沒網路就算了，手機已經不收 */ });   // 登出前關掉，下一個人才不會收到上一個人的通知
async function loadPush() { const s = await PU.state(user.id); if (s !== PS.s) { PS.s = s; if (['push', 'today'].includes(view())) render(); } }
// 告訴雲端每天在哪個市町村，晚上才查得到明天的警報。十分鐘看一次，有變才會真的送出
async function tellPlaces(now) {
  if (!has() || !user || !navigator.onLine || !now && Date.now() - told2 < 6e5 || await PU.state(user.id) !== 'on') return; told2 = Date.now(); const t = T(), files = {}, l = [], seen = {};
  if (inJP() && !t.archived && PU.prefOn('warn')) for (const d of t.days.filter(d => d.date >= today())) { const a = d.area || '', p = wxFor(a); if (!p) continue; const k = awKey(p); try { const w = k in seen ? seen[k] : seen[k] = await townOf(p, files); if (w?.f) l.push({ d: d.date, n: a || W.nameOf(w.m.m, w.codes), office: w.f, codes: w.codes }); } catch { return; /* 查不到就保留上次存的，下次再試 */ } }
  await PU.save(user.id, { [t.id]: l }).catch(e => console.warn(e));
}
// 首頁提醒：手機規定要本人按一次「允許」，所以請還沒開的人在這裡按。說過不用、自己關掉、被手機擋住、旅程結束都不再提
function pushCard() {
  if (!['off', 'home'].includes(PS.s) || ls('push_no') === user.id || T().archived || today() > T().end) return ''; const dis = PS.busy ? 'disabled' : '';
  return `<section class="card pad pushcard"><h3>旅程有事，手機會通知你</h3><p class="soft">${PS.s === 'home' ? 'iPhone 要先把這個網頁加入主畫面才收得到' : '同一刻、等你投票、氣象警報。晚上十點到早上七點不會吵你'}</p><div class="row">${PS.s === 'home' ? '<a class="btn y" href="#push">看怎麼做</a>' : `<button class="btn y" data-a="pushOn" ${dis}>${PS.busy ? '正在開啟' : '開啟通知'}</button>`}<button class="btn" data-a="pushNo" ${dis}>不用了</button></div></section>`;
}
const roadMail = () => !has() || !inJP() || !wxList(T()).some(PU.ROADMAIL.covers) ? '' : `<section class="roadmail"><h2>封路通知信</h2><div class="card pad"><p>App 不會通知封路。北海道開發局有免費的通知信，國道和高速公路封閉、解除時會寄給你。</p><ol class="steps"><li>按「寄登記信」，空白的信直接寄出去</li><li>幾分鐘後收到回信，打開裡面的網址</li><li>選「よく使われる経路」（常走路線），填出發地和目的地</li></ol><p class="soft">信是日文的。北海道道、市區道路不在裡面，開車前還是要看「當地現況」的「查道路封閉」。</p><div class="row" style="margin-top:10px"><a class="btn y" href="mailto:${PU.ROADMAIL.to}">寄登記信</a><a class="btn" target="_blank" rel="noopener" href="${PU.ROADMAIL.page}">官方說明</a></div></div></section>`;
const pushDo = f => async b => { if (PS.busy) return; PS.busy = true; render(); try { await f(b); } catch (e) { toast(e.message); } PS.busy = false; PS.s = await PU.state(user.id); render(); };
V.push = () => {
  const s = PS.s, dis = PS.busy ? 'disabled' : '', say = (h, p) => `<section class="card pad" style="background:var(--yellow-l)"><h3>${h}</h3>${p}</section>`, kinds = b => `<section><h2>會通知什麼</h2><div class="card pad">${PU.KINDS.map(([k, n, x]) => `<div class="li"><div class="g">${n}<small>${x}</small></div>${b ? `<button class="btn sm${PU.prefOn(k) ? ' y' : ''}" data-a="pushSet" data-v="${k}" aria-pressed="${PU.prefOn(k)}" aria-label="${n}" ${dis}>${PU.prefOn(k) ? '開' : '關'}</button>` : ''}</div>`).join('')}</div><p class="soft" style="margin-top:12px">晚上十點到早上七點不會吵你。記帳不會通知。</p></section>`;
  return back('通知') + ({
    '': '<p class="soft">正在檢查</p>',
    home: say('iPhone 要先加入主畫面', `<ol class="steps"><li>用 Safari 打開這個網頁</li><li>按分享按鈕，選「加入主畫面」</li><li>從主畫面的圖示打開，再回到這一頁</li></ol><p class="soft">系統要 iOS 16.4 以上。從主畫面打開要重新登入一次${guest() ? '；你是免註冊加入的，請用邀請碼加入，再選自己的名字' : ''}。</p>`),
    none: say('這個瀏覽器收不到通知', '<p>如果是從 LINE 點進來的，請改用 Chrome 或 Safari 打開。</p>'),
    denied: say('通知被手機擋住了', '<p>到手機的設定，找到這個 App 或瀏覽器，把「通知」打開，再回來這裡。</p>'),
    off: `<button class="btn main wide" data-a="pushOn" style="margin-bottom:18px" ${dis}>${PS.busy ? '正在開啟' : '開啟通知'}</button>` + kinds(),
    on: `<section class="card pad" style="background:var(--green-l)"><h3>這支手機會收到通知</h3><button class="btn" data-a="pushTest" style="margin-top:10px" ${dis}>傳一則測試通知</button></section>` + kinds(1) + `<button class="btn wide" data-a="pushOff" ${dis}>關閉這支手機的通知</button>`
  })[s] + roadMail();
};
Object.assign(A, {
  pushOn: pushDo(async () => { await PU.turnOn(user.id); toast('通知開好了'); tellPlaces(1); }), pushOff: pushDo(async () => { await PU.turnOff(); ls('push_no', user.id); toast('這支手機不再收通知'); }), pushNo() { ls('push_no', user.id); render(); toast('想開的時候，到「更多」的「通知」'); },
  pushSet: pushDo(async b => { await PU.toggle(user.id, b.v); if (b.v === 'warn') tellPlaces(1); }), pushTest: pushDo(async () => { await PU.test(); toast('送出了，幾秒內會跳出來'); })
});

/* ── 旅行影片 ── */
const filmPics = t => [...t.stamp.filter(s => s.ph).map(s => ({ u: s.ph, cap: s.n, d: s.d })), ...t.wild.filter(s => s.ph).map(s => ({ u: s.ph, cap: s.n, d: s.d })), ...t.exps.filter(e => e.photo && !isReceipt(e)).map(e => ({ u: e.photo, cap: e.name, d: e.date })), ...t.diary.flatMap(d => (d.ph || []).map(u => ({ u, cap: '', d: d.d }))), ...t.snap.map(s => ({ u: s.ph, cap: '同一刻', d: s.d }))];
const filmKind = t => U.fo.kind || (today() <= t.start ? 'soon' : 'past'), filmPlan = t => FM.script(t, { kind: filmKind(t), today: today(), pics: filmPics(t), money: U.fo.money === '1' });
function stopFilm(why) { const f = U.film; if (!f) return; U.film = null; f.stop?.abort(); f.ctx?.close().catch(() => {}); if (f.url) URL.revokeObjectURL(f.url); if (why && f.on) toast(why); }
V.film = () => {
  const t = T(), f = U.film; if (f?.on) return back('旅行影片') + `<div class="card filmbox"><div id="filmSlot"></div></div><div class="prog" style="margin:16px 0 8px"><i id="filmBar" style="width:0"></i></div><p id="filmMsg" class="soft">正在準備照片和地圖</p><p class="soft" style="margin-bottom:12px">播完就做好了，請停在這個畫面</p><button class="btn wide" data-a="filmStop">停止</button>`;
  if (f?.url) return back('旅行影片') + `<div class="card filmbox"><video id="filmOut" src="${esc(f.url)}" controls playsinline></video></div><div class="row" style="margin:16px 0">${f.share ? '<button class="btn main" data-a="filmShare" style="flex:1">傳給大家</button>' : ''}<button class="btn ${f.share ? '' : 'main'}" data-a="filmSave" style="flex:1;min-height:52px">下載影片</button></div><p class="soft" style="margin-bottom:12px">${(f.blob.size / 1048576).toFixed(1)} MB。影片只在這支手機裡，離開 App 前記得下載。</p><button class="btn wide" data-a="filmAgain">重新做一支</button>`;
  const s = filmPlan(t), sec = Math.round(s.reduce((a, x) => a + x.sec, 0)), n = k => s.filter(x => x.type === k).length, k = filmKind(t), miss = G2.missing(t).length;
  return back('旅行影片') + `<div class="card filmbox"><div class="live">${liveScene()}</div><div class="pad"><h2 style="margin:0">${esc(t.name)}</h2><p>約 ${sec} 秒，直式，有配樂</p><p class="soft">${[n('route') && '路線地圖', n('day') && n('day') + ' 天重點', n('photo') && n('photo') + ' 張照片', n('quote') && n('quote') + ' 則日記', n('stamps') && '集章'].filter(Boolean).join('、') || '片名和結尾'}</p></div></div>
    <span class="lab" style="margin-top:18px">做哪一種</span><div class="chips">${[['soon', '出發預告片'], ['past', '回憶影片']].map(([v, a]) => `<button data-a="filmOpt" data-k="kind" data-v="${v}" aria-pressed="${k === v}">${a}</button>`).join('')}</div>
    ${k === 'past' ? `<span class="lab" style="margin-top:14px">要放總花費嗎</span><div class="chips">${[['', '不放'], ['1', '放']].map(([v, a]) => `<button data-a="filmOpt" data-k="money" data-v="${v}" aria-pressed="${U.fo.money === v}">${a}</button>`).join('')}</div>` : ''}
    ${k === 'past' && !n('photo') ? '<p class="soft" style="margin-top:12px">現在還沒有照片。日記、集章和帳目裡放的照片，都會自動剪進來。</p>' : ''}${miss ? `<p class="soft" style="margin-top:12px">有 ${miss} 個地點還沒標在地圖上，路線會少幾站。<a href="#map">去標位置</a></p>` : ''}
    ${FM.canRecord() ? `<button class="btn main wide" data-a="filmMake" style="margin-top:18px">開始製作</button><p class="soft" style="margin-top:12px">在你的手機裡做，不用錢，也不會上傳。要 ${sec} 秒左右，做好的檔案大約 ${Math.round(sec * FM.RATE / 8 / 1048576)} MB；只有地圖和照片會用到一點網路。</p>` : '<p class="err" style="margin-top:18px">這支手機的瀏覽器不能做影片，請更新系統，或換用最新版 Chrome、Safari</p>'}`;
};
const showFilm = () => { const s = $('#filmSlot'); if (s && U.film?.cv && U.film.cv.parentNode !== s) s.append(U.film.cv); };
Object.assign(A, {
  filmOpt(b) { U.fo[b.k] = b.v; render(); }, filmStop: () => { stopFilm(); render(); }, filmAgain: () => { stopFilm(); render(); }, film: () => { location.hash = 'film'; },
  filmSave: () => download(U.film.file.name, U.film.blob), filmShare: () => navigator.share({ files: [U.film.file] }).catch(() => {}),
  async filmMake() {
    const t = T(), k = filmKind(t), f = U.film = { on: true, stop: new AbortController(), cv: document.createElement('canvas'), ctx: null }; try { f.ctx = new (window.AudioContext || window.webkitAudioContext)(); f.ctx.resume(); } catch { /* 沒有聲音也能做 */ } render(); scrollTo(0, 0);
    const base = { ...sceneNow(), pm: false, alt: 26, arc: .3 }, trip = t.days.flatMap(d => d.items).find(i => i.tr?.length)?.tr[0] || '', ride = k === 'soon' && t.flights.length ? 'plane' : rideOf(trip), who = await Promise.all(t.members.map(async m => { if (m.a) try { const b = await loadImg(m.a), c = Object.assign(document.createElement('canvas'), { width: 80, height: 80 }), z = 80 / Math.min(b.width, b.height); c.getContext('2d').drawImage(b, 40 - b.width * z / 2, 40 - b.height * z / 2, b.width * z, b.height * z); return { img: c.toDataURL('image/jpeg', .8) }; } catch { /* 頭像讀不到就用圖示 */ } return { t: m.e || (m.n || '?')[0] }; }));
    const day = (r, places = []) => SC.layers({ ...base, places, wx: base.wx === 'fog' || base.wx === 'storm' ? 'cloud' : base.wx, time: 'day', ride: r }, who);
    try {
      const blob = await FM.make({ canvas: f.cv, ctx: f.ctx, signal: f.stop.signal, scenes: filmPlan(t), seed: t.id, days: t.days.map(d => d.title), snow: base.wx === 'snow' || base.land === 'snow', front: day(ride), ride: day, last: SC.layers({ ...base, wx: 'clear', alt: 2, arc: k === 'soon' ? .06 : .94, time: k === 'soon' ? 'dawn' : 'dusk', ride: k === 'soon' ? 'car' : ride }, who), load: loadImg, stamp: ST.stampSvg, tile: EXT.tile,
        tick: p => { const b = $('#filmBar'), m = $('#filmMsg'); if (b) b.style.width = p * 100 + '%'; if (m) m.textContent = `製作中 ${Math.round(p * 100)}%`; } });
      if (U.film !== f || !blob) return; if (!blob.size) throw new Error('空的影片'); f.on = false; f.ctx?.close().catch(() => {}); f.blob = blob; f.file = new File([blob], cleanName(t.name) + (k === 'soon' ? ' 預告片' : ' 回憶影片') + (/mp4/.test(blob.type) ? '.mp4' : '.webm'), { type: blob.type }); f.url = URL.createObjectURL(blob); f.share = !!navigator.canShare?.({ files: [f.file] }); render(); toast('影片做好了');
    } catch (e) { console.warn('影片', e); if (U.film === f) { stopFilm(); render(); toast('影片沒有做成功，請再試一次'); } }
  }
});

/* ── 出發前離線預載：把照片和地圖圖磚先抓進快取 ── */
const stash = cache => async url => { try { const c = await caches.open(cache); if (await c.match(url)) return false; const r = await fetch(url, { mode: 'cors', credentials: 'omit' }); if (!r.ok) return false; await c.put(url, r.clone()); return true; } catch { return false; } };
Object.assign(A, {
  async saveGo() {
    if (!navigator.onLine) return toast('存起來需要先連上網路');
    const t = T(), photos = C.tripPhotos(t), tiles = G2.tiles(G2.stops(t).map(s => s.p)).map(({ z, x, y }) => EXT.tile.replace('{z}', z).replace('{x}', x).replace('{y}', y)), all = [...photos, ...tiles];
    if (!all.length) return toast('目前沒有東西需要先存');
    const pre = U.pre = { on: true, total: all.length, done: 0, stop: new AbortController() }; render(); scrollTo(0, 0);
    const toPhoto = stash('trip-v2-photo'), toTile = stash('trip-v2-tile'), isTile = new Set(tiles);
    const saved = await preload(all, { signal: pre.stop.signal, save: u => (isTile.has(u) ? toTile : toPhoto)(u),
      onProgress: d => { if (U.pre !== pre) return; pre.done = d; const b = $('#preBar'), m = $('#preMsg'); if (b) b.style.width = Math.round(d / pre.total * 100) + '%'; if (m) m.textContent = `存好 ${d} / ${pre.total}`; } });
    if (U.pre !== pre) return; Object.assign(pre, { on: false, saved, photos: photos.length, tiles: tiles.length, miss: all.length - saved }); render();
  },
  saveStop() { U.pre?.stop.abort(); U.pre = null; render(); toast('已停止，剛才存好的仍然留著'); }
});

/* ── 旅程地圖 ── */
let map = null, mapEl = null, playing = null, focus = null; const mapDays = t => [...new Set(G2.stops(t).map(s => s.day))], mapStops = (t = T()) => G2.stops(t, U.mday === '' ? null : +U.mday).map(s => ({ ...s, stamp: t.stamp.some(x => x.id === 'stamp:' + s.k) }));
V.map = () => {
  const t = T(), all = mapDays(t); if (U.mday !== '' && !all.includes(+U.mday)) U.mday = ''; const s = mapStops(t), miss = G2.missing(t), g = U.geo;
  if (!all.length && !miss.length) return back('旅程地圖') + '<div class="empty"><p>行程裡還沒有地點。在行程裡填「地點、導航與電話」，這裡就會標出來</p><a class="btn y" href="#plan">去看行程</a></div>';
  const chip = (v, a, b, c) => `<button data-a="ui" data-k="mday" data-v="${v}" aria-pressed="${String(U.mday) === String(v)}" style="border-bottom-color:${c}"><b>${a}</b>${b}</button>`;
  return back('旅程地圖') + `${all.length > 1 ? `<div class="days">${chip('', '全部', all.filter(i => !t.days[i].pre).length + ' 天', 'var(--ink)')}${all.map(i => chip(i, md(t.days[i].date), C.dayNo(t, t.days[i]), DAYC[i % DAYC.length])).join('')}</div>` : ''}
    ${U.pin ? pinBox(t) : ''}
    <div class="mapbox card"><div id="mapSlot"></div>${playing ? `<div class="mapcap"><p>${C.dayNo(t, t.days[playing.s.day])}・${md(playing.s.date)}${playing.s.t ? '　' + esc(playing.s.t) : ''}</p><b>${esc(playing.s.stay ? '回住宿休息' : playing.s.txt)}</b><small>${esc(playing.s.name)}</small><div class="row"><button class="btn sm y" data-a="mapPause">${playing.pause ? '繼續' : '暫停'}</button><button class="btn sm" data-a="mapStop">停止</button></div></div>` : ''}</div>
    <div class="row" style="margin:14px 0">${s.length > 1 && !playing ? `<button class="btn main" data-a="mapPlay" style="flex:1">▶ 播放${U.mday === '' ? '整趟旅程' : '這一天'}</button>` : ''}<button class="btn" data-a="here" style="min-height:52px">我的位置</button></div>
    ${miss.length ? `<section class="card pad" style="background:var(--yellow-l)">${g?.on ? `<p>正在找位置，已查 ${g.i} / ${g.n} 個</p><div class="prog"><i style="width:${g.i / g.n * 100}%"></i></div>${g.stop ? '<p class="soft">正在停止</p>' : '<button class="btn sm" data-a="geoStop">先停在這裡</button>'}` : `<p>還有 ${miss.length} 個地點不知道在地圖的哪裡${g ? `（剛才找到 ${g.hit} 個）` : ''}</p>${ro() ? '' : `<button class="btn y" data-a="geoAll" style="margin:8px 0">自動找位置</button><p class="soft">查不到的可以按「標位置」，再點地圖。標好後大家都看得到。自動找會把地點名稱送到 OpenStreetMap 查詢。</p>${miss.slice(0, 30).map(m => `<div class="li"><div class="g">${esc(t.spots[m.k].name)}<small>${md(t.days[m.day].date)}${m.area ? '・' + esc(m.area) : ''}</small></div><button class="btn sm" data-a="pinSet" data-k="${esc(m.k)}">標位置</button></div>`).join('')}`}`}</section>` : ''}
    ${s.length ? `<section><h2>${U.mday === '' ? '整趟路線' : md(t.days[U.mday].date) + ' ' + esc(t.days[U.mday].title)}</h2><p class="soft" style="margin-bottom:8px">${s.length} 站，直線距離加起來約 ${G2.km(G2.pathKm(s))}</p><div class="card pad">${s.map((x, i) => `<button class="li" data-a="spotShow" data-k="${esc(x.k)}"><span class="pno" style="background:${DAYC[x.day % DAYC.length]}">${i + 1}</span><div class="g">${esc(x.stay ? '住宿' : x.txt)}<small>${md(x.date)}${x.t ? ' ' + esc(x.t) : ''}・${esc(x.name)}</small></div></button>`).join('')}</div></section>` : ''}`;
};
// 地圖本體只建立一次，畫面重畫時搬回來就好，不會閃也不會跳回原點
async function showMap() {
  const slot = $('#mapSlot'); if (!slot) return; const fresh = !mapEl; mapEl ||= Object.assign(document.createElement('div'), { className: 'mapel' }); if (mapEl.parentNode !== slot) slot.append(mapEl);
  if (fresh) try { map = await openMap(mapEl, { tile: EXT.tile, esc, onPin: k => U.pin ? 0 : sheet('spot', { k }), onTap: pinAt }); } catch { mapEl.remove(); mapEl = null; if ($('#mapSlot')) $('#mapSlot').innerHTML = '<p class="pad">地圖現在載入不了，請連上網路後再打開一次</p>'; return; }
  if (!map || view() !== 'map') return; const t = T(), key = t.id + '|' + U.mday; map.resize(); map.draw(mapStops(t)); if (focus) { const p = G2.ll(t.spots[focus]); focus = null; if (p) { mapEl.dataset.key = key; map.look(p); return; } } if (mapEl.dataset.key !== key && !playing) { mapEl.dataset.key = key; map.fit(); }
}
// 標位置時打地名找：按了搜尋才查，不邊打邊查（查詢服務的規定）
const pinBox = t => { const f = U.pf; return `<section class="card pad" style="background:var(--yellow-l);margin-bottom:14px"><div class="row" style="flex-wrap:nowrap;align-items:flex-start"><p style="flex:1;overflow-wrap:anywhere">「${esc(t.spots[U.pin]?.name)}」在哪裡？打地名找，或點一下地圖</p><button class="btn sm" data-a="pinOff">取消</button></div><form id="pinForm" class="row" style="flex-wrap:nowrap;margin:10px 0 6px"><input type="search" id="pq" style="flex:1;min-width:0" value="${esc(U.pq || '')}" placeholder="例：車站、學校、景點" aria-label="地名" enterkeyhint="search" autocomplete="off"><button class="btn y">搜尋</button></form>
  ${!f ? '' : f.on ? '<p>正在找</p>' : f.bad ? '<p>地點查詢服務現在沒有回應，請晚點再試，或直接點地圖</p>' : !f.l.length ? `<p>找不到「${esc(f.q)}」。換個說法，或找附近的車站、學校，也可以直接點地圖</p>` : `${f.as !== f.q ? `<p>找不到完全一樣的，先列出「${esc(f.as)}」</p>` : ''}${G2.alike(f.q, f.l) ? '' : '<p>名稱對不上，下面這些可能不是你要的，請看清楚地址</p>'}${f.l.map((x, i) => `<button class="li" data-a="pinPick" data-i="${i}"><div class="g">${esc(x.n)}<small>${esc(x.a)}</small></div><span class="btn sm">選這個</span></button>`).join('')}`}<p class="soft">打的字會送到 OpenStreetMap 查詢</p></section>`; };
async function pinFind() {
  const q = (U.pq || '').trim(); if (!q) return toast('先打地名'); if (!navigator.onLine) return toast('找地名需要網路，也可以直接點地圖'); if (U.geo?.on) return toast('正在自動找位置，等它找完再試');
  const f = U.pf = { q, as: q, on: true, l: [] }; $('#pq')?.blur(); render();
  try { for (const w of [q, ...G2.queries({ addr: q })]) { if (f.l.length || w === f.last) continue; f.last = w; const r = await geoAsk(w, T().cur, 15); if (U.pf !== f) return; f.l = G2.found(r); f.as = w; } } catch { f.bad = true; }
  f.on = false; if (U.pf === f && view() === 'map') render();
}
async function pinAt(p) {
  const k = U.pin; if (!k) return; U.pin = U.pf = null; U.pq = ''; await act(t => { if (!t.spots[k]) return false; Object.assign(t.spots[k], { ll: G2.llText(p), llm: '1' }); }, '位置已標好'); render();
}
let geoLast = 0;   // 每次查詢的間隔依服務規定
async function geoAsk(q, cur, limit = 5) { const cc = COUNTRY[cur] ? { countrycodes: [...new Set([COUNTRY[cur], COUNTRY.TWD])].join() } : {}, w = geoLast + EXT.gap - Date.now(); if (w > 0) await new Promise(r => setTimeout(r, w)); geoLast = Date.now(); const r = await getJson(EXT.geo + '?' + new URLSearchParams({ q, format: 'jsonv2', limit, 'accept-language': 'zh-TW', ...cc })); if (!Array.isArray(r)) throw new Error('看不懂的回應'); return r; }
// 一個一個查；全部查完（或按停）才一次存進去
async function geoAll() {
  if (!navigator.onLine) return toast('自動找位置需要網路'); const id = sync.id, miss = G2.missing(T()), g = U.geo = { on: true, i: 0, n: miss.length, hit: 0 }, t = structuredClone(T()), areas = {}, got = {}; let bad = 0, fine = 0;
  const ask = async q => { try { const r = await geoAsk(q, t.cur); bad = 0; fine++; return r; } catch { bad++; return []; } };
  const live = () => !g.stop && U.geo === g && sync?.id === id; render();
  for (const m of miss) {
    if (!live() || bad >= 3) break; let near = G2.anchor(t, m.k), far = 120; if (!near && m.area) { areas[m.area] ??= G2.choose(await ask(m.area), null) || 0; near = areas[m.area] || null; far = 250; }
    for (const q of G2.queries(t.spots[m.k])) { if (!live() || bad >= 3) break; const p = G2.choose(await ask(q), near, far); if (p) { t.spots[m.k].ll = got[m.k] = G2.llText(p); g.hit++; break; } }
    g.i++; if (live()) render();
  }
  const ok = U.geo === g && sync?.id === id; g.on = false; if (!ok) return; const n = Object.keys(got).length;
  if (n) await act(x => { for (const k in got) if (x.spots[k] && !G2.ll(x.spots[k]) && x.spots[k].name === t.spots[k].name) x.spots[k].ll = got[k]; }, `找到 ${n} 個地點的位置`); else toast(bad && !fine || bad >= 3 ? '地點查詢服務現在沒有回應，請晚點再試' : '這次沒有找到，可以自己點地圖標');
  if (mapEl) mapEl.dataset.key = ''; render();
}
const HERE_ERR = { 1: '沒有定位的權限，請到手機設定允許', 2: '現在抓不到位置，到空曠一點的地方再試', 3: '等太久了，再試一次' };
Object.assign(A, {
  mapDay(b) { U.mday = b.v; location.hash = 'map'; }, mapAt(b) { U.mday = ''; focus = b.k; if (dlg.open) close(); if (view() === 'map') render(); else location.hash = 'map'; },
  pinPick(b) { const x = U.pf?.l[b.i]; if (x) { focus = U.pin; pinAt(x.p); } }, pinSet(b) { U.pin = b.k; U.pf = null; U.pq = ''; map?.stop(); if (dlg.open) close(); if (view() === 'map') { render(); scrollTo(0, 0); } else location.hash = 'map'; }, pinOff() { U.pin = U.pf = null; render(); }, geoAll, geoStop() { U.geo.stop = true; render(); },
  async mapPlay() { const s = mapStops(); if (!map) return toast('地圖還在載入，請等一下'); if (s.length < 2) return; $('.mapbox').scrollIntoView({ block: 'center' }); await map.play(s, x => { playing = { s: x, pause: false }; render(); }); playing = null; if (mapEl) mapEl.dataset.key = ''; if (view() === 'map') render(); },
  mapPause() { if (!playing) return; playing.pause = !playing.pause; map.pause(playing.pause); render(); }, mapStop: () => map?.stop(),
  here() {
    if (!navigator.geolocation) return toast('這支手機的瀏覽器不能定位'); toast('正在找你的位置');
    navigator.geolocation.getCurrentPosition(r => { const p = [r.coords.latitude, r.coords.longitude], t = T(), nx = C.nextUp(t, today(), nowMin())?.item, q = nx?.spot && G2.ll(t.spots[nx.spot]); map?.me(p); toast(q ? `離下一站「${t.spots[nx.spot].name}」直線約 ${G2.km(G2.dist(p, q))}` : '藍色圓點就是你'); }, e => toast(HERE_ERR[e.code] || '現在抓不到位置'), { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
  }
});

/* ── 副駕模式：坐副駕的人拿著看，一眼看到往哪開、還有多遠、幾點天黑、有沒有警報 ── */
// 上次看到的那一站記在這支手機，路上晚到了才不會自己跳走
const drvKey = () => 'drv_' + T().id, drvSet = o => ls(drvKey(), JSON.stringify({ d: today(), min: nowMin(), ...o }));
function drvNow() {
  let old = null; try { old = JSON.parse(ls(drvKey())); } catch { /* 沒有紀錄 */ } const r = G2.ahead(T(), today(), nowMin(), hereP(), old), x = r.x;
  if (x?.date === today()) drvSet({ id: x.id, ...(old?.d === today() && old.id === x.id && old.man && { man: 1, near: old.near && r.km <= .5 ? 1 : 0 }) }); return r;
}
A.drvTo = b => { const p = hereP(), x = G2.legs(T(), today()).find(x => x.id === b.id), q = x && G2.ll(T().spots[x.k]); if (!x) return; drvSet({ id: x.id, man: 1, near: p && q && G2.dist(p, q) <= .5 ? 1 : 0 }); render(1); };
const drvAreas = x => [...new Set([hereArea(), x && (T().days.find(d => d.date === x.date)?.area || '')])].filter(a => a != null), dusk = () => { const s = sunOf(today()), n = Date.now(); return !!s && (n < s.rise || n > s.set); };
// 開著副駕模式時螢幕不要自己關掉；離開這一頁就放掉
let lamp = null, lit = null; async function keepLit() {
  const on = () => has() && view() === 'drive' && document.visibilityState === 'visible', set = v => { if (lit !== v) { lit = v; if (on()) render(); } }; if (!on()) { if (lamp?.release) lamp.release(); lit = null; return; } if (lamp) return; lamp = 'wait';
  try { const w = await navigator.wakeLock.request('screen'); lamp = w; w.addEventListener('release', () => { if (lamp === w) lamp = null; }); on() ? set(true) : w.release(); } catch { lamp = null; set(false); }
}
const driveBar = day => { const a = day.items.flatMap(i => i.tr || []); return day.pre || !G2.legs(T(), day.date).length || a.length && !a.includes('自駕') ? '' : `<a class="card votebar drvbar" href="#drive">${qi('drive')}<span class="g"><b>副駕模式</b><small>大字看下一站、還有多遠、幾點天黑</small></span><span aria-hidden="true">›</span></a>`; };
function drvWarn(x) {   // 兩個地方（人在的、要去的）的警報合在一起；有一個查不到就要說，不能當成沒有
  if (!inJP()) return ''; const as = drvAreas(x).map(a => ({ a, c: (p => p && AW[awKey(p)])(wxFor(a)) })).filter(y => !y.c?.out && wxFor(y.a)); if (!as.length) return '';
  const ok = as.filter(y => known(y.c)), l = [...new Map(ok.flatMap(y => y.c.l.map(w => [w.n, { ...w, a: y.a }]))).values()].sort((a, b) => b.lv - a.lv), top = l[0], bad = as.find(y => !known(y.c)), wait = bad && (!bad.c || bad.c.busy || !bad.c.try && navigator.onLine), h = Math.max(0, ...ok.map(y => hrs(y.c)));
  const small = [top && [...new Set(l.map(w => w.a))].join('、'), bad && top && (wait ? '其他地方還在查' : '其他地方查不到'), h && `${h} 小時前查的`].filter(Boolean).join('・');
  return `<button class="card drvw ${top ? 'l' + top.lv : bad ? '' : 'ok'}" data-a="nowAt" data-v="${esc(top?.a ?? as[0].a)}"><b>${top ? l.map(w => esc(w.n)).join('、') : bad ? wait ? '正在查有沒有警報' : '現在警報查不到' : '目前沒有警報'}</b>${top?.lv >= 30 ? W.tips(l).map(v => `<span>${v}</span>`).join('') : ''}<small>${esc(small) || (bad && !wait ? '不代表沒有警報，開車前先查清楚' : '點一下看當地現況')}</small></button>`;
}
V.drive = () => {
  const t = T(), d = today(), r = drvNow(), x = r.x, head = `<div class="drvt"><a class="btn" href="#today">← 離開</a><b class="num">${now()}</b></div>`; if (!x) return head + `<h1>副駕模式</h1><div class="empty">${d > t.end ? '旅程已經結束了' : '行程裡還沒有地點。在行程填上地點，這裡就會顯示下一站'}</div>`;
  const s = t.spots[x.k], [, n, sub] = /^(.*?)\s*(?:[（(](.*?)[)）])?\s*$/.exec(s.name) || [, s.name], day = t.days.find(y => y.date === x.date), on = x.date === d, left = on && x.m != null ? x.m - nowMin() : null, sun = sunOf(d), at = r.at && t.spots[r.at]?.name.replace(/\s*[（(].*$/, ''), q = G2.ll(s) || (w => w && [w.lat, w.lon])(wxFor(day.area || '')), old = Math.floor((Date.now() - HERE.at) / 6e4);
  const [num, unit] = r.km == null ? [] : G2.km(r.km).split(' '), far = num ? `<p class="drvk num"><b>${num}</b> ${unit}<small>直線距離${old >= 3 ? `・${old} 分鐘前的位置` : ''}</small></p>` : d < t.start ? '' : !G2.ll(s) ? '<p class="soft">這一站還沒標位置，算不出距離</p>' : HERE.ask ? '<button class="btn wide" data-a="hereOn">顯示還有多遠</button>' : `<p class="soft">${HERE.ok || HERE.p ? '正在找位置' : '抓不到位置，所以沒有距離'}</p>`;
  const m = sun && Date.now(), up = sun && (sun.rise - m) / 6e4, dn = sun && (sun.set - m) / 6e4, sunBox = !sun ? '' : `<div class="card${dn > 0 && dn <= 60 ? ' soon' : ''}"><small>${up > 0 ? '日出' : '日落'}</small><b class="num">${sun.at(up > 0 ? sun.rise : sun.set)}</b><small>${up > 0 ? `還有 ${X.span(up)}` : dn > 0 ? `還有 ${X.span(dn)}` : '天黑了，慢慢開'}</small></div>`;
  const w = drvWarn(x), hot = /class="card drvw l[345]0/.test(w), go = id => { const y = G2.legs(t, d).find(y => y.id === id); return y ? esc(t.spots[y.k].name.replace(/\s*[（(].*$/, '')) : ''; };
  return `${head}<div class="drvg"><div>${hot ? w : ''}<section class="card drvc">${at ? `<p class="tag">現在在${esc(at)}</p>` : ''}<p>${on ? x.id.startsWith('stay:') ? '今晚住宿' : '下一站' : x.date === C.addDay(d, 1) ? '明天第一站' : `${md(x.date)} 第一站`}${x.t ? `・${esc(x.t)}` : ''}${left == null ? '' : left > 0 ? `・還有 ${X.span(left)}` : `・<b class="late">晚了 ${X.span(-left)}</b>`}</p><h1>${esc(n)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}${far}<a class="btn main wide" target="_blank" rel="noopener" href="${esc(X.goUrl(s, rideOf(x.tr)))}">開始導航</a>${s.mc || s.tel ? `<div class="row num">${s.mc ? `<button class="btn" data-a="copy" data-v="${esc(s.mc)}">MapCode ${esc(s.mc)}</button>` : ''}${s.tel ? `<a class="btn" href="tel:${esc(s.tel.replace(/[^\d#+]/g, ''))}">電話 ${esc(s.tel)}</a>` : ''}</div>` : ''}</section></div>
    <div>${hot ? '' : w}<div class="drv2">${sunBox}${inJP() && q ? `<a class="card" target="_blank" rel="noopener" href="${esc(W.road({ lat: q[0], lon: q[1] }))}"><small>這一站附近</small><b>查封路</b><small>國土交通省</small></a>` : ''}</div>
    ${r.prev || r.next ? `<div class="drv2 mv">${r.prev ? `<button class="card" data-a="drvTo" data-id="${esc(r.prev)}"><small>‹ 換回上一站</small>${go(r.prev)}</button>` : ''}${r.next ? `<button class="card" data-a="drvTo" data-id="${esc(r.next)}"><small>先去再下一站 ›</small>${go(r.next)}</button>` : ''}</div>` : ''}${riskBox(day)}${fuelBox(day)}
    <p class="soft">給坐副駕的人看，開車的人不要操作手機。位置只留在這支手機${lit ? '，開著這一頁時螢幕不會自己關掉' : lit === false ? '。這支手機不能讓螢幕保持亮著，要請你自己點一下' : ''}。</p></div></div>`;
};

/* ── 海報與 PDF ── */
const loadImg = async u => { const l = img(u), r = await fetch(l); if (!r.ok) throw new Error(); return createImageBitmap(await r.blob()); };
async function drawPoster() {
  const t = T(), r = X.recap(t), W = 1080, H = 1620, c = document.createElement('canvas'), g = c.getContext('2d'), ink = '#3E3A39', F = 'Huninn,"PingFang TC","Microsoft JhengHei",sans-serif'; c.width = W; c.height = H;
  const text = X.plain(t.memoir || diaryOf(t).map(d => d.txt).join('　')).replace(/\s*\n+\s*/g, '　'), all = t.name + r.who + text + r.cats[0]?.[0] + '旅行天數消費筆總花最多在0123456789～・、NT$,天筆'; await document.fonts?.load('40px Huninn', all).catch(() => {});
  const wrap = (s, size, n) => { g.font = `${size}px ${F}`; const out = []; let l = ''; for (const ch of s) { if (g.measureText(l + ch).width > 960) { out.push(l); l = ''; } l += ch; } if (l) out.push(l); const cut = out.slice(0, n); if (out.length > n) cut[n - 1] = cut[n - 1].slice(0, -1) + '…'; return { a: cut, size }; };
  // 先算文字要多高，剩下的都給照片
  const parts = [[wrap(t.name, 76, 2), 90], [wrap(range(t.start, t.end), 36, 1), 52], [wrap(r.who, 36, 2), 52]], body = wrap(text, 34, 6), ph = H - 50 - parts.reduce((s, [p, lh]) => s + p.a.length * lh, 0) - 40 - 320 - (body.a.length ? 40 + body.a.length * 54 : 0) - 50;
  const put = (p, y, lh) => { g.font = `${p.size}px ${F}`; g.fillStyle = ink; p.a.forEach((s, i) => g.fillText(s, 60, y + i * lh + p.size)); return y + p.a.length * lh; };
  const pics = []; for (const u of [...new Set([t.covers?.[0], ...wallOf(t).map(x => x[0])].filter(x => /^https?:/.test(x || '')))].slice(0, 12)) { if (pics.length === 3) break; try { pics.push(await loadImg(u)); } catch { /* 這張讀不到就跳過 */ } }
  if (!pics.length) { const i = new Image(); i.src = 'data:image/svg+xml,' + encodeURIComponent(PLAIN.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="480"')); await i.decode().catch(() => {}); pics.push(i); }
  g.fillStyle = '#FFFCF6'; g.fillRect(0, 0, W, H); g.strokeStyle = ink; g.lineWidth = 6;
  const pic = (b, x, y, w, h) => { const s = Math.max(w / b.width, h / b.height); g.save(); g.beginPath(); g.roundRect(x, y, w, h, 32); g.clip(); g.drawImage(b, x + (w - b.width * s) / 2, y + (h - b.height * s) / 2, b.width * s, b.height * s); g.restore(); g.beginPath(); g.roundRect(x, y, w, h, 32); g.stroke(); };
  const [p1, p2, p3] = pics; if (p3) { const h = (ph - 20) / 2; pic(p1, 50, 50, 620, ph); pic(p2, 690, 50, 340, h); pic(p3, 690, 70 + h, 340, h); } else if (p2) { pic(p1, 50, 50, 480, ph); pic(p2, 550, 50, 480, ph); } else pic(p1, 50, 50, 980, ph);
  let y = 50 + ph + 20; for (const [p, lh] of parts) y = put(p, y, lh); y += 16;
  [['旅行天數', r.days + ' 天', '#FCEFC9'], ['消費筆數', r.n + ' 筆', '#E1F0F6'], ['總花費', nt(r.twd), '#FBE1DB'], ['花最多在', r.cats[0]?.[0] || '—', '#E5F1DD']].forEach(([a, b, bg], i) => { const x = 60 + i % 2 * 490, q = y + 4 + (i >> 1) * 158; g.beginPath(); g.roundRect(x, q, 470, 140, 26); g.fillStyle = bg; g.fill(); g.lineWidth = 5; g.stroke(); g.fillStyle = ink; g.font = `28px ${F}`; g.fillText(a, x + 26, q + 46); g.font = `50px ${F}`; g.fillText(b, x + 26, q + 108, 420); });
  put(body, y + 344, 54);
  return new Promise(ok => c.toBlob(ok, 'image/png'));
}
const printMemoir = () => printHtml(X.memoirHtml({ ...T(), diary: diaryOf(T()) }, img, bookNow()), ' 回憶錄');
// 照片先縮成列印夠用的大小，一次四張，全部放好才列印；幾百張一起載入會漏掉，手機記憶體也不夠
const picOf = async u => { const r = /^http/.test(u) && await caches.match(u).catch(() => null) || await fetch(u, { signal: AbortSignal.timeout?.(30000) }); if (!r.ok) throw new Error('讀不到照片'); return r.blob(); };
let pdfPics = [];
async function printHtml(html, tail) {   // 放進隔離的區塊再列印，手機和電腦的列印畫面都能存成 PDF，中文不會變空白
  const doc = new DOMParser().parseFromString(html, 'text/html'), pics = [...doc.querySelectorAll('img')].filter(i => /^(https?|blob):/.test(i.src)), d = { all: pics.length, n: 0, miss: 0, tail }, t0 = Date.now(), off = () => pics.length && (U.d !== d || !dlg.open); let i = 0;
  pdfPics.splice(0).forEach(u => URL.revokeObjectURL(u)); if (pics.length) sheet('pdf', d);
  await Promise.all(Array.from({ length: 4 }, async () => { while (i < pics.length && !off()) {
    const e = pics[i++], w = e.closest('.ph') ? 800 : 1400, one = async () => shrink(await picOf(e.src), w, w, .8);
    try { const u = URL.createObjectURL(await one().catch(one)); pdfPics.push(u); e.src = u; } catch { e.remove(); d.miss++; }
    d.n++; const m = $('#pdfMsg'); if (m && U.d === d) m.textContent = pdfMsg(d);
  } })); if (off()) return;
  const h = $('#print'), r = h.shadowRoot || h.attachShadow({ mode: 'open' }); r.innerHTML = `<style>${doc.querySelector('style').textContent.replace('body{', ':host{')}</style>${doc.body.innerHTML}`;
  await Promise.all([...r.querySelectorAll('img')].map(e => e.complete || new Promise(k => { e.onload = e.onerror = k; }))); if (off()) return;
  // 等太久才自己跳出列印畫面，手機可能會擋；讀不到照片時也要先講，所以讓人自己按
  if (d.miss || Date.now() - t0 > 4000) { d.ready = true; return sheet(); } if (pics.length) close(); openPrint(tail);
}
const pdfMsg = d => `正在放進照片 ${d.n} / ${d.all}`, openPrint = tail => { const old = document.title; document.title = cleanName(T().name) + tail; window.print(); setTimeout(() => { document.title = old; }, 1000); };
Object.assign(A, {
  go(b) { location.hash = b.v; }, goDay(b) { U.plan = 'days'; U.day = b.v; location.hash = 'plan'; }, spotShow: b => sheet('spot', { k: b.k }),
  op(b) { const d = U.d, s = String(d.amt).trim(); if (!s) return fail('先填金額'); if (b.v === 'neg') { const v = X.calc(s); if (!v) return fail('先填金額'); d.amt = String(-v); } else d.amt = s.replace(/[+\-*/]$/, '') + b.v; sheet(); const i = $('#f-amt'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); },
  often(b) { const { c, ...x } = X.often(exps(), me())[b.i]; Object.assign(U.d, x); sheet(); },
  again() { const { id, photo, blob, created, ord, manual, at, ...x } = structuredClone({ ...U.d, blob: null }); sheet('exp', newExp({ ...x, date: today(), time: now(), rate: x.cur === T().cur ? T().rate : x.rate })); },
  expClear() { U.draft = null; sheet('exp', newExp()); },
  async fx() { const d = U.d, c = d.cur; let v; try { const j = await getJson(EXT.fx + c); v = +(+j.rates.TWD).toPrecision(4); } catch { /* 下面一起處理 */ } if (U.d !== d || d.cur !== c) return; if (!(v > 0)) return toast('現在查不到今天的匯率'); d.rate = v; sheet(); toast(`今天 1 ${CUR[c]?.[0] || c}＝${v} 台幣（exchangerate-api.com），換錢或刷卡的實際匯率會差一點`); },
  fund: () => sheet('fund', { sel: T().members.map(m => m.id), amt: '', date: today() }),
  shareSettle: () => sendText(X.settleText(T())), shareDay: () => sendText(X.dayText(T(), U.day)), csv: () => download(T().name + ' 帳目.csv', X.csv(T()), 'text/csv;charset=utf-8'), ics: () => { download(T().name + '.ics', X.ics(T()), 'text/calendar;charset=utf-8'); toast('打開下載的檔案，就會加進行事曆'); },
  wx(b) { const p = wxAt(b.v); sheet('wx', { id: p?.id, area: b.v, q: p?.n || b.v, res: null, pick: '' }); },
  wish: b => sheet('wish', { t: '', note: '', ...T().wish.find(x => x.id === b.id) }), vote(b) { let had; act(t => { const id = `vote:${b.id}:${me()}`, i = t.vote.findIndex(v => v.id === id), n = { id, w: b.id, by: me(), ...(b.v !== 'yes' && { v: b.v }) }; if (i < 0) t.vote.push(n); else if ((t.vote[i].v || 'yes') === b.v) had = t.vote.splice(i, 1)[0].say; else t.vote[i] = { ...t.vote[i], v: n.v || '' }; }, () => had ? '已取消投票，你寫的意見也一起收回' : ''); },   // 沒寫意見的，取消投票不必提示
  voteSay: b => sheet('voteSay', { id: `vote:${b.id}:${me()}`, t: T().wish.find(x => x.id === b.id).t, say: T().vote.find(v => v.id === `vote:${b.id}:${me()}`)?.say || '' }),
  nowAt(b) { U.na = b.v; if (view() === 'now') render(1); else location.hash = 'now'; }, nowGo: () => loadNow(true), warnGo: () => loadWarn(true), camPlay: b => sheet('camPlay', T().cam.find(c => c.id === b.id)),
  async camFind(b) {   // 先找同一個頻道的，再找這個地區的
    const t = T(), c = t.cam.find(c => c.id === b.id), a = c ? c.area || '' : nowArea(U.na), id = sync.id, q = `${a || wxFor(a)?.n || t.name} ${LIVE[t.cur] || 'live camera'}`; if (CS.find) return; CS.find = true; toast('正在找直播');
    try { const l = (await Promise.all([c?.ch ? ytLive({ channelId: c.ch }) : [], ytLive({ q })])).flat().filter((x, i, l) => l.findIndex(y => y.v === x.v) === i); if (sync?.id !== id || view() !== 'now' || dlg.open) return; l.length ? sheet('camFind', { id: c?.id, n: c?.n, area: a, l }) : toast('這裡現在沒有找到正在播的'); } catch { toast('現在找不到，等一下再試'); } finally { CS.find = false; }
  },
  async camUse(b) { const d = U.d, x = d.l[b.i]; if (await act(t => { const o = d.id && t.cam.find(c => c.id === d.id); if (d.id && !o) return false; const u = { v: x.v, ch: x.ch, ti: x.ti, c: '', url: '' }; o ? Object.assign(o, u) : t.cam.push({ id: uid('cam'), n: [...x.ti].slice(0, 20).join(''), area: d.area, ...u }); }, d.id ? '換好了' : '加進來了')) { close(); render(); } },
  cam(b) { const c = T().cam.find(c => c.id === b.id), l = c ? c.url || (c.c ? `https://www.youtube.com/channel/${c.c}` : `https://youtu.be/${c.v}`) : ''; sheet('cam', { n: '', area: nowArea(U.na), ...c, link: l, link0: c ? l : null }); },
  voteAsk: () => sendText(X.voteText(T()) + '\n' + link()),
  wishPlan(b) { const w = T().wish.find(x => x.id === b.id), d = T().days; sheet('item', { t: '', txt: w.t, sub: w.note || '', tr: [], date: (d.find(x => !x.pre && x.date >= today()) || C.firstDay(T())).date, sp: { name: w.t }, wish: w.id }); },
  async tkDel(b) { const v = await store.get(b.id); await store.del(b.id); await loadTickets(); toast('已刪除', async () => { await store.put(b.id, v); await loadTickets(); }); },
  diary: b => sheet('diary', { d: C.nearDay(T(), today()), txt: '', ph: [], blobs: [], ...structuredClone(T().diary.find(x => x.id === b.id) || {}) }), diaryX(b) { const d = U.d, i = +b.i; i < d.ph.length ? d.ph.splice(i, 1) : d.blobs.splice(i - d.ph.length, 1); sheet(); },
  memo: () => sheet('memo', { txt: T().memoir }), mail: () => sheet('mail', { to: '', from: M(me()).n }), ai: () => sheet('ai', { txt: X.aiText(T(), bookNow()) }), aiCopy: () => A.copy({ v: U.d.txt, m: '已複製，貼給 AI 就可以了' }), aiSave: () => download(T().name + ' AI 素材.txt', '\uFEFF' + U.d.txt, 'text/plain;charset=utf-8'),
  html: () => download(T().name + ' 回憶錄.html', X.memoirHtml({ ...T(), diary: diaryOf(T()) }, undefined, bookNow()), 'text/html;charset=utf-8'), pdf: printMemoir, pdfGo: () => openPrint(U.d.tail),
  async poster() { sheet('poster'); const d = U.d; d.blob = await drawPoster(); d.file = new File([d.blob], cleanName(T().name) + ' 海報.png', { type: 'image/png' }); d.share = !!navigator.canShare?.({ files: [d.file] }); d.url = URL.createObjectURL(d.blob); if (U.d === d && dlg.open) sheet(); },
  posterSave: () => download(U.d.file.name, U.d.blob), posterShare: () => navigator.share({ files: [U.d.file] }).catch(() => {})
});

/* ── 載入與同步 ── */
async function loadOldGame() { const id = T().id; if (U.oldGame?.id === id || !navigator.onLine) return; try { U.oldGame = { id, data: await api.oldGame(id) }; render(); } catch { /* 下次打開再試 */ } }
async function loadList() { if (!user) return; const u = user.id; if (!list.length) list = await store.get('list') || []; listState = 'load'; render(); try { const l = await api.list(); if (user?.id !== u) return; list = l; listState = ''; sync.online = true; await store.put('list', l); } catch (e) { if (e.setup) flags.setup = true; listState = 'net'; if (sync) sync.online = false; } render(); }
async function openTrip(id) {
  stopFilm(); U.fo = { kind: '', money: '' }; U.geo = null; Object.assign(U, { mday: '', pin: null, day: null, q: '', fq: '', tk: null, game: null, gf: '', gt: 0, sort: null, days: {}, oldGame: null, aw: -1, reh: false, pd: '' }); unwatch?.(); const ok = await sync.open(id);
  if (!ok) { sync.id = null; render(); return toast(sync.lost ? '你已經不在這趟旅程裡' : '第一次打開這趟旅程需要網路'); }
  await store.put('cur', id); unwatch = api.watch(id, soon); if (view() === 'game') loadOldGame(); render(); loadWx();
}
let st; const soon = () => { clearTimeout(st); st = setTimeout(() => sync?.sync(), 400); };
const awake = () => { if (document.visibilityState === 'visible' && user && sync) { sync.sync(); loadWx(); loadWarn(); playTick(); tellPlaces(); keepLit(); } };
addEventListener('online', () => { lastHtml = ''; awake(); if (!dlg.open && !U.going?.trip) invited(); }); addEventListener('offline', () => { if (sync) { sync.online = false; render(); } }); document.addEventListener('visibilitychange', awake); setInterval(awake, 15000);
let starting = null;
async function enter(u) {
  if (user?.id === u.id && sync) { user = u; return; } if (starting === u.id) return; starting = u.id; store = makeStore(u.id);
  try { await store.keys(); } catch { toast('這個瀏覽器不允許儲存資料（可能是無痕模式），請換一般視窗開啟'); starting = null; U.going = false; return; }
  api = makeApi(store, u); sync = new Sync({ api, store, onChange: () => render(), lock: navigator.locks ? f => navigator.locks.request('sync-' + u.id, f) : null }); sync.onNews = a => { if (tip.hidden && document.visibilityState === 'visible') toast(a.length === 1 ? `${T().members.find(m => m.id === a[0].created_by)?.n || '旅伴'}記了「${a[0].name}」` : `旅伴新增了 ${a.length} 筆花費`); }; await sync.init(); user = u; list = [];
  for (const k of await store.keys()) if (k.startsWith('p:')) { const b = await store.get(k); if (b) LOCAL.set(photoUrl(k.slice(2)), URL.createObjectURL(b)); }
  upack = await store.get('upack') || {}; if (!sync.queue.some(o => o.t === 'upack')) api.userPack().then(d => { if (d) { upack = d; store.put('upack', d); render(); } }).catch(() => {});
  if (ls('invite')) U.going = true; render(1); if (!U.going) await openLast(); loadList(); starting = null; navigator.storage?.persist?.(); invited(); goNow();
}
// 點了通知要去的那一頁：sw.js 記在手機裡，App 打開、從背景醒來、收到訊息時都來拿。拿過就清掉；超過兩分鐘的不算，免得突然跳走
let went = 0;
async function goNow(d) {
  if (!user || !sync || starting || U.going) return;   // 還沒準備好就先留著，enter 最後會再來拿
  try { const c = await caches.open('trip-v2-go'), r = await c.match('go'); if (r) { d = await r.json(); await c.delete('go'); } } catch { /* 讀不到就用訊息帶來的 */ }
  if (!d || d.at && (d.at === went || Date.now() - d.at > 12e4)) return; went = d.at; const { trip, hash, area } = d;
  if (dlg.open) close(); if (trip && trip !== sync.id) await openTrip(trip); if (area) U.na = area; if (V[hash]) location.hash = hash; render(1);
}
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && goNow());
function leaveApp() { unwatch?.(); user = sync = store = api = null; list = []; starting = null; lastHtml = ''; U.going = false; close(); render(1); }
sb.auth.onAuthStateChange((ev, s) => setTimeout(() => {   // 不能在這個回呼裡直接再呼叫登入相關功能，會卡住
  if (ev === 'SIGNED_OUT') leaveApp(); else if (s?.user) enter(s.user);
  if (ev === 'PASSWORD_RECOVERY') sheet('one', { title: '設定新密碼', label: '新密碼（至少 6 個字）', v: '', type: 'password', x: 'autocomplete="new-password"', btn: '儲存', async fn(v) { if (v.length < 6) return fail('密碼至少 6 個字'); const { error } = await sb.auth.updateUser({ password: v }); if (error) return fail(authZh(error.message)); toast('密碼已更新'); return true; } });
}, 0));
// 點通知打開 App：直接到那趟旅程的那一頁
{ const q = new URLSearchParams(location.search), g = q.get('trip'); if (/^[\w-]{1,60}$/.test(g || '')) { goTrip = g; U.na = q.get('area') || U.na; history.replaceState(null, '', location.pathname + location.hash); } }
const came = grab(), u0 = savedUser(); if (u0) enter(u0); else if (came) direct(); else render(1);   // 先用手機裡記住的登入資料，沒網路也能打開

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(r => { const ask = () => navigator.onLine && r.active.postMessage('check'); setTimeout(ask, 3000); document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && ask()); }).catch(e => console.warn(e));
  navigator.serviceWorker.addEventListener('message', e => { if (e.data?.go) return goNow(e.data.go); if (e.data !== 'new') return; newer = true; render(); toast('有新版本', () => location.reload(), '更新'); });
}
