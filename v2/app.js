import * as C from './core.js';
import { CATS, PAYS, EMOJIS, TRANSPORT, PHRASES, CONTACTS, PACK_BASE, PACK_COLD, PACK_COOL, PACK_WARM, PACK_HOT, PACK_WATER } from './data.js';
import { sb, savedUser, makeStore, makeApi, photoUrl, flags, zh } from './api.js';
import { Sync } from './sync.js';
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
const PLAIN = '<svg viewBox="0 0 640 240" role="img" aria-label="插圖：飛機飛過山丘"><rect width="640" height="240" fill="#E1F0F6"/><circle cx="530" cy="60" r="28" fill="#F6D27A" stroke="#3E3A39" stroke-width="3"/><path d="M-10 190Q110 70 230 170T470 140T650 180V250H-10Z" fill="#B9DAA5" stroke="#3E3A39" stroke-width="3"/><path d="M-10 215Q160 150 330 212T650 205V250H-10Z" fill="#F2A497" stroke="#3E3A39" stroke-width="3"/><g class="float"><path d="M210 88l46-10 34-52h18l-14 47 46-9 14-20h13l-7 30 13 25h-15l-19-14-42 6 17 43h-19l-41-40-44 3z" fill="#fff" stroke="#3E3A39" stroke-width="3" stroke-linejoin="round"/></g></svg>';

/* ── 狀態 ── */
let user = null, store = null, api = null, sync = null, unwatch = null, cache = null, list = [], listState = '', upack = {};
const U = { day: null, plan: 'days', money: 'list', by: 'date', q: '', tq: '', game: null, gf: '', packEdit: false, open: {}, days: {}, sort: null, sheet: null, d: null, undo: null, busy: false, auth: 'in', oldGame: null };
const T = () => cache ||= sync.model();
const has = () => !!(sync?.id && sync.base);
const M = id => T().members.find(m => m.id === id) || { n: '已移除的旅伴', e: '👤', a: '' };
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

// 所有修改都走這裡：改一份副本 → 存進手機 → 成功才顯示訊息（附復原）
async function act(fn, msg, always) {
  if (!always && ro()) { toast('旅程已封存，只能查看'); return false; }
  const t = sync.model(), r = fn(t); if (r === false) return false;
  try { const undo = await sync.commit(t); if (msg) toast(typeof msg === 'function' ? msg() : msg, async () => { await undo(); toast('已復原'); }); return true; }
  catch (e) { toast('沒有存成功：' + e.message); return false; }
}

/* ── 共用畫面 ── */
const seg = (k, v, o) => `<div class="seg">${o.map(([a, b]) => `<button data-a="ui" data-k="${k}" data-v="${a}" aria-pressed="${a === v}">${b}</button>`).join('')}</div>`;
const back = t => `<p><a class="btn sm" href="#more">← 更多</a></p><h1 style="margin:12px 0 16px">${t}</h1>`;
const fold = (k, title, c, body, open) => `<details class="fold" data-open="${esc(k)}" ${U.open[k] ?? open ? 'open' : ''}><summary style="background:var(--${c})">${title}</summary>${body}</details>`;
const edit = (a, id, label, x = '') => ro() ? '' : `<button class="edit" data-a="${a}" data-id="${esc(id)}" ${x} aria-label="${esc(label)}">${PEN}</button>`;
const add = (a, t, x = '') => ro() ? '' : `<button class="btn sm" data-a="${a}" ${x}>${t}</button>`;
const isReceipt = e => /[¥₩฿£€$]/.test(e.note);   // 掃描的收據一定會把品項金額寫進備註
function splitTxt(e) { return e.mode === 'custom' ? '自訂分攤' : e.mode === 'equal' ? e.parts.length + ' 人平分' : e.parts[0] === e.by ? '自付' : '算' + M(e.parts[0]).n + '的'; }
function expRow(e, sorting) {
  const s = Object.entries(C.shares(e)).filter(([, v]) => v > .5), wait = sync.queue.some(o => o.t === 'exp' && o.id === e.id);
  const info = [U.by !== 'date' ? md(e.date) : '', e.cat, e.time, splitTxt(e), e.pay, e.store && e.store !== e.name ? e.store : ''].filter(Boolean).map(esc).join('・');
  return `<div class="exp${sorting ? ' sorting' : ''}" data-id="${esc(e.id)}" ${sorting ? '' : `data-a="exp" role="button" tabindex="0"`}>${av(e.by)}<span>${esc(e.name)}<small>${info}</small>${wait ? '<span class="tag" style="background:var(--coral-l)">等待上傳</span>' : ''}${e.manual ? '<span class="tag">↕ 手動</span>' : ''}${e.photo && isReceipt(e) ? `<button class="tag" data-a="photo" data-v="${esc(e.photo)}" style="background:var(--sky-l)">看收據</button>` : ''}${s.length > 1 || s[0]?.[0] !== e.by ? `<small class="sh">${s.map(([k, v]) => `<span>${esc(M(k).n)} ${nt(v)}</span>`).join('')}</small>` : ''}${e.photo && !isReceipt(e) ? `<button class="ph" data-a="photo" data-v="${esc(e.photo)}" aria-label="放大照片"><img src="${esc(img(e.photo))}" alt="" loading="lazy"></button>` : ''}</span><span class="amt num">${fmt(e.amt, e.cur)}<small>${e.cur === 'TWD' ? '' : nt(e.twd)}</small></span></div>`;
}
function spotBox(k) {
  const s = T().spots[k]; if (!s) return '';
  const r = (a, v) => v ? `<dt>${a}</dt><dd class="v num">${esc(v)}</dd><dd><button class="btn sm" data-a="copy" data-v="${esc(v)}">複製</button></dd>` : '';
  return `<div class="spot"><dl>${r('MapCode', s.mc)}${r('電話', s.tel)}${r('地址', s.addr)}</dl>${s.note ? `<p>${esc(s.note)}</p>` : ''}<div class="row" style="margin-top:8px"><a class="btn sm y" target="_blank" rel="noopener" href="${esc(mapOf(s))}">開地圖</a>${s.tel ? `<a class="btn sm" href="tel:${esc(s.tel.replace(/[^\d#+]/g, ''))}">撥打</a>` : ''}${s.addr ? `<button class="btn sm" data-a="driver" data-k="${esc(k)}">給司機看</button>` : ''}</div></div>`;
}
const flight = f => `<div class="card" style="margin-bottom:14px"><div class="pad" style="background:var(--${FC[Math.abs(T().flights.indexOf(f)) % 4]});border-bottom:var(--thin);display:flex;justify-content:space-between;align-items:center"><span>${esc(f.no)}<br>${f.date ? md(f.date) + '（' + wd(f.date) + '）' : ''}${esc(f.air)}</span>${edit('flight', f.id, '修改航班')}</div><div class="pad fl"><div><b class="num">${esc(f.ft || '--:--')}</b><br>${esc(f.from)}</div><span>→</span><div><b class="num">${esc(f.tt || '--:--')}</b><br>${esc(f.to)}</div></div>${f.note ? `<p class="pad soft" style="border-top:2px dotted var(--dot)">${esc(f.note)}</p>` : ''}</div>`;
const ck = (i, g) => `<div class="ckr"><label class="ck"><input type="checkbox" data-ck="${esc(i.id)}" ${i.done ? 'checked' : ''} ${ro() ? 'disabled' : ''}><span>${esc(i.t)}${i.s ? `<small>${esc(i.s)}</small>` : ''}</span></label>${g ? edit('todo', i.id, '修改 ' + i.t) : ''}</div>`;
const bars = (rows, color) => { const m = Math.max(...rows.map(r => r[1]), 1); return rows.map(([k, v, sub, c, l]) => `<div class="bar" style="--c:var(--${c || color})"><div><span>${esc(k)}</span><span class="num">${both(v, l)}</span></div><i style="width:${v / m * 100}%"></i>${sub ? `<small class="soft">${esc(sub)}</small>` : ''}</div>`).join('') || '<p>還沒有花費</p>'; };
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
const winSum = d => { const s = skip => sum(d.players, p => p.id === skip || d.out[p.id] ? 0 : parseInt(d.s[p.id]) || 0); if (d.win) d.s[d.win] = -s(d.win); return s(); };
const sumTxt = n => n ? `加起來是 ${sg(n)}，不是 0。如果玩法本來就這樣，可以直接儲存。` : '加起來剛好是 0';
// 舊版牌局裡，新版還沒有的部分
function oldGames() {
  let dev = null; try { dev = JSON.parse(ls('bt_game')); } catch { /* 沒有 */ }
  const known = sync.view().doc, out = [...C.importGames(U.oldGame?.id === T().id ? U.oldGame.data : null), ...C.importGames(dev, 'bt-')].map(g => ({ ...g, isNew: !known[g.id], rounds: g.rounds.filter(r => !known[r.id]) })).filter(g => (g.isNew && g.players.length) || g.rounds.length);
  return out;
}

