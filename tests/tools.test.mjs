// 匯出、文字、算式、公費等純計算
import test from 'node:test'; import assert from 'node:assert/strict'; import * as C from '../v2/core.js'; import * as X from '../v2/tools.js';
const mem = Object.fromEntries([['a', '甲'], ['b', '乙'], ['c', '丙']].map(([id, name]) => [id, { id, name, emoji: '😊' }]));
const row = (id, amount, o = {}) => ({ id, name: id, amount, amount_twd: Math.round(amount * .2), currency: 'JPY', date: '2027-02-10', cat: '餐飲', pay: '現金', store: '', notes: null, payer_id: 'a', split_mode: 'equal', participants: { a: true, b: true, c: true }, created_by: 'a', time_min: null, sort_order: 700, ...o });
const doc = (id, kind, data) => ({ id, kind, data });
const make = (exp = [], docs = [], t = {}) => C.build({ trip: { id: 't', name: '旅程', start_date: '2027-02-10', end_date: '2027-02-12', rate: .2, budget: 50000, currency: 'JPY', ...t }, me: 'a', mem, exp: Object.fromEntries(exp.map(e => [e.id, e])), doc: Object.fromEntries(docs.map(d => [d.id, d])) });

test('金額可以直接打算式，先乘除後加減；打錯不能算出奇怪的數字', () => {
  for (const [s, v] of [['1200', 1200], ['1200+350*2', 1900], ['1,200 ＋ 300', 1500], ['(100+50)×3', 450], ['1000÷4', 250], ['-500', -500], ['1980*1.1', 2178], ['.5+.5', 1], ['１２＋３', 15]]) assert.equal(X.calc(s), v, s);
  for (const s of ['', '12+', '1/0', 'abc', '(1+2', '1..2', '2**3', 'alert(1)']) assert.equal(X.calc(s), null, s);
});
test('公費：大家先繳錢，用公費付的帳由分攤的人負擔，剩下的平均退回', () => {
  const T = make([row('晚餐', 15000, { payer_id: X.FUND })], ['a', 'b', 'c'].map((k, i) => doc('s' + i, 'settle', { from: k, to: X.FUND, amt: 2000, date: '2027-02-10' })));
  assert.deepEqual(X.fund(T), { on: true, in: 6000, out: 3000, left: 3000 }); assert.deepEqual(C.plan(C.nets(T)).map(p => [p.from, p.amt]), [[X.FUND, 1000], [X.FUND, 1000], [X.FUND, 1000]]);
  assert.equal(X.fund(make([row('一般', 100)])).on, false); assert.match(X.settleText(T), /公費 → 甲：NT\$1,000/);
});
test('結算文字：列出總花費、每個人該給誰多少，結清時說清楚', () => {
  const s = X.settleText(make([row('晚餐', 3000)])); assert.match(s, /總花費 NT\$600/); assert.match(s, /乙 → 甲：NT\$200/); assert.match(s, /丙 → 甲：NT\$200/); assert.match(X.settleText(make([])), /都結清了/);
});
test('匯出帳目：Excel 打得開中文、逗號與換行不會跑欄、公式開頭的文字不會被執行', () => {
  const s = X.csv(make([row('e', 1000, { name: '=1+1', notes: '茶, "大"\n第二行', store: '全家' })])); assert.equal(s.charCodeAt(0), 0xFEFF); const [h, r] = s.slice(1).split('\r\n');
  assert.match(h, /^日期,時間,項目,分類,金額,幣別,台幣,付款人,付款方式,店家,備註,甲分攤,乙分攤,丙分攤$/); assert.match(r, /'=1\+1/); assert.match(r, /"茶, ""大""\n第二行"/); assert.match(r, /67,67,67$/);
});
test('行事曆檔：跨夜的行程落在隔天、有航班、文字符號有跳脫、每行不超過長度', () => {
  const s = X.ics(make([], [doc('i1', 'item', { d: '2027-02-10', o: 1, t: '22:00', txt: '專車, 出發' }), doc('i2', 'item', { d: '2027-02-10', o: 2, t: '04:20', txt: '報到' }), doc('i3', 'item', { d: '2027-02-12', o: 1, txt: '自由活動'.repeat(20) }), doc('f', 'flight', { no: 'IT234', from: '桃園', to: '新千歲', date: '2027-02-11', ft: '06:20', tt: '11:05' })]));
  assert.match(s, /DTSTART:20270210T220000/); assert.match(s, /DTSTART:20270211T042000/); assert.match(s, /DTSTART;VALUE=DATE:20270212/); assert.match(s, /SUMMARY:專車\\, 出發/); assert.match(s, /DTSTART:20270211T062000\r\nDTEND:20270211T110500/); assert.equal((s.match(/BEGIN:VEVENT/g) || []).length, 4);
  for (const l of s.split('\r\n')) assert.ok(new TextEncoder().encode(l).length <= 75, l);
});
test('當天路線：從昨晚的飯店出發，依序經過各站，回到今晚的飯店；地點不夠就沒有路線', () => {
  const T = make([], [doc('spot:h', 'spot', { name: '飯店甲', addr: '網走市1' }), doc('spot:x', 'spot', { name: '流冰館' }), doc('spot:y', 'spot', { name: '監獄博物館' }), doc('h1', 'hotel', { spot: 'h', from: '2027-02-10', n: 2 }), doc('i1', 'item', { d: '2027-02-11', o: 1, txt: '1', spot: 'x' }), doc('i2', 'item', { d: '2027-02-11', o: 2, txt: '2', spot: 'y' })]);
  const u = new URL(X.route(T, '2027-02-11')).searchParams; assert.equal(u.get('origin'), '網走市1'); assert.equal(u.get('destination'), '網走市1'); assert.equal(u.get('waypoints'), '流冰館|監獄博物館'); assert.equal(X.route(T, '2027-02-12'), '');
});
test('分享當天行程的文字包含時間、項目、必去和住宿', () => {
  const s = X.dayText(make([], [doc('day:2027-02-10', 'day', { title: '看流冰' }), doc('i1', 'item', { d: '2027-02-10', o: 1, t: '09:00', txt: '搭船', must: true }), doc('spot:h', 'spot', { name: '飯店甲' }), doc('h1', 'hotel', { spot: 'h', from: '2027-02-10', n: 1 })]), '2027-02-10'); assert.match(s, /2\/10（三）看流冰/); assert.match(s, /09:00 搭船（必去）/); assert.match(s, /住宿：飯店甲/);
});
test('整趟旅程延後：行程、住宿、航班一起移，帳目日期不動', () => {
  const T = make([row('訂金', 100)], [doc('day:2027-02-10', 'day', { title: '出發' }), doc('i1', 'item', { d: '2027-02-10', o: 1, txt: '集合' }), doc('h1', 'hotel', { spot: 'h', from: '2027-02-10', n: 1 }), doc('f', 'flight', { no: 'A', date: '2027-02-10' })]), B = structuredClone(T); X.shift(B, 3);
  assert.equal(B.start, '2027-02-13'); assert.equal(B.end, '2027-02-15'); const b2 = C.diff(T, B).reduce(C.applyOp, { trip: { id: 't', name: '旅程', start_date: '2027-02-10', end_date: '2027-02-12', rate: .2, budget: 50000, currency: 'JPY' }, mem, exp: {}, doc: Object.fromEntries([doc('day:2027-02-10', 'day', { title: '出發' })].map(d => [d.id, d])) }), N = C.build(b2);
  assert.equal(N.days[0].title, '出發'); assert.equal(N.days[0].date, '2027-02-13'); assert.equal(N.days[0].items[0].txt, '集合'); assert.equal(N.hotels[0].from, '2027-02-13'); assert.equal(N.flights[0].date, '2027-02-13'); assert.equal(B.exps[0].date, '2027-02-10');
});
test('常用項目：從自己記過的帳推薦，同名的會記得上次的分類和付款方式', () => {
  const T = make([row('1', 1, { name: '咖啡', cat: '餐飲', pay: 'Suica' }), row('2', 1, { name: '咖啡', date: '2027-02-11', pay: 'PayPay' }), row('3', 1, { name: '加油', cat: '交通' })]);
  assert.deepEqual(X.often(T.exps, 'a').map(x => x.name), ['咖啡', '加油']); assert.equal(X.often(T.exps, 'a')[0].pay, 'PayPay'); assert.deepEqual(X.often(T.exps, 'b'), []);
});
test('可能重複記帳：同一天同金額同幣別、不同人記的才提醒', () => {
  const T = make([row('晚餐', 1000)]); assert.equal(X.twin(T.exps, { id: 'n', date: '2027-02-10', amt: 1000, cur: 'JPY', created: 'b' })?.name, '晚餐');
  for (const o of [{ date: '2027-02-11' }, { amt: 999 }, { cur: 'TWD' }, { id: '晚餐' }, { created: 'a' }]) assert.equal(X.twin(T.exps, { id: 'n', date: '2027-02-10', amt: 1000, cur: 'JPY', created: 'b', ...o }), undefined);
});
test('每天還能花多少：剩餘預算除以剩餘天數；今天已花的要扣掉；出發前用總天數', () => {
  const T = make([row('昨', 5000), row('今', 3000, { date: '2027-02-11' })]); assert.equal(X.daily(T, '2027-02-11'), (10000 - 1000) / 2 - 600); assert.equal(X.daily(make([]), '2027-01-01'), 10000 / 3); assert.equal(X.daily(make([], [], { budget: 0 }), '2027-02-11'), null); assert.equal(X.daily(make([]), '2027-03-01'), null);
});
test('只看我的花費：用實際分攤的金額，不是我先付的金額', () => { const a = X.mine(make([row('晚餐', 3000), row('幫乙買', 1000, { participants: { b: true } })]).exps, 'a'); assert.equal(a.length, 1); assert.equal(a[0].twd, 200); assert.equal(a[0].amt, 1000); });
test('全旅程搜尋：行程、地點、待辦、帳目都找得到，多個詞都要符合', () => {
  const T = make([row('帝王蟹', 9000, { store: '市場' })], [doc('i1', 'item', { d: '2027-02-11', o: 1, txt: '釧路市場早餐' }), doc('spot:x', 'spot', { name: '和商市場' }), doc('g', 'todog', { title: '訂位' }), doc('t', 'todo', { g: 'g', t: '訂市場巴士' })]);
  assert.deepEqual(X.find(T, '市場').map(x => x.kind).sort(), ['地點', '帳目', '待辦', '行程'].sort()); assert.deepEqual(X.find(T, '市場 早餐').map(x => x.kind), ['行程']); assert.deepEqual(X.find(T, '  '), []);
});
test('回憶錄：天數、最大分類、最常去的店；文字素材有每天的帳與牌局名次；網頁裡的文字不會變成程式', () => {
  const T = make([row('<img src=x onerror=1>', 1000, { store: '全家', notes: '很好吃' }), row('門票', 5000, { cat: '門票' })], [doc('g', 'game', { name: '第一晚', players: [{ id: 'p', n: '甲' }, { id: 'q', n: '乙' }] }), doc('r', 'round', { g: 'g', s: { p: -5, q: 5 } })], { memoir_text: '## 序章\n**開心**的<b>旅行' });
  const s = X.recap(T); assert.equal(s.days, 3); assert.equal(s.n, 2); assert.equal(s.twd, 1200); assert.equal(s.cats[0][0], '門票'); assert.equal(s.store, '全家');
  const bk = [{ k: '2027-02-10', no: '第 1 天', d: '2027-02-10', title: '<b>看冰', area: '', plan: ['09:00 搭船'], rows: [{ k: 'quest', ic: '🕵️', t: '15:00', x: '乙的祕密任務：拍狐狸', s: '完成了', ph: ['https://x.test/q.jpg'] }, { k: 'exp', ic: '💰', t: '', x: '甲付了拉麵', s: '', ph: [] }] }], bh = X.memoirHtml(T, u => u, bk), ba = X.aiText(T, bk); assert.match(bh, /第 1 天[^]*&lt;b&gt;看冰[^]*拍狐狸[^]*x\.test\/q\.jpg/); assert.match(ba, /拍狐狸/); assert.doesNotMatch(ba, /甲付了拉麵/, '消費已經另外列了，不重複');
  const ai = X.aiText(T); assert.match(ai, /第 1 名 乙（\+5 分）/); assert.match(ai, /很好吃/); assert.match(ai, /2027-02-10（當日共 NT\$1,200）/); const h = X.memoirHtml(T); assert.doesNotMatch(h, /<img src=x/); assert.match(h, /<h2>序章<\/h2>/); assert.match(h, /<strong>開心<\/strong>的&lt;b&gt;旅行/);
  assert.match(X.mailText(T, '甲'), /總花費：NT\$1,200/);
});
test('天氣代碼換成看得懂的文字', () => { assert.equal(X.sky(75)[1], '大雪'); assert.equal(X.sky(0)[1], '晴'); assert.equal(X.sky(null)[1], ''); });
test('天氣要查哪幾天：十六天內查預報，更遠的查去年同一天，過去的不查，閏日不會出錯', () => {
  assert.deepEqual(X.wxPlan(['2027-02-10', '2027-02-11', '2027-02-20'], '2027-02-11'), { now: ['2027-02-11', '2027-02-20'], past: null, years: 0 });
  assert.deepEqual(X.wxPlan(['2027-02-10', '2027-02-12'], '2026-12-24'), { now: null, past: ['2026-02-10', '2026-02-12'], years: 1 });
  assert.deepEqual(X.wxPlan(['2028-02-28', '2028-02-29'], '2027-12-01').past, ['2027-02-28', '2027-02-28']); assert.deepEqual(X.wxPlan(['2028-02-10'], '2026-12-24').past, ['2026-02-10', '2026-02-10']); assert.deepEqual(X.wxPlan(['2026-01-01'], '2026-12-24'), { now: null, past: null, years: 0 });
});
test('導航連結：直接開始帶路；先用指定的搜尋字和地址，都沒有就用標好的位置，不拿自己取的名字去猜', () => {
  const g = (s, r) => new URL(X.goUrl(s, r)).searchParams; assert.equal(g({ name: '監獄', q: '博物館網走監獄', addr: '網走市' }, 'car').get('destination'), '博物館網走監獄'); assert.equal(g({ name: '集合點', ll: '43.99,144.23' }, 'car').get('destination'), '43.99,144.23'); assert.equal(g({ name: '網走站' }, 'car').get('destination'), '網走站');
  assert.equal(g({ name: 'x' }, 'car').get('dir_action'), 'navigate'); assert.equal(g({ name: 'x' }, 'car').get('travelmode'), 'driving'); assert.equal(g({ name: 'x' }, 'walk').get('travelmode'), 'walking'); assert.equal(g({ name: 'x' }, 'plane').get('travelmode'), null);
});
