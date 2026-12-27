// 連線打牌：只算從這趟旅程開的桌。排名、成就、每局紀錄、正在等人的桌子，還有回憶錄、頒獎、泡泡、備份
import { test } from 'node:test'; import assert from 'node:assert/strict'; import * as K from '../v2/poker.js'; import * as PL from '../v2/play.js'; import { build, copyDocs } from '../v2/core.js'; import * as BK from '../v2/backup.js';
const H = 36e5, NOW = Date.parse('2027-02-11T21:00:00'), mem = { a: { id: 'a', name: '甲' }, b: { id: 'b', name: '乙' }, c: { id: 'c', name: '丙' } };
// 一局：贏家座位、四個人 [誰, 金幣, 輸贏, 做了什麼]；誰＝a b c 旅伴、?名字 外來朋友、* 電腦
const seat = ([who, c, p = c / 10, x = {}]) => ({ n: who === '*' ? '電腦' : mem[who]?.name || who.slice(1), ...(mem[who] ? { m: who } : {}), ...(who === '*' ? { bot: 1 } : {}), p, c, x });
const rd = (w, l, o = {}) => ({ k: 'big2', rule: 'home', base: 10, w, s: l.map(seat), d: '2027-02-11', t: '20:00', by: 'a', ...o });
const T = (rounds, tables = []) => build({ me: 'a', trip: { id: 't', name: '道東', start_date: '2027-02-11', end_date: '2027-02-13', currency: 'JPY' }, mem, doc: Object.fromEntries([...rounds.map((r, i) => ['poker:' + i, { id: 'poker:' + i, kind: 'poker', data: { at: NOW + i * 6e4, o: i, ...r } }]), ...tables.map(x => ['table:' + x.code, { id: 'table:' + x.code, kind: 'table', data: x }])]) });
const has = (t, m, id) => K.medals(t).find(x => x.id === id).who.includes(m);

test('排名照贏的金幣排；勝率、最長連勝、大老二和接龍分開看都對；電腦和外來朋友不進旅伴排名', () => {
  const t = T([rd(0, [['a', 90], ['b', -30], ['?鄰居', -20], ['*', -40]]), rd(0, [['a', 10], ['b', -10], ['*', 0], ['*', 0]]), rd(1, [['a', -200], ['b', 200], ['*', 0], ['*', 0]], { k: 'sev' })]), l = K.board(t);
  assert.deepEqual(l.map(x => [x.m, x.n, x.w, x.c, x.best, x.rank]), [['b', 3, 1, 160, 1, 1], ['a', 3, 2, -100, 2, 2]], '丙沒打過，不列'); assert.deepEqual(K.board(t, 'big2').map(x => [x.m, x.n, x.c, x.p]), [['a', 2, 100, 10], ['b', 2, -40, -4]]);
  const even = K.board(T([rd(0, [['a', 50], ['b', 50], ['c', -100], ['*', 0]])])); assert.deepEqual(even.map(x => x.rank), [1, 1, 3], '一樣多就並列'); assert.deepEqual(K.board(T([])), []);
});
test('同一支手機不小心送兩次、或資料壞掉，都不會讓整頁壞掉', () => { const t = T([rd(0, [['a', 10], ['b', -10], ['*', 0], ['*', 0]]), { k: 'big2', w: 0 }, { k: '別的', w: 0, s: [] }, rd(9, [['a', 1], ['b', 1], ['*', 0], ['*', 0]])]); assert.equal(K.rounds(t).length, 1); assert.equal(K.board(t).length, 2); });
test('已經移除的旅伴：紀錄裡還看得到名字，但不進排名', () => { const r = rd(0, [['a', 10], ['b', -10], ['*', 0], ['*', 0]]); r.s[1].m = 'gone'; r.s[1].n = '老王'; const t = T([r]); assert.deepEqual(K.board(t).map(x => x.m), ['a']); assert.deepEqual(K.who(t, r.s[1]), { n: '老王' }); assert.equal(K.who(t, r.s[0]).id, 'a'); });