/* ── 各頁 ── */
const V = {
  today() {
    const t = T(), d = today(), day = t.days.find(x => x.date === d), left = diffDay(d, t.start), todo = t.todo.flatMap(g => g.items).filter(i => !i.done), all = exps(), bud = t.budget * t.rate, used = sum(all, e => e.twd), pct = bud ? Math.round(used / bud * 100) : 0;
    const cv = t.covers?.[0], art = `<div class="hero">${/^https?:/.test(cv || '') || LOCAL.has(cv) ? `<img src="${esc(img(cv))}" alt="封面照片">` : PLAIN}${guest() || ro() ? '' : '<button class="btn sm cover" data-a="cover">換封面</button>'}`;
    const [a1, a2] = two(all), [b1, b2] = money2(bud - used, t.budget - sum(all, e => C.loc(e, t)));
    const mem = `<section class="faces">${t.members.map(m => `<button data-a="memShow" data-id="${esc(m.id)}">${face(m)}<span>${esc(m.n)}</span></button>`).join('')}</section>`;
    const boxes = x => `<section class="two">${x || `<div class="card">已花費<b class="num">${a1}</b><span class="soft num">${a2 ? a2 + '・' : ''}${all.length} 筆</span></div>`}${bud ? `<div class="card">${bud < used ? '超出預算' : '預算剩下'}<b class="num ${bud < used ? 'neg' : ''}">${b1.replace('−', '')}</b><span class="soft">已用 ${pct}%${b2 ? '・' + b2.replace('−', '') : ''}</span></div>` : '<div class="card">預算<b>還沒設定</b><span class="soft">在「旅程與成員」填</span></div>'}</section>`;
    const spent = all.filter(e => e.date === d).sort(C.byOrder);
    if (!day) return `<section class="card">${art}<div class="pad">${left > 0 ? `<p>距離出發</p><p class="big num">${left} 天</p>` : '<p class="big">旅程已結束</p>'}<p>${range(t.start, t.end)}，共 ${t.days.length} 天</p></div></div></section>${mem}
      ${left > 0 ? `<section><h2>出發前還要做 <a class="btn sm" href="#todo">${todo.length ? '全部 ' + todo.length + ' 項' : '待辦清單'}</a></h2>${todo.length ? `<div class="card pad">${todo.slice(0, 4).map(i => ck(i)).join('')}</div>` : '<div class="empty">目前沒有待辦</div>'}</section>` : ''}
      ${t.flights[0] && left > 0 ? `<section><h2>第一段航班</h2>${flight(t.flights[0])}</section>` : ''}${boxes()}${spent.length ? `<section><h2>今天的花費 <a class="btn sm" href="#money">全部紀錄</a></h2><div class="card" style="padding:0 16px">${spent.map(e => expRow(e)).join('')}</div></section>` : ''}`;
    const nx = day.items.find(i => i.t > now()), i = t.days.indexOf(day), td = all.filter(e => e.date === d).sort(C.byOrder), h = stayOf(t, d), s = nx?.spot && t.spots[nx.spot], [c1, c2] = two(td);
    return `<section class="card">${art}<div class="pad"><p>第 ${i + 1} 天，共 ${t.days.length} 天・${md(d)}（${wd(d)}）${now()}</p><h1>${esc(day.title || t.name)}</h1></div></div></section>
      ${nx ? `<section class="card next pad"><p>下一站・${esc(nx.t)}</p><h3>${esc(nx.txt)}</h3><p class="soft">${esc(nx.sub)}</p><div class="row" style="margin-top:10px">${s ? `<a class="btn y" target="_blank" rel="noopener" href="${esc(mapOf(s))}">導航</a>${s.mc ? `<button class="btn" data-a="copy" data-v="${esc(s.mc)}">複製 MapCode</button>` : ''}` : ''}${ro() ? '' : `<button class="btn" data-a="addFrom" data-id="${esc(nx.id)}">在這裡記帳</button>`}</div></section>` : ''}
      ${boxes(`<div class="card">今天花費<b class="num">${c1}</b><span class="soft num">${c2 ? c2 + '・' : ''}${td.length} 筆</span></div>`)}
      <section><h2>今天的行程 <a class="btn sm" href="#plan">看完整行程</a></h2>${day.items.length ? `<div class="card pad"><ul class="mini">${day.items.map(x => `<li class="${/^\d/.test(x.t) && x.t <= now() ? 'past' : ''}"><span class="num">${esc(x.t)}</span><span>${esc(x.txt)}</span></li>`).join('')}</ul></div>` : '<div class="empty">今天沒有安排</div>'}</section>
      ${h ? `<section><h2>今晚住這裡</h2><div class="card" style="background:var(--green-l)"><p class="pad" style="font-size:19px">${esc(t.spots[h.spot]?.name || '住宿')}</p>${spotBox(h.spot)}</div></section>` : ''}
      <section><h2>今天的花費 <a class="btn sm" href="#money">全部紀錄</a></h2>${td.length ? `<div class="card" style="padding:0 16px">${td.map(e => expRow(e)).join('')}</div>` : '<div class="empty">今天還沒有花費</div>'}</section>${mem}`;
  },
  plan() {
    const t = T(), top = seg('plan', U.plan, [['days', '每日行程'], ['book', '航班與住宿']]);
    if (U.plan === 'book') return top + `<section><h2>航班 ${add('flight', '＋ 新增')}</h2>${t.flights.map(flight).join('') || '<div class="empty">還沒有航班</div>'}</section><section><h2>住宿 ${add('hotel', '＋ 新增')}</h2>${t.hotels.map(h => `<div class="card" style="margin-bottom:14px"><div class="pad" style="background:var(--green-l);border-bottom:var(--thin);display:flex;gap:8px"><div style="flex:1"><span class="tag">${h.from ? md(h.from) + ' 起' : '日期待定'}・${esc(h.n || 1)} 晚</span><p style="font-size:19px">${esc(t.spots[h.spot]?.name || '住宿')}</p><p class="soft">${esc(h.note)}</p></div>${edit('hotel', h.id, '修改住宿')}</div>${spotBox(h.spot)}</div>`).join('') || '<div class="empty">還沒有住宿</div>'}</section>`;
    if (!t.days.some(d => d.date === U.day)) U.day = t.days.some(d => d.date === today()) ? today() : t.days[0].date;
    const d = t.days.find(x => x.date === U.day), areas = [...new Set(t.days.map(x => x.area).filter(Boolean))], col = x => x.area ? AC[areas.indexOf(x.area) % 4] : 'paper', h = stayOf(t, d.date);
    return top + `<div class="days">${t.days.map(x => `<button data-a="ui" data-k="day" data-v="${x.date}" aria-pressed="${x === d}" style="background:var(--${col(x)})"><b class="num">${md(x.date)}</b>${wd(x.date)}${x.area ? '・' + esc(x.area) : ''}</button>`).join('')}</div>
      <section><div style="display:flex;align-items:start;gap:8px"><h1 style="flex:1">${esc(d.title || '這天還沒有標題')}</h1>${edit('dayEdit', '', '修改這一天')}</div>${d.move ? `<p class="soft">${esc(d.move)}</p>` : ''}
      ${d.items.length ? `<ol class="tl">${d.items.map(i => `<li class="${i.must ? 'must' : ''}"><div class="top"><span class="time num">${esc(i.t || '未定')}</span><div><h3>${esc(i.txt)}</h3>${i.sub ? `<p>${esc(i.sub)}</p>` : ''}<div class="row" style="gap:5px;margin-top:4px">${i.must ? '<span class="tag" style="background:var(--coral)">必去</span>' : ''}${(i.tr || []).map(x => `<span class="tag" style="background:var(--${TRANSPORT[x] || 'paper'})">${esc(x)}</span>`).join('')}</div></div>${edit('item', i.id, '修改 ' + i.txt)}</div>${i.spot && t.spots[i.spot] ? `<details data-open="i${esc(i.id)}" ${U.open['i' + i.id] ? 'open' : ''}><summary>導航與電話</summary>${spotBox(i.spot)}</details>` : ''}</li>`).join('')}</ol>` : '<div class="empty" style="margin:16px 0"><p>這天還沒有行程</p></div>'}
      ${ro() ? '' : '<button class="btn wide" data-a="item">＋ 新增行程</button>'}</section>
      ${d.fuel ? fold('fuel', '沿途加油與超商', 'sky-l', `<div><p>${esc(d.fuel.route)}</p><p class="soft">${esc(d.fuel.sum)}</p><table>${d.fuel.list.map(x => `<tr><td>${x[2] === 'g' ? '加油' : '超商'}　${esc(x[1])}</td><td class="num">${esc(x[0])} km</td></tr>`).join('')}</table><p style="margin-top:8px">${esc(d.fuel.note)}</p></div>`) : ''}
      ${d.risks?.length ? fold('risk', '路況風險與備案', 'coral-l', `<div>${d.risks.map(r => `<div class="li"><div class="g">${esc(r.road)}：${esc(r.risk)}<small>改成：${esc(r.plan)}</small></div></div>`).join('')}</div>`) : ''}
      ${d.tips?.length ? fold('tips', '提醒', 'yellow-l', `<ul>${d.tips.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`, 1) : ''}
      ${h ? fold('stay', '住宿：' + esc(t.spots[h.spot]?.name || ''), 'green-l', `<div style="padding:8px 2px">${spotBox(h.spot)}</div>`) : ''}`;
  },
  money() {
    const t = T(), top = seg('money', U.money, [['list', '紀錄'], ['split', '分攤'], ['stat', '統計']]), all = exps();
    if (U.money === 'split') {
      const n = C.nets(t), p = C.plan(n);
      return top + `<section><h2>怎麼還最簡單</h2><div class="card pad" style="background:var(--yellow-l)">${p.map((x, i) => `<div class="li"><div class="g" style="font-size:18px">${esc(M(x.from).n)} 給 ${esc(M(x.to).n)}<b class="num" style="display:block;font-size:26px">${nt(x.amt)}</b>${t.cur === 'TWD' ? '' : `<small class="num">約 ${fmt(x.amt / t.rate, t.cur)}</small>`}</div>${ro() ? '' : `<button class="btn" data-a="settle" data-i="${i}">已還款</button>`}</div>`).join('') || '<p style="font-size:19px">大家都結清了</p>'}</div></section>
      <section><h2>每個人的餘額</h2><div class="card pad">${Object.keys(n).map(k => `<div class="li">${av(k)}<div class="g">${esc(M(k).n)}<small>已付 ${both(...[e => e.twd, e => C.loc(e, t)].map(f => sum(all.filter(e => e.by === k), f)))}・應分攤 ${nt(sum(all, e => C.shares(e)[k] || 0))}</small></div><span class="num ${n[k] > .5 ? 'pos' : n[k] < -.5 ? 'neg' : ''}" style="text-align:right">${n[k] > .5 ? '可收回' : n[k] < -.5 ? '要付出' : '已結清'}<br>${nt(Math.abs(n[k]))}</span></div>`).join('')}</div></section>
      <section><h2>還款紀錄 ${add('settleNew', '＋ 記還款')}</h2>${t.settles.length ? `<div class="card pad">${t.settles.map(s => `<div class="li"><div class="g">${esc(M(s.from).n)} 給 ${esc(M(s.to).n)}<small>${md(s.date)}・${nt(s.amt)}</small></div>${ro() ? '' : `<button class="btn sm" data-a="unsettle" data-id="${esc(s.id)}">刪除</button>`}</div>`).join('')}</div>` : '<div class="empty">還沒有還款紀錄</div>'}</section>
      <section><h2>每個人分攤的明細</h2>${Object.keys(n).map(k => { const a = all.filter(e => C.shares(e)[k] > .5).sort((x, y) => x.date.localeCompare(y.date) || C.byOrder(x, y)); return fold('m' + k, `${esc(M(k).n)}・${a.length} 筆`, 'sky-l', `<div>${a.map(e => `<div class="li"><div class="g">${esc(e.name)}<small>${md(e.date)}・${esc(e.cat)}${e.by === k ? '・付款人' : '・' + esc(M(e.by).n) + '付'}</small></div><span class="num">${nt(C.shares(e)[k])}</span></div>`).join('') || '沒有分攤的花費'}</div>`); }).join('')}</section>`;
    }
    const [a1, a2] = two(all);
    if (U.money === 'stat') {
      const by = f => Object.entries(all.reduce((o, e) => { const x = o[e[f]] ||= [0, 0]; x[0] += e.twd; x[1] += C.loc(e, t); return o; }, {})).map(([k, x]) => [k, ...x]), tot = sum(all, e => e.twd) || 1, desc = a => a.sort((x, y) => y[1] - x[1]), pc = v => Math.round(v / tot * 100) + '%';
      return top + `<section><h1 class="num">${a1}</h1><p class="soft num">${a2 ? a2 + '・' : ''}共 ${all.length} 筆${t.budget ? `，用了預算的 ${Math.round(sum(all, e => e.twd) / (t.budget * t.rate) * 100)}%` : ''}</p></section>
      <section><h2>花在哪裡</h2><div class="card pad">${bars(desc(by('cat')).map(([k, v, l]) => [k, v, pc(v), CC[Math.max(0, CATS.indexOf(k))], l]))}</div></section>
      <section><h2>每天花多少</h2><div class="card pad">${bars(by('date').sort((x, y) => x[0].localeCompare(y[0])).map(([k, v, l]) => [md(k) + '（' + wd(k) + '）', v, '', '', l]), 'coral')}</div></section>
      <section><h2>誰先付的</h2><div class="card pad">${bars(desc(by('by')).map(([k, v, l]) => { const a = all.filter(e => e.by === k), p = PAYS.map(x => [x, sum(a.filter(e => e.pay === x), e => e.twd)]).filter(x => x[1]).map(x => x[0] + ' ' + nt(x[1])); return [M(k).n, v, `${a.length} 筆・${pc(v)}・${p.join('、')}`, '', l]; }), 'sky')}</div></section>
      <section><h2>花最多的 10 筆</h2><div class="card" style="padding:0 16px">${[...all].sort((x, y) => y.twd - x.twd).slice(0, 10).map((e, i) => `<div class="li" data-a="exp" data-id="${esc(e.id)}" role="button" tabindex="0"><span class="num">${i + 1}</span><div class="g">${esc(e.name)}<small>${md(e.date)}・${esc(e.cat)}・${esc(M(e.by).n)}付${e.store && e.store !== e.name ? '・' + esc(e.store) : ''}</small></div><span class="num" style="text-align:right">${both(e.twd, C.loc(e, t))}</span></div>`).join('') || '<p class="pad">還沒有花費</p>'}</div></section>`;
    }
    return top + `<section><h1 class="num" id="tot">${a1}</h1><p class="soft num" id="totSub">${a2 ? a2 + '・' : ''}共 ${all.length} 筆</p></section><input type="search" id="q" placeholder="搜尋項目、店名、備註、日期或金額" aria-label="搜尋花費" value="${esc(U.q)}"><div style="height:12px"></div>${seg('by', U.by, [['date', '依日期'], ['cat', '依分類'], ['by', '依付款人']])}<div id="list">${expList()}</div>`;
  },
  more() {
    const t = T(), a = t.todo.flatMap(g => g.items), p = packGroups().flatMap(x => x[1]), st = packDoc(t).st;
    const L = [['todo', '待辦清單', '全員同步・' + (a.length ? `完成 ${a.filter(i => i.done).length} / ${a.length}` : '還沒有項目')], ['pack', '行李清單', `只有自己看得到・準備好 ${p.filter(i => st[i.name] === 'check').length} / ${p.filter(i => st[i.name] !== 'skip').length}`], ['phrases', '會話卡', '點一下放大給對方看'], ['sos', '緊急聯絡', '報警、救護、道路救援'], ['local', '當地資料', '必吃、活動、伴手禮、規定'], ['game', '牌局計分', `${t.games.length} 場・共 ${sum(t.games, g => g.rounds.length)} 局`], ['info', '旅程與成員', '名稱、日期、匯率、旅伴、邀請碼'], ['trips', '我的旅程', '切換、建立、加入旅程，登出']];
    return `<h1 style="margin-bottom:14px">更多</h1><div class="card pad">${L.map(([k, a, b]) => `<a class="li" style="text-decoration:none;min-height:60px" href="#${k}"><div class="g" style="font-size:18px">${a}<small>${b}</small></div><span aria-hidden="true">›</span></a>`).join('')}</div>`;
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
    if (!g) return back('牌局計分') + imp + `<div class="empty"><p>還沒有牌局</p>${ro() ? '' : '<button class="btn main" data-a="gNew">建立第一個場次</button>'}</div>`;
    const top = back('牌局計分') + imp + `<div class="days">${t.games.map(x => `<button data-a="gPick" data-id="${esc(x.id)}" aria-pressed="${x === g}" style="background:#fff"><b>${esc(x.name)}</b>${md(x.date)}・${x.rounds.length} 局</button>`).join('')}${many ? `<button data-a="gPick" data-id="all" aria-pressed="${all}" style="background:var(--sky-l)"><b>全部場次</b>合計</button>` : ''}${ro() ? '' : '<button data-a="gNew" style="background:var(--yellow-l)"><b>＋</b>新場次</button>'}</div>`;
    const w = !all && !ro(), tools = w ? `<section class="row"><button class="btn sm" data-a="gRen">改場次名稱</button>${g.rounds.length ? '<button class="btn sm" data-a="gReset">分數歸零</button>' : ''}<button class="btn sm" data-a="gDel">刪除場次</button></section>` : '';
    if (!g.players.length) return top + `<div class="empty" style="margin-bottom:20px"><p>還沒有玩家</p>${w ? '<button class="btn main" data-a="gPl">＋ 新增玩家</button>' : ''}</div>` + tools;
    const n = g.rounds.length, f = [3, 5, 10].filter(x => x < n); if (U.gf && !f.includes(+U.gf)) U.gf = '';
    const rs = U.gf ? g.rounds.slice(-U.gf) : g.rounds, st = C.gstat(g.players, rs), pick = (k, fn = Math.max) => { const a = st.filter(x => x.n), v = fn(...a.map(x => x[k])); return [v, a.filter(x => x[k] === v).map(x => pn(x.p).n).join('、')]; };
    const box = (l, [v, who], txt, c) => `<div style="background:var(--${c})">${l}<b class="num">${txt(v)}</b>${esc(who)}</div>`, wi = pick('win'), be = pick('best'), wo = pick('worst', Math.min), sk = pick('streak'), la = pick('last');
    return top + (w ? '<button class="btn main wide" data-a="round" style="margin-bottom:18px">記一局</button>' : '') + (f.length ? seg('gf', U.gf, [['', '全部'], ...f.map(x => [String(x), '最近 ' + x + ' 局'])]) : '') + `
      <section><h2>排名 ${w ? add('gPl', '＋ 玩家') : ''}</h2><div class="card pad">${st.map(x => `<div class="li"><span class="num" style="width:20px;font-size:21px">${st.filter(y => y.tot > x.tot).length + 1}</span>${face(pn(x.p))}<div class="g">${esc(pn(x.p).n)}<small>${x.win} 勝 ${x.lose} 負・均 ${sg(+(x.n ? x.tot / x.n : 0).toFixed(1))}</small>${x.now >= 2 ? `<span class="tag" style="background:var(--coral)">目前 ${x.now} 連勝</span>` : ''}</div><span class="num ${gc(x.tot)}" style="font-size:26px">${sg(x.tot)}</span>${w ? `<button class="edit" data-a="gPlDel" data-id="${esc(x.p.id)}" aria-label="移除 ${esc(pn(x.p).n)}">✕</button>` : ''}</div>`).join('')}</div></section>
      ${n ? `<section><h2>紀錄之最</h2><div class="gs">${box('總分領先', pick('tot'), sg, 'yellow-l')}${wi[0] > 0 ? box('最多勝局', wi, v => v + ' 勝', 'yellow-l') : ''}${be[0] > 0 ? box('單局贏最多', be, sg, 'green-l') : ''}${wo[0] < 0 ? box('單局輸最多', wo, sg, 'coral-l') : ''}${sk[0] >= 2 ? box('最長連勝', sk, v => v + ' 連勝', 'green-l') : ''}${la[0] >= 2 ? box('連續墊底', la, v => v + ' 次', 'coral-l') : ''}</div></section>` : ''}
      ${all ? '' : n ? `<section><h2>每局紀錄</h2><div class="card" style="padding:0 16px">${g.rounds.map((r, i) => { const e = g.players.filter(p => p.id in r.s).sort((x, y) => r.s[y.id] - r.s[x.id]), wn = e.filter(p => r.s[p.id] > 0).map(p => pn(p).n).join('、'); return `<button class="li" ${w ? `data-a="round" data-id="${esc(r.id)}"` : ''}><div class="g">第 ${i + 1} 局${wn ? '・' + esc(wn) + ' 贏' : ''}<small>${md(r.date)}</small><span class="row num" style="gap:2px 14px">${e.map(p => `<span>${esc(pn(p).n)} <span class="${gc(r.s[p.id])}">${sg(r.s[p.id])}</span></span>`).join('')}</span></div>${w ? `<span class="edit" style="margin:0">${PEN}</span>` : ''}</button>`; }).reverse().join('')}</div></section>` : '<div class="empty" style="margin-bottom:20px">還沒有紀錄，按「記一局」開始</div>'}${tools}`;
  },
  info() {
    const t = T(), g = guest(), c = CUR[t.cur]?.[0] || t.cur; return back('旅程與成員') + `${t.archived ? '<section class="card pad" style="background:var(--sky-l)">這趟旅程已封存，只能查看。</section>' : ''}<section class="card pad"><div class="li"><div class="g">${esc(t.name)}<small>${range(t.start, t.end)}，共 ${t.days.length} 天</small></div></div>${t.cur === 'TWD' ? '' : `<div class="li"><div class="g">1 ${c} ＝ ${t.rate} 台幣<small>新帳目用這個匯率，改了不影響舊帳</small></div></div>`}<div class="li"><div class="g">預算<small>${fmt(t.budget, t.cur)}${t.cur === 'TWD' ? '' : '，約 ' + nt(t.budget * t.rate)}</small></div></div>${g || t.archived ? '' : '<button class="btn wide" data-a="tripEdit" style="margin-top:10px">修改旅程</button>'}</section>
      ${t.cur === 'TWD' ? '' : `<section><h2>主要顯示的貨幣</h2>${seg('main', mainCur(), [['TWD', '台幣'], [t.cur, c]])}</section>`}
      <section><h2>旅伴 ${add('mem', '＋ 新增')}</h2><div class="card pad">${t.members.map(m => `<div class="li">${face(m)}<div class="g">${esc(m.n)}${m.id === t.me ? '（我）' : ''}</div>${ro() ? '' : `<button class="btn sm" data-a="mem" data-id="${esc(m.id)}" aria-label="${m.id === t.me ? '換頭像，' : ''}修改 ${esc(m.n)}">${m.id === t.me ? '換頭像' : '修改'}</button>`}</div>`).join('')}</div></section>
      <section class="card pad" style="background:var(--yellow-l)"><p>邀請碼，傳給旅伴就能加入</p><div class="row" style="align-items:center;justify-content:space-between"><b style="font-size:28px">${esc(t.code)}</b><span class="row"><button class="btn" data-a="copy" data-v="${esc(t.code)}">複製</button>${navigator.share ? '<button class="btn" data-a="share">傳給旅伴</button>' : ''}</span></div></section>
      <section><h2>其他</h2><div class="row"><button class="btn sm" data-a="export">下載行程檔</button>${g ? '' : `<button class="btn sm" data-a="archive">${t.archived ? '解除封存' : '封存旅程'}</button>`}<button class="btn sm" data-a="leave">從我的清單移除</button></div></section>`;
  },
  trips() {
    const q = U.tq.trim().toLowerCase(), f = list.filter(x => !q || (x.trip.name || '').toLowerCase().includes(q)), a = f.filter(x => !x.trip.archived), z = f.filter(x => x.trip.archived);
    const row = ({ trip: t }) => `<button class="card tr${t.id === sync.id ? ' on' : ''}" data-a="pick" data-id="${esc(t.id)}"><span style="font-size:20px">${esc(t.name)}</span><br><span class="soft num">${t.start_date && t.end_date ? range(t.start_date, t.end_date) : ''}</span></button>`;
    return `<h1 style="margin-bottom:14px">我的旅程</h1>${list.length > 5 ? `<input type="search" id="tq" placeholder="搜尋旅程" aria-label="搜尋旅程" value="${esc(U.tq)}"><div style="height:14px"></div>` : ''}<div id="tl">${a.map(row).join('') || (listState === 'load' ? '<p class="soft">載入中</p>' : listState === 'net' && !list.length ? '<div class="empty"><p>現在連不上網路</p><button class="btn" data-a="reload">再試一次</button></div>' : `<div class="empty" style="margin-bottom:14px">${q ? '找不到符合的旅程' : '還沒有旅程'}</div>`)}${z.length ? fold('arch', `已封存（${z.length}）`, 'sky-l', `<div>${z.map(row).join('')}</div>`, !!q) : ''}</div>
      <section style="display:grid;gap:10px;margin-top:18px">${guest() ? '' : '<button class="btn main" data-a="newTrip">＋ 建立新旅程</button>'}<button class="btn ${guest() ? 'main' : ''}" data-a="join">用邀請碼加入</button></section>
      <section class="card pad">${guest() ? '<p>免註冊模式</p><p class="soft">這個身分只存在這支手機，清除瀏覽器資料就找不回來。設定信箱和密碼可以保留，旅程不會不見。</p><div class="row" style="margin-top:10px"><button class="btn y" data-a="upgrade">改成正式帳號</button><button class="btn" data-a="logout">登出</button></div>' : `<p class="soft">目前登入</p><p style="overflow-wrap:anywhere">${esc(user.email)}</p><button class="btn" data-a="logout" style="margin-top:10px">登出</button>`}</section>`;
  }
};
// 紀錄清單：同一天內依排序值，日期新到舊
function expList() {
  const q = U.q.trim().toLowerCase(), a = exps().filter(e => !q || [e.name, e.store, e.note, e.cat, e.pay, e.date, md(e.date), e.amt].join(' ').toLowerCase().includes(q)).sort((x, y) => y.date.localeCompare(x.date) || C.byOrder(x, y));
  if (!a.length) return `<div class="empty"><p>${q ? '找不到符合的花費' : '還沒有花費'}</p>${q || ro() ? '' : '<button class="btn y" data-a="add">記第一筆</button>'}</div>`;
  const g = new Map(); a.forEach(e => g.set(e[U.by], [...(g.get(e[U.by]) || []), e])); let ent = [...g]; if (U.by !== 'date') ent.sort((x, y) => sum(y[1], e => e.twd) - sum(x[1], e => e.twd));
  return (q ? `<p class="soft" style="margin-bottom:10px">符合 ${a.length} 筆，共 ${two(a)[0]}</p>` : '') + ent.map(([k, v]) => {
    const s = U.sort === k, date = U.by === 'date', open = !date || q || s || (U.days[k] ?? k === today()), [m1, m2] = two(v);
    return `<section class="card grp"><h3 ${date ? `data-a="dayFold" data-v="${esc(k)}" role="button" tabindex="0" aria-expanded="${!!open}"` : ''}><span>${date ? `${open ? '▾' : '▸'} ${md(k)}（${wd(k)}）${k === today() ? '今天' : ''}` : esc(U.by === 'by' ? M(k).n : k)}<small>${v.length} 筆</small></span><span style="text-align:right" class="num">${m1}<small>${m2}</small></span></h3>${open ? `<div class="gb">${v.map(e => expRow(e, s)).join('')}${v.length > 1 && U.by !== 'by' && !ro() ? `<p style="padding:8px 0"><button class="btn sm${s ? ' y' : ''}" data-a="sort" data-v="${esc(k)}">${s ? '完成排序' : '調整順序'}</button>${s ? ' <span class="soft">按住整列上下拖' + (date ? '' : '，只能在同一天內移動') + '</span>' : ''}</p>` : ''}</div>` : ''}</section>`;
  }).join('');
}

/* ── 登入畫面 ── */
function authView() {
  const m = U.auth, f = (l, k, t, x) => `<label class="f"><span>${l}</span><input id="a-${k}" type="${t}" ${x}></label>`;
  return `<div class="hero card" style="margin-bottom:20px">${PLAIN}<div class="pad"><h1>旅遊記帳</h1><p>行程、記帳、分攤都在這裡</p></div></div><form id="authForm" novalidate><h2>${{ in: '登入', up: '註冊新帳號', forgot: '忘記密碼' }[m]}</h2>${f('信箱', 'email', 'email', 'autocomplete="email" inputmode="email"')}${m === 'forgot' ? '' : f(m === 'up' ? '密碼（至少 6 個字）' : '密碼', 'pw', 'password', `autocomplete="${m === 'up' ? 'new' : 'current'}-password"`)}<div id="authMsg"></div><button class="btn main wide">${{ in: '登入', up: '註冊', forgot: '寄送重設密碼信' }[m]}</button></form>
    <div class="row" style="justify-content:center;margin:14px 0 24px">${[['in', '登入'], ['up', '註冊'], ['forgot', '忘記密碼']].filter(x => x[0] !== m).map(([k, v]) => `<button class="btn sm" data-a="authMode" data-v="${k}">${v}</button>`).join('')}</div>${m === 'in' ? '<div class="empty"><p>只是要加入朋友的旅程？</p><button class="btn y" data-a="guest">免註冊，用邀請碼加入</button></div>' : ''}`;
}
const authMsg = (t, ok) => { $('#authMsg').innerHTML = `<p class="err" role="alert" ${ok ? 'style="background:var(--green-l)"' : ''}>${esc(t)}</p>`; };
const authZh = m => /invalid login/i.test(m) ? '信箱或密碼不對' : /already registered/i.test(m) ? '這個信箱已經註冊過了' : /not confirmed/i.test(m) ? '信箱還沒確認，請先點確認信裡的連結' : /fetch|network/i.test(m) ? '連不上網路，請再試一次' : /rate limit/i.test(m) ? '試太多次了，請稍後再試' : /at least|weak/i.test(m) ? '密碼太短或太簡單' : m;

/* ── 主畫面 ── */
const view = () => { const h = location.hash.slice(1); return !has() ? 'trips' : V[h] ? h : 'today'; };
let lastHtml = '', dragging = false;
function render(top) {
  if (dragging) return; cache = null;
  document.body.classList.toggle('out', !user); if (!user) { $('#app').innerHTML = lastHtml = authView(); $('#offBar').innerHTML = ''; return; }
  const v = view(), n = sync.pending(), bad = sync.failed.length;
  $('#tripBtn').textContent = has() ? T().name : '旅遊記帳';
  $('#net').className = 'net' + (bad || !sync.online ? ' off' : n ? ' wait' : ''); $('#net').innerHTML = `<i></i>${bad ? bad + ' 筆沒存進去' : !sync.online ? '離線' : n ? '上傳中' : '已同步'}`;
  $('#offBar').innerHTML = flags.setup ? '<div class="off-bar"><div class="col">資料庫還沒更新，暫時不能同步。請旅程管理者執行 supabase_v2.sql。</div></div>' : sync.lost && has() ? '<div class="off-bar"><div class="col">你已經不在這趟旅程的成員名單裡，看到的是手機裡的舊資料。</div></div>' : !sync.online && has() ? `<div class="off-bar"><div class="col">沒有網路，仍可看行程和記帳。${n ? n + ' 項修改等待上傳。' : ''}</div></div>` : '';
  $('#nav').innerHTML = has() ? [['today', '今天'], ['plan', '行程'], ['add', '記帳'], ['money', '帳務'], ['more', '更多']].map(([k, t]) => k === 'add' ? `<button data-a="add">${ic(k)}<span>${t}</span></button>` : `<a href="#${k}" class="${v === k || (k === 'more' && !['today', 'plan', 'money'].includes(v)) ? 'on' : ''}">${ic(k)}<span>${t}</span></a>`).join('') : '';
  document.body.classList.toggle('nonav', !has());
  const html = V[v](), f = document.activeElement?.id;
  if (html !== lastHtml || top) {
    if (f === 'q' && v === 'money' && !top) $('#list').innerHTML = expList(); else if (f === 'tq' && !top) { /* 正在打字，不要搶焦點 */ } else $('#app').innerHTML = html;
    lastHtml = html; const s = $('.days'), b = s?.querySelector('[aria-pressed=true]'); if (b) s.scrollLeft = b.offsetLeft - s.offsetLeft - 90;
  }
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
  return `<span class="lab">頭像</span><div class="photo"><span class="av xl">${ph ? `<img src="${esc(ph)}" alt="">` : esc(d[k])}</span>${f(ph ? '換照片' : '選照片')}${f('拍照', 'capture="user"')}${ph ? '<button type="button" class="btn sm" data-a="photoDel">改用圖示</button>' : ''}</div>${ph ? '' : chips(k, EMOJIS.map(x => [x, x]), d[k])}`;
};
const mems = (extra = []) => [...T().members, ...extra.filter(k => k && !T().members.some(m => m.id === k)).map(k => ({ id: k, ...M(k) }))].map(who);
const curs = t => Object.entries(CUR).map(([k, v]) => [k, v[0]]);
const place = d => `<details class="fold" data-open="sp" ${U.open.sp || d.sp.name ? 'open' : ''}><summary>地點、導航與電話</summary><div>${Object.keys(T().spots).length ? `<label class="f"><span>用已經存過的地點</span><select data-pick="spot"><option value="">自己填</option>${Object.entries(T().spots).map(([k, s]) => `<option value="${esc(k)}" ${d.spot === k ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>` : ''}${field('地點名稱', 'sp.name', d.sp.name)}${field('MapCode', 'sp.mc', d.sp.mc)}${field('電話', 'sp.tel', d.sp.tel, 'tel')}${field('地址', 'sp.addr', d.sp.addr)}${field('地點備註', 'sp.note', d.sp.note)}</div></details>`;
const conv = d => !+d.amt || d.cur === 'TWD' ? '' : `約 ${nt(d.amt * d.rate)}（匯率 ${+(+d.rate).toFixed(4)}）`;
const locked = d => ro() || !!(d.id && d.created && d.created !== T().me && T().members.some(m => m.id === d.created));
const customHint = d => { const ids = T().members.map(m => m.id), c = d.custom || {}, blank = ids.filter(k => c[k] === '' || c[k] == null).length, f = C.fillCustom(+d.amt || 0, c, ids); return f ? blank ? `沒填的 ${blank} 人平分剩下的 ${fmt((+d.amt || 0) - sum(ids, k => +c[k] || 0), d.cur)}` : '剛好等於總金額' : `已填 ${fmt(sum(ids, k => +c[k] || 0), d.cur)}，要等於 ${fmt(+d.amt || 0, d.cur)}`; };
const SH = {
  exp(d) {
    const t = T(), c = CUR[d.cur], who = d.mode === 'custom' ? '自訂分攤' : d.mode === 'equal' ? d.parts.length ? d.parts.length + ' 人平分' : '未選分攤' : '算' + M(d.parts[0]).n + '的', L = locked(d), ph = d.blob ? URL.createObjectURL(d.blob) : d.photo ? img(d.photo) : '';
    const photo = `<div class="photo">${ph ? `<button type="button" class="ph" data-a="photo" data-v="${esc(ph)}" aria-label="放大照片"><img src="${esc(ph)}" alt=""></button>` : ''}${ro() ? '' : `<label class="btn sm">${ph ? '換照片' : '＋ 加照片'}<input type="file" accept="image/*" data-file="exp" hidden></label>`}${ph && !L ? '<button type="button" class="btn sm" data-a="photoDel">拿掉照片</button>' : ''}</div>`;
    return [L ? '查看花費' : d.id ? '修改花費' : '記一筆', `${L ? `<p class="err" style="background:var(--sky-l)">${ro() ? '旅程已封存，只能查看。' : `這筆是${esc(M(d.created).n)}記的，只有記的人能修改；你可以補照片。`}</p>` : ''}${d.id ? '' : '<label class="btn wide" style="margin-bottom:14px;background:var(--sky-l)">掃描收據<input type="file" accept="image/*" data-file="scan" hidden></label>'}<fieldset ${L ? 'disabled' : ''}>
      <label class="lab" for="f-amt">金額</label><div class="money"><button type="button" data-a="curSwap" aria-label="切換幣別">${c[1]} ${c[0]}${t.cur === 'TWD' && d.cur === 'TWD' ? '' : ' ⇄'}</button><input id="f-amt" data-f="amt" type="number" inputmode="decimal" step="any" placeholder="0" value="${esc(d.amt)}"></div><p class="soft num" id="conv" style="text-align:right;margin-bottom:8px">${conv(d)}</p>
      ${field('買了什麼', 'name', d.name, 'text', 'placeholder="例：晚餐"')}<span class="lab">分類</span>${chips('cat', CATS.map(x => [x, x]), d.cat)}</fieldset>
      <details class="fold" data-open="exp" ${U.open.exp || L ? 'open' : ''}><summary>${esc(M(d.by).n)}付款・${esc(who)}・${md(d.date)}</summary><div><fieldset ${L ? 'disabled' : ''}>
      <span class="lab">誰付的</span>${chips('by', mems([d.by]), d.by)}<span class="lab">怎麼分</span>${chips('mode', [['equal', '平分'], ['custom', '自訂金額'], ['own', '只算一個人']], d.mode)}
      ${d.mode === 'custom' ? t.members.map(m => field(m.n, 'custom.' + m.id, d.custom?.[m.id] ?? '', 'number', 'inputmode="decimal" step="any" placeholder="自動"')).join('') + `<p class="soft num" id="cst" style="margin:-6px 0 12px">${customHint(d)}</p>` : `<span class="lab">${d.mode === 'own' ? '算誰的' : '分給誰'}</span>${chips('parts', mems(d.parts), d.parts)}`}
      <div class="two">${field('日期', 'date', d.date, 'date')}${field('時間', 'time', d.time, 'time')}</div><span class="lab">付款方式</span>${chips('pay', PAYS.map(x => [x, x]), d.pay)}${field('店家', 'store', d.store)}${area('備註', 'note', d.note, 'style="min-height:80px"')}${d.cur === 'TWD' ? '' : field(`這筆的匯率（1 ${c[0]}等於多少台幣）`, 'rate', +(+d.rate).toFixed(6), 'number', 'step="any" inputmode="decimal"')}</fieldset></div></details>${photo}`, ro() ? '' : L ? d.blob ? '儲存照片' : '' : '儲存', d.id && !ro()];
  },
  scan(d) {
    if (d.busy) return ['掃描收據', `<div class="show"><p style="font-size:20px">${esc(d.busy)}</p><p class="soft" style="margin-top:8px">通常要 10 到 30 秒</p></div>`];
    if (d.fail) return ['沒有辨識成功', `<p class="err">${esc(d.fail)}</p><div class="row"><button type="button" class="btn y" data-a="scanAgain">再試一次</button><button type="button" class="btn" data-a="scanManual">改成手動記帳（保留照片）</button></div>`];
    const r = d.r, sym = CUR[T().cur][1], opts = i => [[me(), M(me()).n + '（我）'], ...T().members.filter(m => m.id !== me()).map(m => [m.id, m.n]), ['ALL', '大家平分'], ['NONE', '不列入']].map(([k, v]) => `<option value="${esc(k)}" ${i.owner_id === k ? 'selected' : ''}>${esc(v)}</option>`).join('');
    return ['收據辨識結果', `${r.dateFixed ? `<p class="err">收據日期讀到「${esc(r.dateFixed)}」，不太合理，已改成今天，請確認。</p>` : ''}${r.priceFixed ? '<p class="err" style="background:var(--yellow-l)">有品項的金額已自動校正成單價。</p>' : ''}${r.mismatch ? '<p class="err">品項加起來和合計對不上，請檢查金額。</p>' : ''}
      ${field('店家', 'store_name_zh', r.store_name_zh)}<div class="two">${field('日期', 'date', r.date, 'date')}${field('時間', 'time', r.time || '', 'time')}</div><span class="lab">分類</span>${chips('category', CATS.map(x => [x, x]), r.category)}<span class="lab">付款方式</span>${chips('payment', PAYS.map(x => [x, x]), r.payment)}
      <h2>每一項算誰的</h2><div class="row" style="margin-bottom:8px"><button type="button" class="btn sm" data-a="scanAll" data-v="ALL">全部平分</button><button type="button" class="btn sm" data-a="scanAll" data-v="me">全部算我的</button></div>
      <div class="card pad" style="margin-bottom:14px">${r.items.map((i, x) => `<div class="li" style="flex-wrap:wrap;${i.owner_id === 'NONE' ? 'opacity:.5' : ''}"><div class="g" style="min-width:55%">${esc(i.name_zh)}<small class="num">${esc(i.name_ja || '')} ${sym}${i.price.toLocaleString()}${i.quantity > 1 ? ' × ' + i.quantity : ''}</small></div><span class="num">${sym}${(i.price * i.quantity).toLocaleString()}</span><div class="row" style="width:100%"><select data-own="${x}" aria-label="${esc(i.name_zh)}算誰的" class="btn">${opts(i)}</select>${i.quantity > 1 ? `<button type="button" class="btn sm" data-a="scanSplit" data-i="${x}">拆出 1 個</button>` : ''}<button type="button" class="btn sm" data-a="scanItem" data-i="${x}">改</button></div>${!['ALL', 'NONE', me()].includes(i.owner_id) ? `<label class="ck" style="width:100%;border:0;padding:2px 0"><input type="checkbox" data-paid="${x}" ${i.settled ? 'checked' : ''}><span style="text-decoration:none">他已經把錢給我了</span></label>` : ''}</div>`).join('')}<button type="button" class="btn sm" data-a="scanItem" style="margin-top:10px">＋ 新增品項</button></div>
      <p class="soft num">${r.discount ? `折扣 −${sym}${r.discount.toLocaleString()}　` : ''}${r.tax ? `${r.tax_included ? '內含稅' : '外加稅'} ${sym}${r.tax.toLocaleString()}` : ''}</p>${field('收據合計（實際付的錢）', 'total', r.total, 'number', 'inputmode="decimal"')}<p>會記成 <b id="scanSum" class="num">${sym}${C.receiptTotal(r).toLocaleString()}</b></p>`, '儲存'];
  },
  item: d => [d.id ? '修改行程' : '新增行程', `<div class="two">${field('日期', 'date', d.date, 'date', `min="${T().start}" max="${T().end}"`)}${field('時間（可不填）', 't', d.t, 'time')}</div>${field('要做什麼', 'txt', d.txt, 'text', 'placeholder="例：搭船看流冰"')}${field('備註', 'sub', d.sub)}<span class="lab">標記</span>${chips('must', [['1', '必去']], d.must ? '1' : '')}<span class="lab">交通方式</span>${chips('tr', [...new Set([...Object.keys(TRANSPORT), ...d.tr])].map(x => [x, x]), d.tr)}${place(d)}${d.id ? '<div class="row" style="margin-bottom:12px"><button type="button" class="btn sm" data-a="itemMove" data-n="-1">往前移</button><button type="button" class="btn sm" data-a="itemMove" data-n="1">往後移</button></div>' : ''}`, '儲存', d.id],
  day: d => ['修改這一天', field('標題', 'title', d.title) + field('地區', 'area', d.area) + field('交通', 'move', d.move) + area('提醒（一行一項）', 'tips', d.tips), '儲存'],
  flight: d => [d.id ? '修改航班' : '新增航班', `<div class="two">${field('航空公司', 'air', d.air)}${field('班號', 'no', d.no)}</div>${field('日期', 'date', d.date, 'date')}<div class="two">${field('出發地', 'from', d.from)}${field('起飛', 'ft', d.ft, 'time')}</div><div class="two">${field('目的地', 'to', d.to)}${field('抵達', 'tt', d.tt, 'time')}</div>${field('備註', 'note', d.note)}`, '儲存', d.id],
  hotel: d => [d.id ? '修改住宿' : '新增住宿', `<div class="two">${field('入住日期', 'from', d.from, 'date')}${field('住幾晚', 'n', d.n, 'number', 'min="1" inputmode="numeric"')}</div>${field('備註', 'note', d.note)}${place(d)}`, '儲存', d.id],
  todo: d => [d.id ? '修改待辦' : '新增待辦', field('要做什麼', 't', d.t) + field('備註', 's', d.s), '儲存', d.id],
  todog: d => [d.id ? '修改分類' : '新增分類', field('分類名稱', 'title', d.title, 'text', 'placeholder="例：出發前要完成"'), '儲存', d.id],
  jp: d => [d.i === undefined ? '新增一句' : '修改', field('什麼時候用', 'when', d.when) + field('當地語言', 'jp', d.jp) + field('中文意思', 'zh', d.zh), '儲存', d.i !== undefined],
  sos: d => [d.i === undefined ? '新增聯絡方式' : '修改聯絡方式', field('名稱', 'n', d.n) + field('電話', 'num', d.num, 'tel') + field('說明', 'p', d.p), '儲存', d.i !== undefined],
  local: d => [d.id ? '修改這一區' : '新增一區', field('標題', 'title', d.title, 'text', 'placeholder="例：必吃"') + area('內容（一行一項，用「｜」分開名稱和說明）', 'txt', d.txt, 'style="min-height:220px" placeholder="海鮮丼｜和商市場早上去"'), '儲存', d.id],
  settle: d => ['記一筆還款', `<span class="lab">誰還的</span>${chips('from', mems(), d.from)}<span class="lab">還給誰</span>${chips('to', mems(), d.to)}${field('金額（台幣）', 'amt', d.amt, 'number', 'inputmode="decimal"')}${field('日期', 'date', d.date, 'date')}`, '儲存'],
  newTrip(d) {
    return ['建立新旅程', `<span class="lab">從哪裡開始</span>${chips('from', [['', '空白行程'], ...(has() ? [['copy', '複製「' + T().name + '」']] : []), ['file', '用行程檔']], d.from)}${d.from === 'file' ? `<label class="btn wide y" style="margin-bottom:12px">${d.file ? '已選：' + esc(d.file.name) : '選擇行程檔'}<input type="file" accept=".json,application/json" data-file="trip" hidden></label>` : d.from ? '<p class="soft" style="margin-bottom:12px">會複製行程、地點、清單和旅伴名單，日期自動往後推。帳目和牌局不會複製。</p>' : ''}
      ${field('旅程名稱', 'name', d.name, 'text', 'placeholder="例：首爾五日"')}<div class="two">${field('出發', 'start', d.start, 'date')}${field('回來', 'end', d.end, 'date')}</div><span class="lab">當地貨幣</span>${chips('cur', curs(), d.cur)}${d.cur === 'TWD' ? '' : field(`1 ${CUR[d.cur][0]}等於多少台幣（請改成你換到的匯率）`, 'rate', d.rate, 'number', 'step="any" inputmode="decimal"')}${field(`預算（${CUR[d.cur][0]}，可以不填）`, 'budget', d.budget, 'number', 'inputmode="numeric"')}${field('你的名字', 'me', d.me)}${avatarPick(d, 'emoji')}`, '建立'];
  },
  tripEdit: d => ['修改旅程', field('旅程名稱', 'name', d.name) + `<div class="two">${field('出發', 'start', d.start, 'date')}${field('回來', 'end', d.end, 'date')}</div><span class="lab">當地貨幣</span>${chips('cur', curs(), d.cur)}` + (d.cur === 'TWD' ? '' : field(`1 ${CUR[d.cur]?.[0] || d.cur}等於多少台幣`, 'rate', d.rate, 'number', 'step="any" inputmode="decimal"') + '<p class="soft" style="margin:-8px 0 14px">只影響之後新增的帳，已記的帳維持當時匯率。</p>') + field(`預算（${CUR[d.cur]?.[0] || d.cur}）`, 'budget', d.budget, 'number', 'inputmode="numeric"'), '儲存'],
  join(d) {
    if (!d.trip) return ['加入旅程', field('邀請碼', 'code', d.code, 'text', 'autocapitalize="characters" autocomplete="off" style="font-size:26px;letter-spacing:3px;text-transform:uppercase"'), '查詢'];
    return ['加入「' + d.trip.name + '」', `<p class="soft">${d.trip.start_date && d.trip.end_date ? range(d.trip.start_date, d.trip.end_date) : ''}</p><span class="lab" style="margin-top:12px">你是哪一位？</span>${chips('pick', [...d.trip.members.map(m => who({ id: m.id, n: m.name, e: m.emoji, a: m.avatar_url })), ['new', '＋ 都不是，新增我']], d.pick)}${d.pick === 'new' ? field('你的名字', 'name', d.name) + avatarPick(d, 'emoji') : ''}`, '加入'];
  },
  mem(d) {
    const mine = d.id && d.id === T().me;
    return [d.id ? '修改旅伴' : '新增旅伴', `${d.id ? '' : '<p class="soft" style="margin-bottom:10px">不需要對方使用 App，也能幫他記帳。</p>'}${field('名字', 'n', d.n)}${avatarPick(d, 'e')}${d.id && !mine ? '<button type="button" class="btn sm" data-a="setMe" style="margin-bottom:14px">這個人是我</button>' : ''}`, '儲存', d.id && !mine && !guest()];
  },
  memShow(d) { const a = exps().filter(e => e.by === d.id), n = C.nets(T())[d.id] || 0; return [M(d.id).n, `<div class="show">${face(M(d.id), 'av xl')}<p>${d.id === T().me ? '這是我' : ''}</p></div><div class="two"><div class="card">先付了<b class="num">${nt(sum(a, e => e.twd))}</b><span class="soft">${a.length} 筆</span></div><div class="card">${n > .5 ? '可收回' : n < -.5 ? '要付出' : '餘額'}<b class="num">${nt(Math.abs(n))}</b></div></div>${ro() ? '' : `<button type="button" class="btn wide" data-a="mem" data-id="${esc(d.id)}" style="margin-top:14px">換頭像或改名字</button>`}`]; },
  crop: () => ['調整頭像', '<p class="soft">拖曳移動，兩指或滑桿放大</p><canvas id="cv" width="480" height="480"></canvas><input type="range" id="zoom" min="1" max="4" step="0.01" value="1" aria-label="放大">', '使用這張'],
  one: d => [d.title, (d.html || '') + field(d.label, 'v', d.v, d.type || 'text', d.x || ''), d.btn || '新增'],
  packAdd: d => ['新增行李', field('項目名稱', 'name', d.name) + field('圖示（可不填）', 'emoji', d.emoji) + `<span class="lab">分類</span>${chips('cat', ['證件', '電子', '藥品', '盥洗', '衣物', '雜項', '自訂'].map(x => [x, x]), d.cat)}`, '新增'],
  gPl: d => ['新增玩家', (d.can.length ? `<span class="lab">旅伴（可以選好幾位）</span>${chips('sel', d.can.map(who), d.sel)}` : '<p class="soft" style="margin-bottom:12px">旅伴都已經加入了</p>') + field('其他人的名字', 'name', d.name, 'text', 'placeholder="不是旅伴也可以加"'), '加入'],
  round(d) { const n = winSum(d); return [d.id ? '修改這一局' : '記一局', `<p class="soft">選了贏家，分數會用其他人的分數自動算。</p>${d.players.map(p => { const w = d.win === p.id, o = d.out[p.id], x = pn(p), dis = w || o ? 'disabled' : '', id = esc(p.id), st = (n, l, t) => `<button type="button" class="btn" data-a="gStep" data-id="${id}" data-n="${n}" aria-label="${esc(x.n)}${l}" ${dis}>${t}</button>`; return `<div class="gr${w ? ' win' : ''}${o ? ' out' : ''}"><div>${face(x)}<span style="flex:1;font-size:18px">${esc(x.n)}</span><button type="button" class="btn" data-a="gWin" data-id="${id}" aria-pressed="${w}">贏家</button><button type="button" class="btn" data-a="gOut" data-id="${id}" aria-pressed="${!!o}">沒上場</button></div><div class="pad4">${st('flip', '正負切換', '±')}${st(-1, '減 1 分', '−')}<input id="f-s-${id}" class="num" data-f="s.${id}" type="number" value="${esc(d.s[p.id] ?? '')}" placeholder="0" aria-label="${esc(x.n)}的分數" ${w || o ? 'readonly' : ''}>${st(1, '加 1 分', '＋')}</div></div>`; }).join('')}<p id="gsum" style="padding:12px 0" class="${n ? 'neg' : 'pos'}">${sumTxt(n)}</p>`, '儲存', d.id]; },
  show: d => ['給對方看', `<div class="show"><b>${esc(d.x)}</b><p style="font-size:20px;margin-top:14px">${esc(d.y)}</p></div>`],
  photo: d => ['照片', `<img class="full" src="${esc(img(d.v))}" alt="照片">`],
  net() { const f = sync.failed; return ['同步狀態', `<p>${sync.online ? '已連線' : '現在沒有網路'}，${sync.pending() ? sync.pending() + ' 項修改等待上傳' : '沒有等待上傳的修改'}。</p>${f.length ? `<h2 style="margin-top:16px">沒有存進資料庫的修改</h2><div class="card pad" style="margin-bottom:12px">${f.map(o => `<div class="li"><div class="g">${esc(o.row?.name || o.row?.data?.txt || o.row?.data?.name || o.row?.data?.t || { exp: '帳目', doc: '行程資料', mem: '旅伴', trip: '旅程設定', photo: '照片', upack: '行李清單' }[o.t])}<small>${esc(o.err)}</small></div></div>`).join('')}</div><div class="row"><button type="button" class="btn y" data-a="retry">再試一次</button><button type="button" class="btn" data-a="discard">放棄這些修改</button></div>` : '<button type="button" class="btn wide" data-a="syncNow" style="margin-top:14px">現在同步</button>'}`]; },
  sure: d => [d.title, `<p style="font-size:18px;margin-bottom:16px">${esc(d.text)}</p>`, d.ok]
};
const dlg = $('#dlg');
function sheet(k, d) {
  if (k) { tip.hidden = true; U.sheet = k; U.d = d || {}; U.open.exp = U.open.sp = false; } const [t, b, ok, del] = SH[U.sheet](U.d), y = k ? 0 : dlg.scrollTop;
  dlg.innerHTML = `<form method="dialog" id="form" novalidate><div class="dh"><h2 id="dlgT">${esc(t)}</h2><button type="button" class="x" data-a="close" aria-label="關閉">✕</button></div>${b}<div id="err"></div>${ok || del ? `<div class="foot">${del ? '<button type="button" class="btn" data-a="del">刪除</button>' : ''}${ok ? `<button class="btn main">${ok}</button>` : ''}</div>` : ''}</form>`;
  if (!dlg.open) dlg.showModal(); if (!tip.hidden) placeTip(); dlg.scrollTop = y;
}
const fail = m => { $('#err').innerHTML = `<p class="err" role="alert">${esc(m)}</p>`; $('#err').scrollIntoView({ block: 'nearest' }); return false; };
const close = () => { if (dlg.open) dlg.close(); U.sheet = null; }, leave = () => U.sheet === 'crop' ? sheet(...U.d.back) : close();   // 取消裁切要回到原本的表單，填好的資料才不會不見
// 提示要蓋在彈出視窗上面，所以視窗開著時放進視窗，關掉再放回頁面（視窗重畫會清掉內容，因此固定記住這個元素）
const tip = $('#toast'), placeTip = () => (dlg.open ? dlg : document.body).append(tip); dlg.addEventListener('close', placeTip); dlg.addEventListener('cancel', e => { if (U.sheet === 'crop') { e.preventDefault(); leave(); } });
let tm; function toast(m, undo, label = '復原') { U.undo = undo || null; const t = tip; t.innerHTML = `<span>${esc(m)}</span>${undo ? `<button data-a="undo">${label}</button>` : '<span></span>'}`; t.hidden = false; placeTip(); clearTimeout(tm); tm = setTimeout(() => t.hidden = true, undo ? 7000 : 3200); }
const sure = (title, text, ok, fn) => sheet('sure', { title, text, ok, fn });
const newExp = o => ({ name: '', amt: '', cur: T().cur, rate: T().cur === 'TWD' ? 1 : T().rate, cat: '餐飲', by: me(), mode: T().members.length > 1 ? 'equal' : 'own', parts: T().members.map(m => m.id), date: today(), time: now(), pay: '現金', store: '', note: '', photo: '', created: me(), ...o });
const spotOf = d => d.spot && T().spots[d.spot] ? structuredClone(T().spots[d.spot]) : {};
function putSpot(t, d) { const s = Object.fromEntries(Object.entries(d.sp || {}).map(([k, v]) => [k, String(v ?? '').trim()]).filter(x => x[1])); if (!s.name) return ''; const k = d.spot && t.spots[d.spot] ? d.spot : uid('s'); const old = t.spots[k]; if (old && s.q && (old.name !== s.name || (old.addr || '') !== (s.addr || ''))) delete s.q; t.spots[k] = s; return k; }   // 改了名稱或地址，舊的地圖搜尋字就不準了
const putItem = (day, it) => { const a = day.items.filter(x => x.id !== it.id), i = it.t ? a.findIndex(x => /^\d/.test(x.t) && x.t > it.t) : -1; delete it.o; i < 0 ? a.push(it) : a.splice(i, 0, it); day.items = a; };
const pickF = (d, ...k) => Object.fromEntries(k.map(x => [x, typeof d[x] === 'string' ? d[x].trim() : d[x]]));
const upsert = (a, x) => { const i = a.findIndex(y => y.id === x.id); i < 0 ? a.push(x) : a[i] = { ...a[i], ...x }; };
const own = (t, k, def) => { if (!t[k].length) t[k] = def.map((x, i) => ({ ...x, id: `${k}:d${i}` })); return t[k]; };   // 第一次修改預設內容時，才把它存進這趟旅程

/* ── 照片 ── */
async function shrink(file, w, h, q) {   // 縮小再存：上傳快、省空間，解析度仍夠看清收據
  const b = await createImageBitmap(file, { imageOrientation: 'from-image' }), s = Math.min(1, w / b.width, h / b.height), c = document.createElement('canvas');
  c.width = Math.round(b.width * s); c.height = Math.round(b.height * s); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); b.close?.();
  return new Promise((ok, no) => c.toBlob(x => x ? ok(x) : no(new Error('照片轉檔失敗')), 'image/jpeg', q));
}
async function keepPhoto(blob, folder) { const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`, url = photoUrl(path); await store.put('p:' + path, blob); LOCAL.set(url, URL.createObjectURL(blob)); return { url, send: () => sync.push([{ t: 'photo', a: 'up', id: path }]) }; }
const FILES = {
  async exp(f) { U.d.blob = await shrink(f, 1568, 1568, .72); sheet(); },
  async scan(f) { const blob = await shrink(f, 1568, 1568, .72); U.sheet = 'scan'; U.d = { blob }; scan(); },
  async mem(f) { const back = [U.sheet, U.d], b = await createImageBitmap(f, { imageOrientation: 'from-image' }); sheet('crop', { b, x: 0, y: 0, z: 1, back }); drawCrop(); },
  async cover(f) { const p = await keepPhoto(await shrink(f, 1200, 675, .85), 'covers'); if (await act(t => { t.covers = [p.url, ...(t.covers || []).slice(1)]; }, '封面已更新')) p.send(); },
  async trip(f) { const j = JSON.parse(await f.text()); if (!Array.isArray(j.docs) || !j.start || !j.end) return toast('這不是行程檔'); Object.assign(U.d, { file: { name: f.name, ...j }, name: U.d.name || j.name || '', start: j.start, end: j.end, cur: CUR[j.currency] ? j.currency : U.d.cur, rate: j.rate || CUR[j.currency]?.[2] || U.d.rate, budget: j.budget || U.d.budget }); U.d.file.name = f.name; sheet(); }
};
function drawCrop() { const d = U.d, c = $('#cv'); if (!c) return; const s = 480 / Math.min(d.b.width, d.b.height) * d.z, w = d.b.width * s, h = d.b.height * s; d.x = Math.max(-(w - 480) / 2, Math.min((w - 480) / 2, d.x)); d.y = Math.max(-(h - 480) / 2, Math.min((h - 480) / 2, d.y)); c.getContext('2d').drawImage(d.b, 240 - w / 2 + d.x, 240 - h / 2 + d.y, w, h); }
async function scan() {
  const d = U.d; if (!navigator.onLine) { d.fail = '辨識需要網路。可以先手動記帳並保留照片。'; return sheet(); }
  d.fail = ''; d.busy = 'AI 正在辨識收據'; sheet();
  try {
    const r = C.fixReceipt(await api.scan(d.blob), today()); if (!r.items.length) throw new Error('沒有讀到任何品項');
    r.items.forEach(i => { i.owner_id = me(); i.settled = false; }); if (!CATS.includes(r.category)) r.category = '購物'; if (!PAYS.includes(r.payment)) r.payment = '現金'; r.total = +r.total || C.receiptTotal(r); r.discount = +r.discount || 0; r.tax = +r.tax || 0; d.r = r;
  } catch (e) { d.fail = zh(e.message); }
  d.busy = ''; if (U.d === d && dlg.open) sheet(); else if (d.r) toast('收據辨識好了', () => { U.sheet = 'scan'; U.d = d; sheet(); }, '打開');
}

/* ── 儲存 ── */
const SV = {
  async exp(d) {
    let p = null; const pic = async () => { if (d.blob) p = await keepPhoto(d.blob, 'receipts'); };
    if (locked(d)) { if (!d.blob || ro()) return; await pic(); const ok = await act(t => { t.exps.find(e => e.id === d.id).photo = p.url; }, '照片已加上'); if (ok) p.send(); return ok; }
    if (!(+d.amt > 0)) return fail('請填金額'); if (!d.name.trim()) return fail('請填買了什麼'); if (!d.date) return fail('請選日期'); if (d.cur !== 'TWD' && !(+d.rate > 0)) return fail('匯率要大於 0');
    let custom; if (d.mode === 'custom') { custom = C.fillCustom(+d.amt, d.custom || {}, T().members.map(m => m.id)); if (!custom) { U.open.exp = true; return fail('自訂分攤：' + customHint(d)); } } else if (!d.parts.length) return fail('請選擇分給誰');
    await pic(); const { blob, ...x } = d, old = T().exps.find(e => e.id === d.id), min = toMin(d.time);
    const e = C.priced({ ...x, custom, name: d.name.trim(), store: d.store.trim(), note: d.note.trim(), id: d.id || uid('exp'), photo: p ? p.url : d.photo }); if (e.mode === 'equal' && e.parts.length === 1) e.mode = 'own';
    if (!old) { e.ord = min ?? nowMin(); e.manual = false; } else if (min != null && (d.time !== old.time || d.date !== old.date)) { e.ord = min; e.manual = false; }   // 時間有改才重新照時間排，手動排的位置不會無故跑掉
    U.days[e.date] = true; const ok = await act(t => { const i = t.exps.findIndex(y => y.id === e.id); i < 0 ? t.exps.push(e) : t.exps[i] = e; }, () => sync.online ? '已儲存' : '已存在手機，連線後自動上傳'); if (ok && p) p.send(); return ok;
  },
  async scan(d) {
    if (!d.r) return false; const r = d.r; if (!(+r.total > 0)) return fail('請填合計金額'); if (!r.date) return fail('請選日期'); if (!r.items.some(i => i.owner_id !== 'NONE')) return fail('所有品項都不列入，沒有可以儲存的內容');
    r.total = +r.total; const p = await keepPhoto(d.blob, 'receipts'), a = C.receiptExps(r, { me: me(), members: T().members, rate: T().rate, cur: T().cur, nowMin: nowMin(), id: () => uid('exp'), photo: p.url });
    U.days[r.date] = true; const ok = await act(t => { t.exps.push(...a); }, a.length > 1 ? `已分成 ${a.length} 筆存好` : '收據已儲存'); if (ok) p.send(); return ok;
  },
  item(d) { if (!d.txt.trim()) return fail('請填要做什麼'); if (!T().days.some(x => x.date === d.date)) return fail('日期要在旅程期間內'); U.day = d.date;
    return act(t => { const from = t.days.find(x => x.items.some(i => i.id === d.id)), to = t.days.find(x => x.date === d.date), old = from?.items.find(i => i.id === d.id), it = { ...old, id: d.id || uid('i'), ...pickF(d, 't', 'txt', 'sub', 'must', 'tr'), spot: putSpot(t, d) }; if (old && from === to && old.t === it.t) to.items[to.items.indexOf(old)] = it; else { if (from) from.items = from.items.filter(i => i !== old); putItem(to, it); } }, '行程已儲存'); },
  day: d => act(t => { Object.assign(t.days.find(x => x.date === U.day), pickF(d, 'title', 'area', 'move'), { tips: d.tips.split('\n').map(x => x.trim()).filter(Boolean) }); }, '已更新'),
  flight(d) { if (!d.no.trim() && !d.from.trim()) return fail('請填班號或出發地'); return act(t => { upsert(t.flights, { id: d.id || uid('f'), ...pickF(d, 'air', 'no', 'date', 'from', 'ft', 'to', 'tt', 'note') }); t.flights.sort((a, b) => (a.date + a.ft).localeCompare(b.date + b.ft)); }, '航班已儲存'); },
  hotel(d) { if (!d.sp.name?.trim()) { U.open.sp = true; return fail('請填地點名稱'); } if (!d.from || !(+d.n > 0)) return fail('請填入住日期和晚數'); return act(t => { upsert(t.hotels, { id: d.id || uid('h'), from: d.from, n: Math.round(+d.n), note: d.note.trim(), spot: putSpot(t, d) }); t.hotels.sort((a, b) => a.from.localeCompare(b.from)); }, '住宿已儲存'); },
  todo(d) { if (!d.t.trim()) return fail('請填要做什麼'); return act(t => { const g = t.todo.find(x => x.id === d.g || x.items.some(i => i.id === d.id)); if (!g) return false; upsert(g.items, { id: d.id || uid('t'), ...pickF(d, 't', 's') }); }, '已儲存'); },
  todog(d) { if (!d.title.trim()) return fail('請填分類名稱'); return act(t => { const g = t.todo.find(x => x.id === d.id); g ? g.title = d.title.trim() : t.todo.push({ id: uid('g'), title: d.title.trim(), items: [] }); }, '已儲存'); },
  jp(d) { if (!d.jp.trim()) return fail('請填當地語言'); return act(t => { const a = own(t, 'jp', phrases()), x = pickF(d, 'when', 'jp', 'zh'); d.i === undefined ? a.push({ id: uid('j'), ...x }) : Object.assign(a[d.i], x); }, '已儲存'); },
  sos(d) { if (!d.n.trim() || !d.num.trim()) return fail('請填名稱和電話'); return act(t => { const a = own(t, 'sos', contacts()), x = pickF(d, 'n', 'num', 'p'); d.i === undefined ? a.push({ id: uid('c'), ...x }) : Object.assign(a[d.i], x); }, '已儲存'); },
  local(d) { if (!d.title.trim()) return fail('請填標題'); return act(t => upsert(t.local, { id: d.id || uid('l'), title: d.title.trim(), items: d.txt.split('\n').map(x => x.trim()).filter(Boolean).map(x => { const i = x.search(/[｜|]/); return i < 0 ? [x, ''] : [x.slice(0, i).trim(), x.slice(i + 1).trim()]; }) }), '已儲存'); },
  settle(d) { if (!d.from || !d.to || d.from === d.to) return fail('請選兩個不同的人'); if (!(+d.amt > 0)) return fail('請填金額'); if (!d.date) return fail('請選日期'); return act(t => { t.settles.push({ id: uid('st'), from: d.from, to: d.to, amt: +d.amt, date: d.date }); }, '已記下還款'); },
  async newTrip(d) {
    if (d.from === 'file' && !d.file) return fail('請先選擇行程檔'); if (!d.name.trim()) return fail('請填旅程名稱'); const bad = badDates(d); if (bad) return fail(bad); if (!(+d.rate > 0)) return fail('匯率要大於 0'); if (!d.me.trim()) return fail('請填你的名字');
    const id = uid('trip'), my = uid('mb'), src = d.from === 'copy' ? T() : d.from === 'file' ? C.build({ trip: { start_date: d.file.start, end_date: d.file.end, currency: d.file.currency }, doc: Object.fromEntries(d.file.docs.map(x => [x.id, x])) }) : null;
    const code = Array.from(crypto.getRandomValues(new Uint8Array(6)), x => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x % 32]).join('');
    const p = d.blob ? await keepPhoto(d.blob, 'avatars') : null;
    await api.create({ trip: { id, name: d.name.trim(), start_date: d.start, end_date: d.end, budget: +d.budget || 0, rate: d.cur === 'TWD' ? 1 : +d.rate, currency: d.cur, invite_code: code, ...(d.from === 'file' && /^art\/[\w-]+\.svg$/.test(d.file.cover || '') ? { cover_photos: [new URL(d.file.cover, location).href] } : {}) },
      me: { id: my, name: d.me.trim(), emoji: d.emoji, avatar_url: p ? p.url : null }, others: d.from === 'copy' ? T().members.filter(m => m.id !== T().me).map(m => ({ id: uid('mb'), name: m.n, emoji: m.e, avatar_url: m.a || null })) : [], docs: src ? C.copyDocs(src, d.start, d.end, d.from === 'file') : [] });
    await openTrip(id); p?.send(); loadList(); location.hash = 'plan'; toast('旅程已建立'); return true;
  },
  tripEdit(d) {
    if (!d.name.trim()) return fail('請填旅程名稱'); const bad = badDates(d); if (bad) return fail(bad); if (d.cur !== 'TWD' && !(+d.rate > 0)) return fail('匯率要大於 0');
    const lost = T().days.find(x => (x.date < d.start || x.date > d.end) && x.items.length); if (lost) return fail(`${md(lost.date)} 還有行程，請先移走再縮短日期`);
    return act(t => { Object.assign(t, { name: d.name.trim(), start: d.start, end: d.end, cur: d.cur, rate: d.cur === 'TWD' ? 1 : +d.rate, budget: +d.budget || 0 }); }, '已更新');
  },
  async join(d) {
    if (!d.trip) { const code = d.code.trim().toUpperCase(); if (!code) return fail('請輸入邀請碼'); const t = await api.preview(code); if (!t) return fail('找不到這個邀請碼'); Object.assign(d, { code, trip: t, pick: t.members.length ? '' : 'new', name: '', emoji: EMOJIS[0] }); sheet(); return false; }
    if (!d.pick) return fail('請選你是哪一位'); const isNew = d.pick === 'new'; if (isNew && !d.name.trim()) return fail('請填你的名字'); const id = isNew ? uid('mb') : d.pick;
    await api.join(d.code, id); const p = isNew && d.blob ? await keepPhoto(d.blob, 'avatars') : null; if (isNew) await api.addMember(d.trip.id, { id, name: d.name.trim(), emoji: d.emoji, avatar_url: p ? p.url : null });
    await openTrip(d.trip.id); p?.send(); loadList(); location.hash = 'today'; toast('已加入 ' + d.trip.name); return true;
  },
  async mem(d) { if (!d.n.trim()) return fail('請填名字'); let p = null; if (d.blob) p = await keepPhoto(d.blob, 'avatars'); const ok = await act(t => { const x = { id: d.id || uid('mb'), n: d.n.trim(), e: d.e, a: p ? p.url : d.a }; upsert(t.members, x); }, '已儲存'); if (ok && p) p.send(); return ok; },
  async crop(d) { const c = document.createElement('canvas'); c.width = c.height = 320; c.getContext('2d').drawImage($('#cv'), 0, 0, 320, 320); d.back[1].blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .85)); sheet(...d.back); return false; },
  one(d) { const v = d.v.trim(); if (!v) return fail('請填內容'); return d.fn(v); },
  async packAdd(d) { const name = d.name.trim(); if (!name) return fail('請填項目名稱'); if (packGroups().some(g => g[1].some(i => i.name === name))) return fail('已經有這一項了'); await saveUpack({ ...upack, hiddenItems: upack.hiddenItems || [], customItems: [...(upack.customItems || []), { emoji: d.emoji.trim() || '📦', name, cat: d.cat }] }, '已新增'); return true; },
  gPl(d) { const n = d.name.trim(); if (!d.sel.length && !n) return fail('請選旅伴或填名字'); if (n && G().players.some(p => pn(p).n === n)) return fail('已經有同名的玩家'); return act(t => { const g = G(t); d.sel.forEach(id => { const m = M(id); g.players.push({ id: uid('gp'), ref: id, n: m.n, e: m.e }); }); if (n) g.players.push({ id: uid('gp'), n, e: '' }); }, `已加入 ${d.sel.length + (n ? 1 : 0)} 位玩家`); },
  round(d) { winSum(d); const s = {}; d.players.forEach(p => { if (!d.out[p.id]) s[p.id] = parseInt(d.s[p.id]) || 0; }); if (Object.keys(s).length < 2) return fail('至少要有兩個人上場'); return act(t => { const g = t.games.find(x => x.id === d.g), r = g.rounds.find(x => x.id === d.id); r ? r.s = s : g.rounds.push({ id: uid('r'), date: today(), s }); }, d.id ? '已更新' : '已記錄這一局'); },
  sure: d => d.fn()
};
const badDates = d => !d.start || !d.end || d.end < d.start ? '回來的日期要在出發之後' : diffDay(d.start, d.end) > 365 ? '旅程最長一年' : '';

