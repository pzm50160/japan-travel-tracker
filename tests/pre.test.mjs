// 行前：出發日前三天內的安排（例如前一晚的機場接送）照樣顯示，但不算在天數裡
import { test } from 'node:test'; import assert from 'node:assert/strict';
import * as C from '../v2/core.js'; import * as X from '../v2/tools.js'; import * as F from '../v2/film.js';
const item = (id, d, txt, spot) => ['i:' + id, { kind: 'item', data: { d, o: 1, t: '22:00', txt, ...(spot ? { spot } : {}) } }];
const make = (start, end, docs) => C.build({ me: 'm1', trip: { id: 't', name: '北國', start_date: start, end_date: end, rate: .2, currency: 'JPY' }, mem: { m1: { id: 'm1', name: '阿明' } }, exp: {}, doc: Object.fromEntries(docs) });
const base = () => make('2027-02-11', '2027-02-24', [item('a', '2027-02-10', '專車到機場', 's1'), item('b', '2027-02-11', '搭飛機', 's2'), ['day:2027-02-10', { kind: 'day', data: { title: '夜間出發' } }], ['spot:s1', { kind: 'spot', data: { name: '機場', ll: '25.07,121.23' } }], ['spot:s2', { kind: 'spot', data: { name: '網走', ll: '44.01,144.27' } }]]);
test('前一天的接送看得到，但旅程還是 14 天，出發日是第 1 天', () => {
  const T = base(); assert.equal(T.days[0].date, '2027-02-10'); assert.equal(T.days[0].title, '夜間出發'); assert.equal(T.days[0].items[0].txt, '專車到機場');
  assert.equal(C.nDays(T), 14); assert.equal(C.dayNo(T, T.days[0]), '行前'); assert.equal(C.dayNo(T, T.days[1]), '第 1 天'); assert.equal(C.dayNo(T, T.days.at(-1)), '第 14 天'); assert.equal(X.recap(T).days, 14);
});
test('存檔時不會把「行前」寫進資料，內容也不會不見', () => {
  const a = base(), b = base(); assert.deepEqual(C.diff(a, b), []); b.days[0].title = '晚上出發'; const [op] = C.diff(a, b); assert.equal(op.id, 'day:2027-02-10'); assert.ok(!JSON.stringify(C.diff(a, b)).includes('"pre"'));
});
test('沒安排就不會多出行前；超過三天以前的不顯示，但資料留著', () => {
  assert.equal(make('2027-02-11', '2027-02-12', []).days.length, 2); const T = make('2027-02-11', '2027-02-12', [item('x', '2027-02-07', '太早'), item('y', '2027-02-08', '剛好三天前')]); assert.deepEqual(T.days.map(d => d.date), ['2027-02-08', '2027-02-11', '2027-02-12']); assert.equal(T.lost.length, 1);
});
test('元旦出發，行前在前一年', () => { const T = make('2027-01-01', '2027-01-03', [item('a', '2026-12-31', '接送')]); assert.equal(T.days[0].date, '2026-12-31'); assert.equal(C.nDays(T), 3); });
test('新增到出發前一天會自動有行前那一天；太早或回程之後不行', () => {
  const T = make('2027-02-11', '2027-02-12', []); assert.equal(C.dayAt(T, '2027-02-10').date, '2027-02-10'); assert.equal(T.days[0].date, '2027-02-10'); assert.equal(C.dayAt(T, '2027-02-09').date, '2027-02-09'); assert.deepEqual(T.days.map(d => d.date), ['2027-02-09', '2027-02-10', '2027-02-11', '2027-02-12']); assert.equal(C.dayAt(T, '2027-02-01'), undefined); assert.equal(C.dayAt(T, '2027-02-13'), undefined); assert.equal(C.dayAt(T, ''), undefined);
});
test('改期、複製旅程時，行前跟著移', () => {
  const T = base(); X.shift(T, 7); assert.equal(T.days[0].date, '2027-02-17'); assert.equal(T.start, '2027-02-18'); assert.ok(C.copyDocs(base(), '2027-03-01', '2027-03-14').some(d => d.kind === 'item' && d.data.d === '2027-02-28'));
});
test('影片：天數是 14 天，行前那張不寫第幾天，出發日從第 1 天開始', () => {
  const past = F.script(base(), { kind: 'past', today: '2027-03-01', pics: [] }); assert.equal(past.find(s => s.type === 'nums').list[0].v, 14); const d = past.filter(s => s.type === 'day'); assert.deepEqual(d.map(x => x.no), ['行前', '第 1 天']); assert.deepEqual(past.find(s => s.type === 'route').road.map(r => r.no), ['行前', '第 1 天']);
});
