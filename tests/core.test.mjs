import test from 'node:test'; import assert from 'node:assert/strict';
import * as C from '../v2/core.js';
import { oldSplit, oldNets, oldReceipt } from './old.mjs';
const mem = [{ id: 'a', name: '甲', emoji: '😊' }, { id: 'b', name: '乙', emoji: '👩' }, { id: 'c', name: '丙', emoji: '😎' }];
const trip = { id: 't', name: '旅程', start_date: '2027-02-10', end_date: '2027-02-12', rate: .2, budget: 500000, currency: 'JPY', invite_code: 'X' };
const row = (id, amount, o = {}) => ({ id, trip_id: 't', name: id, amount, amount_original: amount, amount_twd: Math.round(amount * .2), currency: 'JPY', date: '2027-02-10', cat: '餐飲', pay: '現金', store: '', notes: null, payer_id: 'a', split_mode: 'equal', participants: { a: true, b: true, c: true }, photo_url: null, created_by: 'a', time_min: null, sort_order: 700, sort_manual: false, ...o });
const bundle = (exp = [], doc = []) => ({ trip, me: 'a', mem: Object.fromEntries(mem.map((m, i) => [m.id, m])), exp: Object.fromEntries(exp.map(e => [e.id, e])), doc: Object.fromEntries(doc.map(d => [d.id, d])) });

const mixed = [row('e1', 1000), row('e2', 777, { payer_id: 'b', split_mode: 'custom', participants: { a: 700, b: 77, c: 0 } }), row('e3', 5000, { split_mode: 'payer', participants: {} }),
  row('e4', 1800, { participants: { b: true, a: false } }), row('e5', 300, { currency: 'TWD', amount_twd: 300, payer_id: 'c', participants: { a: true, c: true } }), row('e6', 1560, { amount_twd: null }), row('e7', 100, { participants: {} }), row('e8', 90, { split_mode: 'custom', participants: {} })];
test('分攤與還款建議：每種分法都要跟舊版算出一樣的錢', () => {
  const T = C.build(bundle(mixed)), n = C.nets(T), o = oldNets(mem, mixed, .2);
  for (const k in o) assert.ok(Math.abs(o[k] - n[k]) < 1e-6, `${k} 舊 ${o[k]} 新 ${n[k]}`);
  assert.deepEqual(C.plan(n).map(p => [p.from, p.to, p.amt]), oldSplit(mem, mixed, .2).map(p => [p.from, p.to, p.amount]));
});
test('帳目總和一定平衡，包含已經不在旅程裡的人', () => {
  const T = C.build(bundle([row('x', 1000, { payer_id: '走掉的人' })]));
  assert.ok(Math.abs(Object.values(C.nets(T)).reduce((a, b) => a + b, 0)) < 1e-6);
});
test('還款後餘額歸零，不需要再改帳目', () => {
  const T = C.build(bundle([row('e1', 3000)]));
  C.plan(C.nets(T)).forEach((p, i) => T.settles.push({ id: 's' + i, date: '2027-02-11', ...p }));
  assert.deepEqual(C.plan(C.nets(T)), []);
});
test('改旅程匯率，已記的帳不變', () => {
  const b = bundle([row('e1', 1000)]); b.trip = { ...trip, rate: .5 };
  const T = C.build(b); assert.equal(T.exps[0].twd, 200); assert.equal(T.exps[0].rate, .2);
});
test('存回資料庫的欄位舊版讀得懂：每筆都有台幣、分攤格式相同', () => {
  const T = C.build(bundle()); const base = { id: 'n', name: '晚餐', amt: 1000, cur: 'JPY', rate: .21, date: '2027-02-10', cat: '餐飲', pay: '現金', by: 'a', parts: ['a', 'b'], mode: 'equal', store: '', note: '', time: '18:30', ord: 1110, created: 'a' };
  T.exps.push(C.priced(base), C.priced({ ...base, id: 'o', mode: 'own', parts: ['b'] }), C.priced({ ...base, id: 'p', mode: 'own', parts: ['a'] }), C.priced({ ...base, id: 'q', mode: 'custom', custom: { a: '400', b: 600 } }));
  const r = Object.fromEntries(C.diff(C.build(bundle()), T).map(o => [o.id, o.row]));
  assert.equal(r.n.amount_twd, 210); assert.equal(r.n.time_min, 1110); assert.deepEqual(r.n.participants, { a: true, b: true });
  assert.deepEqual([r.o.split_mode, r.o.participants], ['equal', { b: true }]); assert.equal(r.p.split_mode, 'payer');
  assert.deepEqual(r.q.participants, { a: 400, b: 600 });
  const rows = Object.values(r); const n = C.nets(T), o = oldNets(mem, rows, .2); for (const k in o) assert.ok(Math.abs(o[k] - n[k]) < 1e-6);
});
test('只讀取再存回，不會產生任何多餘的修改', () => assert.deepEqual(C.diff(C.build(bundle(mixed)), C.build(bundle(mixed))), []));
test('只改一個欄位就只送那個欄位，不蓋掉別人剛改的其他欄位', () => {
  const T = C.build(bundle(mixed)); T.exps.find(e => e.id === 'e1').note = '好吃';
  assert.deepEqual(C.diff(C.build(bundle(mixed)), T).map(o => [o.t, o.a, o.id, o.row]), [['exp', 'upd', 'e1', { notes: '好吃' }]]);
});