/* ── 動作 ── */
const step = fn => () => act(fn);
const A = {
  add() { if (!has()) return; if (ro()) return toast('旅程已封存，不能新增花費'); sheet('exp', newExp()); },
  addFrom(b) { const it = T().days.flatMap(d => d.items).find(i => i.id === b.id), s = it.spot && T().spots[it.spot]; sheet('exp', newExp({ name: it.txt, store: s ? s.name : '', cat: /餐|麵|丼|市場|食/.test(it.txt) ? '餐飲' : /車|巴士|JR/.test(it.txt) ? '交通' : '門票' })); },
  exp: b => sheet('exp', structuredClone(exps().find(e => e.id === b.id))),
  curSwap() { const d = U.d, c = T().cur; if (c === 'TWD' && d.cur === 'TWD') return; d.cur = d.cur === 'TWD' ? c : 'TWD'; d.rate = d.cur === 'TWD' ? 1 : T().rate; sheet(); },
  photo: b => sheet('photo', { v: b.v }), photoDel() { U.d.blob = null; U.d.photo = U.d.a = ''; sheet(); }, cover: () => $('#coverFile').click(),
  scanAgain: scan, scanManual() { const { blob } = U.d; sheet('exp', newExp({ blob })); },
  scanAll(b) { U.d.r.items.forEach(i => { i.owner_id = b.v === 'me' ? me() : b.v; i.settled = false; }); sheet(); },
  scanSplit(b) { const a = U.d.r.items, i = a[b.i]; i.quantity--; a.splice(+b.i + 1, 0, { ...i, quantity: 1 }); sheet(); },
  scanItem(b) { const d = U.d, i = d.r.items[b.i]; sheet('one', { title: i ? '修改品項' : '新增品項', html: `<label class="f"><span>名稱</span><input data-f="nm" value="${esc(i?.name_zh || '')}"></label>`, nm: i?.name_zh || '', label: '單價', v: String(i?.price ?? ''), type: 'number', btn: '確定', fn() { const x = U.d; if (!x.nm.trim() || !(+x.v > 0)) return fail('請填名稱和金額'); if (i) { d.r.total += (+x.v - i.price) * i.quantity; Object.assign(i, { name_zh: x.nm.trim(), price: +x.v }); } else { d.r.items.push({ name_zh: x.nm.trim(), name_ja: '', price: +x.v, quantity: 1, owner_id: me(), settled: false }); d.r.total += +x.v; } d.r.mismatch = false; sheet('scan', d); return false; } }); },
  item(b) { const day = T().days.find(d => d.items.some(x => x.id === b.id)), i = day?.items.find(x => x.id === b.id), d = i ? { t: '', sub: '', tr: [], ...structuredClone(i), date: day.date } : { t: '', txt: '', sub: '', tr: [], date: U.day }; d.sp = spotOf(d); sheet('item', d); },
  async itemMove(b) { const id = U.d.id; await act(t => { const a = t.days.find(d => d.items.some(i => i.id === id)).items, i = a.findIndex(x => x.id === id), j = i + +b.n; if (j < 0 || j >= a.length) return false; const [x] = a.splice(i, 1); delete x.o; a.splice(j, 0, x); }, '順序已調整'); close(); render(); },
  dayEdit() { const d = T().days.find(x => x.date === U.day); sheet('day', { title: d.title, area: d.area, move: d.move, tips: d.tips.join('\n') }); },
  flight: b => sheet('flight', { air: '', no: '', date: T().start, from: '', ft: '', to: '', tt: '', note: '', ...T().flights.find(x => x.id === b.id) }),
  hotel(b) { const d = { from: T().start, n: 1, note: '', ...T().hotels.find(x => x.id === b.id) }; d.sp = spotOf(d); sheet('hotel', d); U.open.sp = true; sheet(); },
  todo: b => sheet('todo', { t: '', s: '', g: b.g, ...T().todo.flatMap(g => g.items).find(i => i.id === b.id) }), todog: b => sheet('todog', { title: '', ...pickF(T().todo.find(g => g.id === b.id) || { title: '' }, 'id', 'title') }),
  jp: b => sheet('jp', b.id === undefined ? { when: '', jp: '', zh: '' } : { when: '', zh: '', ...phrases()[b.id], i: +b.id }), sos: b => sheet('sos', b.id === undefined ? { n: '', num: '', p: '' } : { num: '', p: '', ...contacts()[b.id], i: +b.id }),
  local(b) { const g = T().local.find(x => x.id === b.id); sheet('local', { id: g?.id, title: g?.title || '', txt: g ? g.items.map(([a, c]) => c ? a + '｜' + c : a).join('\n') : '' }); },
  async del() {
    const id = U.d.id, i = U.d.i, no = a => a.filter(x => x.id !== id), F = { exp: t => { t.exps = no(t.exps); }, item: t => t.days.forEach(d => d.items = no(d.items)), flight: t => { t.flights = no(t.flights); }, hotel: t => { t.hotels = no(t.hotels); }, todo: t => t.todo.forEach(g => g.items = no(g.items)), todog: t => { t.todo = no(t.todo); }, local: t => { t.local = no(t.local); }, round: t => t.games.forEach(g => g.rounds = no(g.rounds)), jp: t => { own(t, 'jp', phrases()).splice(i, 1); }, sos: t => { own(t, 'sos', contacts()).splice(i, 1); } };
    if (U.sheet === 'mem') { const n = C.nets(T())[id] || 0, used = exps().some(e => e.by === id || e.parts.includes(id)) || T().settles.some(s => s.from === id || s.to === id); if (used) return fail(`${M(id).n}有帳目${Math.abs(n) > .5 ? '，還沒結清' : ''}，移除會讓分攤算錯，所以不能移除`); return sure('移除旅伴', `確定要移除「${M(id).n}」嗎？他的帳號會看不到這趟旅程。`, '移除', () => act(t => { t.members = no(t.members); }, '已移除')); }
    const f = F[U.sheet]; if (await act(f, '已刪除')) { close(); render(); }
  },
  settle(b) { const p = C.plan(C.nets(T()))[b.i]; act(t => { t.settles.push({ id: uid('st'), date: today(), ...p }); }, '已記下還款'); }, settleNew: () => sheet('settle', { from: me(), to: '', amt: '', date: today() }), unsettle: b => act(t => { t.settles = t.settles.filter(s => s.id !== b.id); }, '已刪除還款紀錄'),
  dayFold(b) { const o = U.days[b.v] ?? b.v === today(); U.days[b.v] = !o; if (U.sort === b.v) U.sort = null; render(); }, sort(b) { U.sort = U.sort === b.v ? null : b.v; render(); },
  packSet: b => act(t => { t.pack = { ...packDoc(t), [b.k]: b.v }; }, '', 1), packSkip: b => packMark(b.v, 'skip'), packEdit() { U.packEdit = !U.packEdit; render(); },
  packReset: () => act(t => { t.pack = { ...packDoc(t), st: {} }; }, '已清除全部勾選', 1), packAdd: () => sheet('packAdd', { name: '', emoji: '', cat: '自訂' }),
  packDel(b) { const c = upack.customItems || [], h = upack.hiddenItems || []; saveUpack(c.some(i => i.name === b.v) ? { customItems: c.filter(i => i.name !== b.v), hiddenItems: h } : { customItems: c, hiddenItems: [...h, b.v] }, '已刪除 ' + b.v); }, packRestore: () => saveUpack({ customItems: upack.customItems || [], hiddenItems: [] }, '預設項目都放回來了'),
  round(b) { const g = G(), r = g.rounds.find(x => x.id === b.id); if (g.players.length < 2) return toast('至少要有兩位玩家'); sheet('round', { id: r?.id, g: g.id, players: g.players, s: { ...r?.s }, win: '', out: r ? Object.fromEntries(g.players.filter(p => !(p.id in r.s)).map(p => [p.id, true])) : {} }); },
  gWin(b) { const d = U.d; d.win = d.win === b.id ? '' : b.id; delete d.out[b.id]; sheet(); }, gOut(b) { const d = U.d; d.out[b.id] ? delete d.out[b.id] : d.out[b.id] = true; if (d.win === b.id) d.win = ''; sheet(); }, gStep(b) { const s = U.d.s, v = parseInt(s[b.id]) || 0; s[b.id] = b.n === 'flip' ? -v || 0 : v + +b.n; sheet(); },
  gPick(b) { U.game = b.id; U.gf = ''; render(); }, gNew: () => sheet('one', { title: '新場次', label: '場次名稱', v: '第 ' + (T().games.length + 1) + ' 場', btn: '建立', fn(v) { const id = uid('g'); U.game = id; U.gf = ''; return act(t => { t.games.push({ id, name: v, date: today(), players: [], rounds: [] }); }, '已建立 ' + v); } }),
  gRen: () => sheet('one', { title: '改場次名稱', label: '場次名稱', v: G().name, btn: '儲存', fn: v => act(t => { G(t).name = v; }, '已更新') }), gDel() { const g = G(); U.game = null; act(t => { t.games = t.games.filter(x => x.id !== g.id); }, '已刪除 ' + g.name); }, gReset: () => act(t => { G(t).rounds = []; }, '分數已歸零，玩家保留'),
  gPl() { const has = G().players.map(p => p.ref); sheet('gPl', { can: T().members.filter(m => !has.includes(m.id)), sel: [], name: '' }); },
  gPlDel(b) { const n = pn(G().players.find(p => p.id === b.id)).n; act(t => { const g = G(t); g.players = g.players.filter(x => x.id !== b.id); g.rounds.forEach(r => delete r.s[b.id]); g.rounds = g.rounds.filter(r => Object.keys(r.s).length); }, `已移除 ${n} 和對應的分數`); },
  async gImport() { const old = oldGames(); if (await act(t => old.forEach(({ isNew, ...g }) => { const x = t.games.find(y => y.id === g.id); if (x) { g.players.forEach(p => { if (!x.players.some(y => y.id === p.id)) x.players.push(p); }); x.rounds.push(...g.rounds); } else if (isNew) t.games.push(g); }), '舊版牌局已帶入')) ls('bt_game', null); },
  show: b => sheet('show', b), driver(b) { const s = T().spots[b.k]; sheet('show', { x: s.addr, y: s.name }); }, memShow: b => sheet('memShow', { id: b.id }), mem: b => sheet('mem', { n: '', e: EMOJIS[T().members.length % EMOJIS.length], a: '', ...T().members.find(m => m.id === b.id) }),
  async setMe() { const id = U.d.id; try { await api.setMe(T().id, id); await sync.sync(); close(); toast('之後會用「' + M(id).n + '」的身分記帳'); render(); } catch (e) { fail('需要網路：' + zh(e.message)); } },
  tripEdit() { const { name, start, end, rate, budget, cur } = T(); sheet('tripEdit', { name, start, end, rate, budget, cur }); }, archive() { const v = !T().archived; if (!v) return act(t => { t.archived = false; }, '已解除封存', 1); sure('封存旅程', '封存後只能查看，帳目和行程都會保留，之後可以解除。', '封存', () => act(t => { t.archived = true; }, '旅程已封存', 1)); },
  leave: () => sure('從我的清單移除', '只會從你的帳號移除，旅程和帳目都還在，之後可以用邀請碼重新加入。', '移除', async () => { if (!navigator.onLine) return fail('需要網路才能移除'); await sync.sync(); if (sync.pending()) return fail('還有修改沒上傳，請先連線同步'); const id = sync.id; await api.leave(id); await store.del('b:' + id); unwatch?.(); sync.id = null; sync.base = null; await store.del('cur'); await loadList(); location.hash = 'trips'; return true; }),
  export() { const t = T(), docs = C.copyDocs(t, t.start, t.end, 1), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ v: 1, name: t.name, start: t.start, end: t.end, currency: t.cur, rate: t.rate, budget: t.budget, docs })], { type: 'application/json' })); a.download = t.name.replace(/[\\/:*?"<>|]/g, '') + '.json'; a.click(); toast('行程檔不含帳目，可以拿來建立下一趟旅程'); },
  share: () => navigator.share({ title: T().name, text: `一起用旅遊記帳：${location.origin + location.pathname}\n邀請碼：${T().code}` }).catch(() => {}),
  trips() { location.hash = 'trips'; loadList(); }, async pick(b) { await openTrip(b.id); location.hash = 'today'; render(1); }, reload: () => loadList(),
  newTrip() { if (!navigator.onLine) return toast('建立旅程需要網路'); const s = addDay(today(), 30); sheet('newTrip', { from: '', name: '', start: s, end: addDay(s, 4), cur: 'JPY', rate: CUR.JPY[2], budget: '', me: has() ? M(me()).n : '', emoji: has() && EMOJIS.includes(M(me()).e) ? M(me()).e : EMOJIS[0] }); }, join: () => navigator.onLine ? sheet('join', { code: '' }) : toast('加入旅程需要網路'),
  authMode(b) { U.auth = b.v; render(); }, async guest() { const { error } = await sb.auth.signInAnonymously(); if (error) authMsg(authZh(error.message)); else setTimeout(() => sheet('join', { code: '' }), 400); },
  upgrade: () => sheet('one', { title: '改成正式帳號', html: '<label class="f"><span>信箱</span><input data-f="mail" type="email" autocomplete="email"></label>', mail: '', label: '密碼（至少 6 個字）', v: '', type: 'password', x: 'autocomplete="new-password"', btn: '設定', async fn(v) { if (!U.d.mail.trim() || v.length < 6) return fail('請填信箱，密碼至少 6 個字'); const { error } = await sb.auth.updateUser({ email: U.d.mail.trim(), password: v }); if (error) return fail(authZh(error.message)); toast('已寄出確認信，點了信裡的連結就完成'); return true; } }),
  logout() { const n = sync.pending(); sure('登出', n ? `還有 ${n} 項修改沒有上傳，登出會不見。請先連上網路再登出。` : guest() ? '免註冊的身分登出後就找不回來，要重新用邀請碼加入。' : '手機裡的離線資料會清除，重新登入就會再下載。', n ? '仍要登出' : '登出', async () => { unwatch?.(); await store.clear(); await sb.auth.signOut({ scope: 'local' }); return true; }); },
  net: () => sheet('net'), async retry() { close(); await sync.retry(); toast(sync.failed.length ? '仍然沒有存進去' : '都存進去了'); }, async discard() { await sync.discard(); close(); toast('已放棄'); }, async syncNow() { close(); await sync.sync(); toast(sync.online ? '已同步' : '連不上網路'); },
  close: leave, undo() { const f = U.undo; tip.hidden = true; f?.(); }, async copy(b) { try { await navigator.clipboard.writeText(b.v); toast('已複製 ' + b.v); } catch { toast('無法自動複製，請長按文字：' + b.v); } },
  ui(b) { if (b.k === 'main') ls('tripCurrency_' + T().id, b.v); else U[b.k] = b.v; if (b.k === 'by') U.sort = null; render(); },
  set(b) {
    const d = U.sheet === 'scan' ? U.d.r : U.d, flip = (a, v) => a.includes(v) ? a.filter(x => x !== v) : [...a, v];
    if (b.k === 'parts') d.parts = d.mode === 'own' ? [b.v] : flip(d.parts, b.v); else if (b.k === 'sel' || b.k === 'tr') d[b.k] = flip(d[b.k], b.v); else if (b.k === 'must') d.must = !d.must;
    else if (b.k === 'mode') { d.mode = b.v; d.parts = b.v === 'own' ? [d.by] : T().members.map(m => m.id); if (b.v === 'custom') d.custom = {}; }
    else { if (b.k === 'cur' && d.cur !== b.v) d.rate = CUR[b.v][2]; d[b.k] = b.v; } sheet();
  }
};
const packMark = (k, v) => act(t => { const p = packDoc(t), st = { ...p.st }; if (st[k] === v) delete st[k]; else st[k] = v; t.pack = { ...p, st }; }, '', 1);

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
  e.preventDefault(); if (e.target.id === 'authForm') return login(); if (e.target.id !== 'form' || U.busy) return;
  const k = U.sheet, b = e.target.querySelector('.foot .main'); U.busy = true; if (b) b.disabled = true; $('#err').innerHTML = '';
  try { const r = await SV[k]?.(U.d); if (r) { if (dlg.open && U.sheet === k) close(); render(); } } catch (x) { fail('沒有完成：' + authZh(zh(x.message))); } finally { U.busy = false; if (b?.isConnected) b.disabled = false; }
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
  const t = e.target; if (t.id === 'q') { U.q = t.value; $('#list').innerHTML = expList(); return; } if (t.id === 'tq') { U.tq = t.value; const x = document.createElement('div'); x.innerHTML = V.trips(); $('#tl').innerHTML = x.querySelector('#tl').innerHTML; return; } if (t.id === 'zoom') { U.d.z = +t.value; return drawCrop(); }
  if (!t.dataset.f) return; $('#err').innerHTML = ''; const f = t.dataset.f, i = f.indexOf('.'), o = U.sheet === 'scan' ? U.d.r : U.d; if (i > 0) (o[f.slice(0, i)] ??= {})[f.slice(i + 1)] = t.value; else o[f] = t.value;
  if (U.sheet === 'round') { const n = winSum(U.d), w = U.d.win && document.getElementById('f-s-' + U.d.win); if (w) w.value = U.d.s[U.d.win]; $('#gsum').className = n ? 'neg' : 'pos'; $('#gsum').textContent = sumTxt(n); }
  if (U.sheet === 'exp') { $('#conv').textContent = conv(U.d); if ($('#cst')) $('#cst').textContent = customHint(U.d); } if (f === 'total') $('#scanSum').textContent = CUR[T().cur][1] + C.receiptTotal({ ...o, total: +o.total }).toLocaleString();
});
document.addEventListener('change', async e => {
  const t = e.target, s = t.dataset; if (s.ck) act(x => { const i = x.todo.flatMap(g => g.items).find(y => y.id === s.ck); if (!i) return false; i.done = t.checked; }); else if (s.pk) packMark(s.pk, 'check'); else if (s.water !== undefined) A.packSet({ k: 'water', v: t.checked });
  else if (s.own) { Object.assign(U.d.r.items[s.own], { owner_id: t.value, settled: false }); sheet(); } else if (s.paid) U.d.r.items[s.paid].settled = t.checked; else if (s.pick) { U.d.spot = t.value; U.d.sp = spotOf(U.d); U.open.sp = true; sheet(); }
  else if (s.file && t.files[0]) { const f = t.files[0]; t.value = ''; try { await FILES[s.file](f); } catch (x) { toast('這個檔案讀不出來：' + x.message); } }
});
document.addEventListener('toggle', e => { const k = e.target.dataset?.open; if (k) U.open[k] = e.target.open; }, true);
// 裁切頭像：一指移動、兩指放大
const pts = new Map(); document.addEventListener('pointerdown', e => { if (e.target.id === 'cv') { pts.set(e.pointerId, [e.clientX, e.clientY]); e.preventDefault(); } });
document.addEventListener('pointermove', e => {
  const o = pts.get(e.pointerId), d = U.d; if (!o || U.sheet !== 'crop') return; const n = [e.clientX, e.clientY], s = 480 / $('#cv').clientWidth, far = p => { const [q] = [...pts].filter(x => x[0] !== e.pointerId).map(x => x[1]); return Math.hypot(p[0] - q[0], p[1] - q[1]) || 1; };
  if (pts.size > 1) { d.z = Math.max(1, Math.min(4, d.z * far(n) / far(o))); $('#zoom').value = d.z; } else { d.x += (n[0] - o[0]) * s; d.y += (n[1] - o[1]) * s; }
  pts.set(e.pointerId, n); drawCrop();
}); for (const k of ['pointerup', 'pointercancel']) document.addEventListener(k, e => pts.delete(e.pointerId));
// 電腦上可以把收據照片拖進「記一筆」
document.addEventListener('dragover', e => { if (U.sheet === 'exp') e.preventDefault(); }); document.addEventListener('drop', async e => { if (U.sheet !== 'exp') return; e.preventDefault(); const f = [...e.dataTransfer.files].find(x => x.type.startsWith('image/')); if (f && !U.d.id) try { await FILES.scan(f); } catch (x) { toast('這個檔案讀不出來：' + x.message); } });
addEventListener('hashchange', () => { if (dlg.open) close(); U.sort = null; if (view() === 'game') loadOldGame(); if (view() === 'trips') loadList(); render(1); });
document.addEventListener('error', e => { if (e.target.tagName === 'IMG' && !e.target.closest('#dlg')) e.target.replaceWith(Object.assign(document.createElement('small'), { textContent: '照片' })); }, true);
addEventListener('unhandledrejection', e => { console.error(e.reason); toast('發生問題：' + (e.reason?.message || e.reason)); });

