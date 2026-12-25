// 日落倒數、明天預告
import { test } from 'node:test'; import assert from 'node:assert/strict'; import * as X from '../v2/tools.js'; import * as S from '../v2/scene.js'; import * as C from '../v2/core.js';
const jst = d => new Date(+d + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' '), mins = s => +s.slice(11, 13) * 60 + +s.slice(14), near = (a, b, d) => assert.ok(a.slice(0, 10) === b.slice(0, 10) && Math.abs(mins(a) - mins(b)) <= d, `${a} 應該接近 ${b}`);
test('日出日落：東京元旦 6:51 日出、16:38 日落（曆書上的時間）；網走二月不到五點就天黑', () => {
  const t = S.sunTimes('2027-01-01', 35.68, 139.76); near(jst(t.rise), '2027-01-01 06:51', 2); near(jst(t.set), '2027-01-01 16:38', 2); near(jst(S.sunTimes('2027-02-11', 44.02, 144.27).set), '2027-02-11 16:46', 2);
});
test('日期跟著當地走：西半球也是當天的日落；永晝、永夜沒有日落就不給', () => {
  const ny = S.sunTimes('2027-06-21', 40.71, -74.01); assert.equal(new Date(+ny.set - 4 * 3600e3).toISOString().slice(0, 13), '2027-06-21T20'); assert.equal(S.sunTimes('2027-06-21', 78.2, 15.6), null); assert.equal(S.sunTimes('2027-12-21', 78.2, 15.6), null); assert.equal(S.sunTimes('2027-06-21', undefined, undefined), null);
});
test('還有多久：用小時和分鐘講，整點不寫 0 分', () => { assert.equal(X.span(80), '1 小時 20 分'); assert.equal(X.span(45), '45 分'); assert.equal(X.span(120), '2 小時'); assert.equal(X.span(.4), '1 分'); });

const day = (date, o = {}) => ({ date, title: '', area: '', move: '', tips: [], risks: [], items: [], ...o }), it = (t, txt, tr = []) => ({ id: txt, t, txt, tr });
const T = { start: '2027-02-11', end: '2027-02-17', hotels: [{ id: 'h1', spot: 'a', from: '2027-02-13', n: 3 }, { id: 'h2', spot: 'b', from: '2027-02-16', n: 1 }], days: [
  day('2027-02-14', { items: [it('10:00', '上午'), it('15:00', '下午')] }), day('2027-02-15', { items: [it('09:00', '雪鞋', ['步行'])], move: '短程' }),
  day('2027-02-16', { move: '自駕 約 90 km', fuel: { sum: '約 90 km・純開車約 1 小時 8 分' }, risks: [{}, {}], items: [it('早上', '鑽石塵'), it('09:30', '退房出發', ['自駕']), it('11:45', '午餐')] }), day('2027-02-17')] };
const eve = (d, m) => X.eve(T, d, m, C.nextUp(T, d, m));
test('明天預告：晚上六點後出現；白天只要今天的行程都結束了也出現；最後一天沒有', () => {
  assert.equal(eve('2027-02-14', 900 - 1), null, '下午還有行程'); assert.equal(eve('2027-02-14', 960).day.date, '2027-02-15', '今天的都結束了'); assert.equal(eve('2027-02-15', 1079).day.date, '2027-02-16'); assert.equal(eve('2027-02-16', 700), null); assert.equal(eve('2027-02-16', 1080).day.date, '2027-02-17'); assert.equal(eve('2027-02-17', 1200), null);
  assert.equal(X.eve(T, '2027-02-13', 1200, null).day.date, '2027-02-14', '出發前一晚也看得到第一天');
});
test('換飯店的前一晚提醒退房，並寫出明晚住哪；連住就不吵', () => { const a = eve('2027-02-14', 1200); assert.equal(a.out, false); assert.equal(a.stay, null); const b = eve('2027-02-15', 1200); assert.equal(b.out, true); assert.equal(b.stay.id, 'h2'); const c = eve('2027-02-16', 1200); assert.equal(c.out, true, '最後一晚住完也要退房'); assert.equal(c.stay, null); });
test('車程：有算好的里程就用它，沒有就用當天的交通；第一站沒寫幾點，就連下一項一起列', () => {
  const b = eve('2027-02-15', 1200); assert.equal(b.way, '約 90 km・純開車約 1 小時 8 分'); assert.equal(b.drive, true); assert.deepEqual(b.first.map(i => i.txt), ['鑽石塵', '退房出發']); const a = eve('2027-02-14', 1200); assert.equal(a.way, '短程'); assert.equal(a.drive, false); assert.deepEqual(eve('2027-02-16', 1200).first, []);
});
test('下大雪又要開車才提醒；去年的資料、不開車、小雪都不提醒', () => { assert.ok(X.snowDrive({ s: 14.7 }, true).includes('15 公分')); for (const [w, d] of [[{ s: 14.7 }, false], [{ s: 4.4 }, true], [{ y: 1, s: undefined }, true], [undefined, true]]) assert.equal(X.snowDrive(w, d), ''); });