test('自訂分攤：沒填的人平分剩下的；超過或湊不滿要擋下來', () => {
  assert.deepEqual(C.fillCustom(1000, { a: '400' }, ['a', 'b', 'c']), { a: 400, b: 300, c: 300 });
  assert.equal(Object.values(C.fillCustom(100, {}, ['a', 'b', 'c'])).reduce((x, y) => x + y), 100);
  assert.equal(C.fillCustom(100, { a: 120 }, ['a', 'b']), null); assert.equal(C.fillCustom(100, { a: 40, b: 40 }, ['a', 'b']), null);
});
const R = { store_name_zh: '7-11', store_name_ja: 'セブン', date: '2027-02-10', time: '12:38', category: '超市', payment: '現金', tax_included: false, subtotal: 1443, tax: 115, discount: 0, total: 1558,
  items: [{ name_zh: '茶', name_ja: 'お茶', price: 118, quantity: 1 }, { name_zh: '巧克力', name_ja: 'チョコ', price: 278, quantity: 2 }, { name_zh: '便當', name_ja: '弁当', price: 769, quantity: 1 }] };
for (const [name, own] of [['全部自己的', ['a', 'a', 'a']], ['一項幫別人付', ['b', 'a', 'a']], ['別人已給現金', ['b|s', 'a', 'a']], ['大家平分', ['ALL', 'ALL', 'ALL']], ['有不列入的', ['a', 'NONE', 'b']], ['混合', ['ALL', 'b', 'c|s']]])
  test('收據拆帳跟舊版一致：' + name, async () => {
    const r = structuredClone(R); r.items.forEach((it, i) => { const [o, s] = own[i].split('|'); it.owner_id = o; it.settled = !!s; });
    const old = await oldReceipt(r, mem, 'a'), T = C.build(bundle());
    const mine = C.receiptExps(r, { me: 'a', members: T.members, rate: .2, cur: 'JPY', nowMin: 700, id: () => 'x' });
    const pick = e => [e.amount, e.payer_id, e.notes, e.date, e.cat, e.pay, e.store, e.name, e.time_min, e.sort_order];
    const got = mine.map(e => C.expRow(e)); assert.deepEqual(got.map(pick), old.map(pick));
    const amt = rows => oldNets(mem, rows, .2), x = amt(old), y = amt(got); for (const k in x) assert.ok(Math.abs(x[k] - y[k]) < 1e-6);
  });