/* ── 載入與同步 ── */
async function loadOldGame() { const id = T().id; if (U.oldGame?.id === id || !navigator.onLine) return; try { U.oldGame = { id, data: await api.oldGame(id) }; render(); } catch { /* 下次打開再試 */ } }
async function loadList() { if (!user) return; const u = user.id; if (!list.length) list = await store.get('list') || []; listState = 'load'; render(); try { const l = await api.list(); if (user?.id !== u) return; list = l; listState = ''; sync.online = true; await store.put('list', l); } catch (e) { if (e.setup) flags.setup = true; listState = 'net'; if (sync) sync.online = false; } render(); }
async function openTrip(id) {
  Object.assign(U, { day: null, q: '', game: null, gf: '', sort: null, days: {}, oldGame: null }); unwatch?.(); const ok = await sync.open(id);
  if (!ok) { sync.id = null; render(); return toast(sync.lost ? '你已經不在這趟旅程裡' : '第一次打開這趟旅程需要網路'); }
  await store.put('cur', id); unwatch = api.watch(id, soon); if (view() === 'game') loadOldGame(); render();
}
let st; const soon = () => { clearTimeout(st); st = setTimeout(() => sync?.sync(), 400); };
const awake = () => { if (document.visibilityState === 'visible' && user && sync) sync.sync(); };
addEventListener('online', () => { lastHtml = ''; awake(); }); addEventListener('offline', () => { if (sync) { sync.online = false; render(); } }); document.addEventListener('visibilitychange', awake); setInterval(awake, 15000);
let starting = null;
async function enter(u) {
  if (user?.id === u.id && sync) { user = u; return; } if (starting === u.id) return; starting = u.id; store = makeStore(u.id);
  try { await store.keys(); } catch { toast('這個瀏覽器不允許儲存資料（可能是無痕模式），請換一般視窗開啟'); starting = null; return; }
  api = makeApi(store, u); sync = new Sync({ api, store, onChange: () => render(), lock: navigator.locks ? f => navigator.locks.request('sync-' + u.id, f) : null }); await sync.init(); user = u; list = [];
  for (const k of await store.keys()) if (k.startsWith('p:')) { const b = await store.get(k); if (b) LOCAL.set(photoUrl(k.slice(2)), URL.createObjectURL(b)); }
  upack = await store.get('upack') || {}; if (!sync.queue.some(o => o.t === 'upack')) api.userPack().then(d => { if (d) { upack = d; store.put('upack', d); render(); } }).catch(() => {});
  const cur = await store.get('cur') || ls('jpTripId'); render(1); if (cur) await openTrip(cur).catch(() => {}); loadList(); starting = null; navigator.storage?.persist?.();
}
function leaveApp() { unwatch?.(); user = sync = store = api = null; list = []; starting = null; lastHtml = ''; close(); render(1); }
sb.auth.onAuthStateChange((ev, s) => setTimeout(() => {   // 不能在這個回呼裡直接再呼叫登入相關功能，會卡住
  if (ev === 'SIGNED_OUT') leaveApp(); else if (s?.user) enter(s.user);
  if (ev === 'PASSWORD_RECOVERY') sheet('one', { title: '設定新密碼', label: '新密碼（至少 6 個字）', v: '', type: 'password', x: 'autocomplete="new-password"', btn: '儲存', async fn(v) { if (v.length < 6) return fail('密碼至少 6 個字'); const { error } = await sb.auth.updateUser({ password: v }); if (error) return fail(authZh(error.message)); toast('密碼已更新'); return true; } });
}, 0));
const u0 = savedUser(); if (u0) enter(u0); else render(1);   // 先用手機裡記住的登入資料，沒網路也能打開

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(r => { const ask = () => navigator.onLine && r.active.postMessage('check'); setTimeout(ask, 3000); document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && ask()); }).catch(e => console.warn(e));
  navigator.serviceWorker.addEventListener('message', e => { if (e.data === 'new') toast('有新版本', () => location.reload(), '更新'); });
}