test('成就：第一局、首勝、三連勝（中間輸了要重算）、連輸後翻身', () => {
  const win = rd(0, [['a', 10], ['b', -10], ['*', 0], ['*', 0]]), lose = rd(1, [['a', -10], ['b', 10], ['*', 0], ['*', 0]]);
  let t = T([win, win, lose, win]); assert.ok(has(t, 'a', 'first') && has(t, 'b', 'first') && has(t, 'a', 'win') && !has(t, 'a', 'run3')); assert.ok(!has(t, 'c', 'first')); t = T([win, win, win]); assert.ok(has(t, 'a', 'run3') && !has(t, 'a', 'run5')); assert.ok(!has(t, 'b', 'back')); t = T([win, win, win, lose]); assert.ok(has(t, 'b', 'back'), '連輸三局後贏一局');
});
test('成就：鐵支、同花順、老二收尾、讓人一張都沒出、七脫手、脫手、全蓋、接龍、包賠', () => {
  const t = T([rd(0, [['a', 1, 1, { four: 1, two: 1, shut: 1 }], ['b', -1, -1, { flush: 1, bao: 1 }], ['c', 0, 0, { chain: 2 }], ['*', 0]]), rd(0, [['a', 1, 1, { off: 1 }], ['b', 0], ['c', 0], ['*', 0]], { k: 'sev' }), rd(1, [['a', 0], ['b', 1, 1, { off7: 1 }], ['c', 0, 0, { all: 1 }], ['*', 0]], { k: 'sev' })]);
  for (const [m, id] of [['a', 'four'], ['a', 'two'], ['a', 'shut'], ['b', 'flush'], ['b', 'bao'], ['c', 'twin'], ['a', 'off'], ['b', 'off7'], ['c', 'all']]) assert.ok(has(t, m, id), m + id); assert.ok(has(t, 'a', 'both'), '大老二和接龍都贏過'); assert.ok(!has(t, 'b', 'both')); assert.ok(!has(t, 'c', 'four'));
});
test('成就：四個位子都是真人；進度看得到還差多少，不會超過目標；編號不重複', () => {
  const t = T([rd(0, [['a', 10], ['b', -10], ['c', 0], ['?鄰居', 0]])]); assert.ok(has(t, 'a', 'full')); assert.ok(!has(T([rd(0, [['a', 1], ['b', -1], ['c', 0], ['*', 0]])]), 'a', 'full')); const m = K.medals(t, 'a').find(x => x.id === 'n20'); assert.deepEqual([m.at, m.goal], [1, 20]); const w = K.medals(t, 'a').find(x => x.id === 'win'); assert.equal(w.at, 1);
  const l = K.medals(t); assert.equal(new Set(l.map(x => x.id)).size, l.length); assert.ok(l.every(x => x.n && x.say && x.goal > 0));
});

test('正在等人的桌子：旅伴開的看得到；太久沒動、自己開的、開的人不在旅程了都不列', () => {
  const x = (code, by, ago) => ({ code, by, at: NOW - ago * H }), t = T([], [x('111111', 'b', .5), x('222222', 'c', 5), x('333333', 'a', 0), x('444444', 'gone', 0), x('abc', 'b', 0)]); assert.deepEqual(K.waiting(t, 'a', NOW).map(x => x.code), ['111111']); assert.deepEqual(K.waiting(t, 'b', NOW).map(x => x.code), ['333333']);
});
test('遊戲交過來的成績先檢查再存：格式不對的不收，多的欄位不留，名字太長切掉', () => {
  const good = { ...rd(0, [['a', 10], ['b', -10], ['*', 0], ['*', 0]]), 壞: 1 }, o = K.take('123456-1-1', good, { d: '2027-02-11', t: '20:01', at: 5, by: 'a' }); assert.equal(o.id, 'poker:123456-1-1'); assert.equal(o.壞, undefined); assert.deepEqual([o.k, o.w, o.d, o.t, o.at, o.by, o.s.length], ['big2', 0, '2027-02-11', '20:01', 5, 'a', 4]); assert.equal(o.s[1].m, 'b');
  for (const bad of [null, {}, { ...good, k: 'x' }, { ...good, w: 7 }, { ...good, s: good.s.slice(1) }, { ...good, s: good.s.map(x => ({ ...x, c: 'NaN' })) }]) assert.equal(K.take('1', bad, {}), null); assert.equal(K.take('<b>', good, {}), null); assert.ok([...K.take('1', { ...good, s: good.s.map(x => ({ ...x, n: '長'.repeat(50) })) }, {}).s[0].n].length <= 8);
});
test('回憶錄每天一行、頒獎有牌王、旅伴開桌會冒泡泡、備份帶得走、複製旅程不帶', () => {
  const t = T([rd(0, [['a', 90], ['b', -30], ['c', -20], ['*', -40]]), rd(1, [['a', -10], ['b', 10], ['*', 0], ['*', 0]]), rd(0, [['a', 5], ['b', -5], ['*', 0], ['*', 0]], { d: '2027-02-12' })], [{ code: '111111', by: 'b', at: NOW }]);
  const day = d => PL.daybook(t, 'a', '2027-02-13', 0).find(x => x.d === d).rows.filter(r => r.k === 'poker'); assert.equal(day('2027-02-11').length, 1); assert.match(day('2027-02-11')[0].x, /連線打牌 2 局，甲贏最多/); assert.match(day('2027-02-11')[0].s, /甲 \+80、(丙 −20、乙|乙 −20、丙) −20 金幣/); assert.equal(day('2027-02-12').length, 1);
  assert.deepEqual(PL.awards(t).find(x => x.t === '牌王獎')?.who, ['a']); assert.deepEqual(PL.buzz(t, 'a', { at: { 'table:111111': NOW }, now: NOW + 1e5, today: '2027-02-11' }).map(x => [x.t, x.go]), [['開了一桌牌，等你來', 'poker']]); assert.equal(PL.buzz(t, 'a', { at: { 'table:111111': NOW }, now: NOW + 4 * H, today: '2027-02-11' }).length, 0, '桌子早就散了，不要再叫人');
  const b = BK.open(BK.make(t), { me: 'a', user: 'u', uid: (n => p => p + n++)(1) }).docs.filter(d => d.kind === 'poker'); assert.equal(b.length, 3); assert.ok(b[0].data.s[0].m.startsWith('mb'), '還原後旅伴換了新編號，戰績也要跟著換'); assert.ok(!copyDocs(t, '2028-01-01', '2028-01-03').some(d => ['poker', 'table'].includes(d.kind)));
});