test('全部品項都不列入時不產生帳', () => { const r = structuredClone(R); r.items.forEach(i => i.owner_id = 'NONE'); assert.deepEqual(C.receiptExps(r, { me: 'a', members: [], rate: .2, cur: 'JPY', nowMin: 0, id: () => 'x' }), []); });
test('把「行小計」誤認成單價時自動校正；離譜的日期改成今天', () => {
  const r = C.fixReceipt({ ...structuredClone(R), date: '2014-08-18', items: [R.items[0], { ...R.items[1], price: 556 }, R.items[2]] }, '2027-02-10');
  assert.equal(r.items[1].price, 278); assert.equal(r.priceFixed, true); assert.equal(r.date, '2027-02-10'); assert.equal(r.dateFixed, '2014-08-18');
  assert.equal(C.fixReceipt(structuredClone(R), '2027-02-10').dateFixed, undefined);
  const bad = C.fixReceipt({ ...structuredClone(R), items: [{ ...R.items[0], price: 9000 }] }, '2027-02-10'); assert.equal(bad.mismatch, true);
});

test('拖曳排序：只改被拖的那筆，其他人的位置不動', () => {
  const l = [{ id: 'x', o: 600 }, { id: 'z', o: 900 }, { id: 'y', o: 700 }];
  C.reorder(l, 'z'); assert.deepEqual(l.map(i => i.o), [600, 650, 700]);
});
test('拖曳排序：整天都沒有排序值也能排，結果遞增', () => {
  const l = [{ id: 'x' }, { id: 'y' }, { id: 'z', o: 5 }]; C.reorder(l, 'x'); assert.ok(l[0].o < l[1].o && l[1].o < l[2].o);
});

test('舊版牌局完整轉入：場次、玩家、每局分數；重複轉入不會變兩份', () => {
  const gd = { sessions: [{ id: 's1', name: '第一晚', date: '2027-02-10', players: [{ id: 'gp1', ref_id: 'a', name: '甲', avatar_url: null, emoji: '😊' }, { id: 'gp2', name: '路人' }], rounds: [{ id: 'r1', date: '2027-02-10', scores: { gp1: 5, gp2: -5 } }, { id: 'r2', date: '2027-02-10', scores: { gp1: -3, gp2: 3 } }] }], activeSessionId: 's1' };
  const T = C.build(bundle()); T.games = C.importGames(gd);
  const ops = C.diff(C.build(bundle()), T); assert.equal(ops.length, 3);
  const back = C.build(bundle([], ops.map(o => ({ ...o.row, id: o.id }))));
  assert.equal(back.games[0].name, '第一晚'); assert.equal(back.games[0].players[0].ref, 'a'); assert.deepEqual(back.games[0].rounds.map(r => r.s), [{ gp1: 5, gp2: -5 }, { gp1: -3, gp2: 3 }]);
  assert.deepEqual(C.diff(back, { ...back, games: C.importGames(gd) }), []);
  assert.equal(C.importGames({ players: gd.sessions[0].players, rounds: gd.sessions[0].rounds })[0].rounds.length, 2);
  assert.deepEqual(C.importGames({}), []); assert.deepEqual(C.importGames(null), []);
});
test('牌局：沒上場的人不拉低平均，連勝中斷', () => {
  const p = [{ id: 'x' }, { id: 'y' }], s = C.gstat(p, [{ s: { x: 3, y: -3 } }, { s: { y: 0 } }, { s: { x: 5, y: -5 } }]).find(o => o.p.id === 'x');
  assert.equal(s.n, 2); assert.equal(s.tot, 8); assert.equal(s.streak, 1);
});

test('兩個人同時各記一局、各改不同行程，互不覆蓋', () => {
  const g = { id: 'g1', kind: 'game', data: { o: 1, name: '場', date: '2027-02-10', players: [{ id: 'x', n: '甲' }, { id: 'y', n: '乙' }] } }, b0 = bundle([], [g]);
  const A = C.build(b0), B = C.build(b0);
  A.games[0].rounds.push({ id: 'ra', date: '2027-02-10', s: { x: 1, y: -1 } }); B.games[0].rounds.push({ id: 'rb', date: '2027-02-10', s: { x: 2, y: -2 } });
  A.days[0].items.push({ id: 'i1', t: '09:00', txt: 'A 加的' }); B.days[1].items.push({ id: 'i2', t: '10:00', txt: 'B 加的' });
  const b = [...C.diff(C.build(b0), A), ...C.diff(C.build(b0), B)].reduce(C.applyOp, structuredClone(b0)), T = C.build(b);
  assert.equal(T.games[0].rounds.length, 2); assert.equal(T.days[0].items[0].txt, 'A 加的'); assert.equal(T.days[1].items[0].txt, 'B 加的');
});
// 兩支手機都從 b0 開始各改各的，再依序送到資料庫
const item = (d = {}) => ({ id: 'i1', kind: 'item', data: { d: '2027-02-10', o: 1, t: '16:30', txt: '看夕陽', sub: '帶外套', ...d } });
const edit = (b0, f) => { const T = C.build(b0); f(T); return C.diff(C.build(b0), T); }, send = (b0, ...ops) => ops.flat().reduce(C.applyOp, structuredClone(b0));
test('兩個人同時改同一個行程的不同欄位：不管誰先存，兩邊都留下', () => {
  const b0 = bundle([], [item()]), a = edit(b0, T => { T.days[0].items[0].t = '15:50'; }), b = edit(b0, T => { T.days[0].items[0].sub = ''; T.days[0].items[0].must = true; });
  for (const r of [send(b0, a, b), send(b0, b, a)]) assert.deepEqual(r.doc.i1.data, { d: '2027-02-10', o: 1, t: '15:50', txt: '看夕陽', must: true }, '時間、必去要在，清掉的備註不能跑回來');
});
test('兩個人改同一格：以後存的為準', () => { const b0 = bundle([], [item()]), f = t => edit(b0, T => { T.days[0].items[0].t = t; }); assert.equal(send(b0, f('10:00'), f('11:00')).doc.i1.data.t, '11:00'); });
test('復原行程：只還原自己改的欄位，旅伴後來改的要留著', () => {
  const b0 = bundle([], [item()]), a = edit(b0, T => { T.days[0].items[0].t = '15:50'; }), undo = C.invert(b0, a), r = send(b0, a, edit(b0, T => { T.days[0].items[0].sub = '旅伴寫的'; }), undo); assert.equal(r.doc.i1.data.t, '16:30'); assert.equal(r.doc.i1.data.sub, '旅伴寫的');
});
test('改了一個旅伴剛刪掉的行程：內容完整回來，不會只剩改過的那一格', () => { const b0 = bundle([], [item()]), r = send(b0, edit(b0, T => { T.days[0].items = []; }), edit(b0, T => { T.days[0].items[0].t = '15:50'; })); assert.equal(r.doc.i1.deleted, false); assert.equal(r.doc.i1.data.txt, '看夕陽'); assert.equal(r.doc.i1.data.t, '15:50'); });
test('更新前就排隊等上傳的修改（沒有記錄改之前的內容）照樣存得進去', () => { const b0 = bundle([], [item()]); assert.equal(send(b0, [{ t: 'doc', a: 'up', id: 'i1', row: { kind: 'item', data: { d: '2027-02-10', txt: '舊格式' } } }]).doc.i1.data.txt, '舊格式'); });
test('牌局：兩個人同時各加一位玩家，兩位都在；同時改同一局的分數，以整局為準，總和仍是 0', () => {
  const b0 = bundle([], [{ id: 'g1', kind: 'game', data: { o: 1, name: '場' } }, { id: 'r1', kind: 'round', data: { o: 1, g: 'g1', s: { x: 10, y: -10, z: 0 } } }]), add = id => edit(b0, T => { T.games[0].players.push({ id, n: id }); });
  const r = send(b0, add('甲'), add('乙')); assert.deepEqual(r.doc.g1.data.players.map(p => p.id), ['甲', '乙']);
  const gone = edit(r, T => { T.games[0].players.shift(); }), more = edit(r, T => { T.games[0].players.push({ id: '丙', n: '丙' }); }); assert.deepEqual(send(r, gone, more).doc.g1.data.players.map(p => p.id), ['乙', '丙'], '移除的不能跑回來');
  const s = v => edit(b0, T => { T.games[0].rounds[0].s = v; }); assert.equal(Object.values(send(b0, s({ x: 20, y: -20, z: 0 }), s({ x: 10, y: 5, z: -15 })).doc.r1.data.s).reduce((a, b) => a + b), 0);
});
test('行李：同一個人兩支手機各勾一項，兩項都在', () => { const b0 = bundle([], [{ id: 'pack:u', kind: 'pack', owner: 'u', data: { st: { 護照: 'ok' } } }]), f = k => edit(b0, T => { T.pack.st = { ...T.pack.st, [k]: 'ok' }; }); assert.deepEqual(send(b0, f('錢包'), f('充電器')).doc['pack:u'].data.st, { 護照: 'ok', 錢包: 'ok', 充電器: 'ok' }); });
test('帳目：金額和分攤一定一起送，不會一邊的金額配到另一邊的分攤', () => {
  const b0 = bundle([row('e1', 1000)]), amt = edit(b0, T => { T.exps[0] = C.priced({ ...T.exps[0], amt: 2000 }); }), split = edit(b0, T => { T.exps[0] = C.priced({ ...T.exps[0], mode: 'custom', custom: { a: 400, b: 600 } }); });
  for (const r of [send(b0, amt, split), send(b0, split, amt)]) { const e = r.exp.e1; if (e.split_mode === 'custom') assert.equal(Object.values(e.participants).reduce((a, b) => a + b), +e.amount); assert.equal(e.amount_twd, e.amount * .2); }
});
test('復原：只還原自己那一步，別人中間新增的帳要留著', () => {
  const b0 = bundle([row('e1', 100), row('e2', 200)]), T = C.build(b0); T.exps = T.exps.filter(e => e.id !== 'e1');
  const ops = C.diff(C.build(b0), T), inv = C.invert(b0, ops);
  let b = ops.reduce(C.applyOp, structuredClone(b0)); assert.deepEqual(Object.keys(b.exp), ['e2']);
  b.exp.e3 = row('e3', 300); b = inv.reduce(C.applyOp, b);
  assert.deepEqual(Object.keys(b.exp).sort(), ['e1', 'e2', 'e3']); assert.equal(b.exp.e1.amount, 100);
});
test('住宿涵蓋的每一晚都會顯示，退房那天不顯示', () => {
  const T = C.build(bundle([], [{ id: 'h', kind: 'hotel', data: { from: '2027-02-10', n: 2, spot: 'k' } }]));
  assert.deepEqual(T.days.map(d => C.stayOf(T, d.date)?.id), ['h', 'h', undefined]);
});
test('複製旅程：行程往後推、訂位與帳目不帶、不會跟原旅程共用資料', () => {
  const src = C.build(bundle([row('e1', 100)], [{ id: 'i1', kind: 'item', data: { d: '2027-02-11', o: 1, t: '09:00', txt: '看流冰' } }, { id: 'td', kind: 'todo', data: { g: 'g', o: 1, t: '訂房', done: true } }, { id: 'g', kind: 'todog', data: { o: 1, title: '訂位' } }]));
  const docs = C.copyDocs(src, '2028-01-01', '2028-01-02'), T = C.build({ ...bundle([], docs), trip: { ...trip, start_date: '2028-01-01', end_date: '2028-01-02' } });
  assert.equal(T.days[1].items[0].txt, '看流冰'); assert.notEqual(T.days[1].items[0].id, 'i1'); assert.equal(T.todo[0].items[0].done, false); assert.equal(T.exps.length, 0);
});

test('複製旅程只帶「計畫」，上一趟發生過的事一樣都不帶：運勢、當天天氣、投票結果、日記、章、照片都不能出現在新旅程', () => {
  const one = C.LISTS.map(l => ({ flights: 'flight', hotels: 'hotel' }[l] || l)), src = C.build(bundle([], one.map(k => ({ id: k + ':1', kind: k, data: { d: '2027-02-10', t: k } }))));
  const kinds = keep => C.copyDocs(src, '2028-01-01', '2028-01-02', keep).map(d => d.kind).sort(), plan = ['cam', 'hotel', 'jp', 'local', 'packx', 'sos', 'wish', 'wx'];
  assert.deepEqual(kinds(false), plan, '新增資料種類時，要決定它是計畫還是紀錄'); assert.deepEqual(kinds(true), [...plan, 'flight'].sort(), '匯出行程檔時多帶航班');
});

/* ── 實測情境抓到的問題 ── */
const itemsDoc = a => a.map(([t, txt, d = '2027-02-10'], i) => ({ id: 'i' + i + d, kind: 'item', data: { d, o: i, t, txt } }));
test('跨夜的行程：晚上十點排在凌晨四點前面時，凌晨那項算隔天，白天不能顯示成已經過了', () => {
  const T = C.build(bundle([], itemsDoc([['22:00', '專車出發'], ['04:20', '機場報到'], ['07:00', '落地', '2027-02-11']])));
  assert.deepEqual(C.clock(T.days[0].items), [1320, 1700]);
  assert.equal(C.nextUp(T, '2027-02-10', 600).item.txt, '專車出發');
  assert.equal(C.nextUp(T, '2027-02-10', 1350).item.txt, '機場報到');
  assert.equal(C.nextUp(T, '2027-02-11', 30).item.txt, '機場報到', '過了午夜，昨天清單裡的凌晨行程還沒到');
  assert.equal(C.nextUp(T, '2027-02-11', 300).item.txt, '落地');
});
test('今天的行程都結束後，下一站是明天第一項；最後一天結束後沒有下一站', () => {
  const T = C.build(bundle([], itemsDoc([['09:00', '早餐'], ['', '沒定時間'], ['08:00', '看流冰', '2027-02-11']])));
  const n = C.nextUp(T, '2027-02-10', 1000); assert.equal(n.item.txt, '看流冰'); assert.equal(n.date, '2027-02-11');
  assert.equal(C.nextUp(T, '2027-02-11', 1000), null);
});
test('手動把早的行程排到後面（不是跨夜）時，時間照原本的算', () => {
  const T = C.build(bundle([], itemsDoc([['14:00', '乙'], ['10:00', '甲']]))); assert.deepEqual(C.clock(T.days[0].items), [840, 600]);
});
test('退款可以記成負數，平分與自訂都會退回給當初分攤的人', () => {
  const T = C.build(bundle([row('退稅', -900), row('退貨', -100, { amount_twd: -20, split_mode: 'custom', participants: { b: 100 } })])), n = C.nets(T);
  assert.ok(Math.abs(n.b - 80) < 1e-6 && Math.abs(n.c - 60) < 1e-6 && Math.abs(n.a + 140) < 1e-6, JSON.stringify(n)); const o = oldNets(mem, [row('退稅', -900)], .2); assert.ok(Math.abs(o.b - 60) < 1e-6);
});
test('旅程沒有日期（很舊的資料）也打得開，而且不會自己改動資料', () => {
  const b = bundle([row('e', 100)]); b.trip = { ...trip, start_date: null, end_date: null }; const T = C.build(b); assert.equal(T.days.length, 1); assert.match(T.start, /^\d{4}-/); assert.deepEqual(C.diff(T, structuredClone(T)), []);
});
test('回憶錄文字存在舊版同一個欄位', () => {
  const b = bundle(); b.trip = { ...trip, memoir_text: '舊版寫的' }; const A = C.build(b), B = structuredClone(A); assert.equal(A.memoir, '舊版寫的'); B.memoir = '新的'; assert.deepEqual(C.diff(A, B), [{ t: 'trip', a: 'upd', id: 't', row: { memoir_text: '新的' } }]);
});
