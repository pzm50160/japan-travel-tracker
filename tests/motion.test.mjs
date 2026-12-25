// 換頁方向、左右滑、金額跳動的判斷
import { test } from 'node:test'; import assert from 'node:assert/strict'; import * as X from '../v2/tools.js';
test('換頁方向跟著下面的選單走：往右邊的頁面從右邊進來，往回就從左邊；細項頁算在「更多」裡面', () => {
  const m = (a, b) => X.motion(a && { v: a }, { v: b }); assert.equal(m('today', 'plan'), 'fwd'); assert.equal(m('money', 'today'), 'back'); assert.equal(m('more', 'todo'), 'fwd'); assert.equal(m('todo', 'more'), 'back'); assert.equal(m('today', 'map'), 'fwd'); assert.equal(m('map', 'today'), 'back'); assert.equal(m(null, 'today'), '', '剛打開不用動');
});
test('同一頁：換天只動那天的內容，換分頁淡入，其他重畫都不動（不然每次同步畫面都會晃）', () => {
  const p = (day, seg = 'days') => ({ v: 'plan', day, seg }); assert.equal(X.motion(p('2027-02-11'), p('2027-02-12')), 'dfwd'); assert.equal(X.motion(p('2027-02-12'), p('2027-02-11')), 'dback'); assert.equal(X.motion(p('2027-02-11'), p('2027-02-11')), ''); assert.equal(X.motion(p('2027-02-11'), p('2027-02-11', 'book')), 'fade');
  assert.equal(X.motion({ v: 'today', day: '2027-02-11' }, { v: 'today', day: '2027-02-12' }), '', '不是行程頁，換天不用動');
});
test('左右滑：夠遠或夠快、而且是橫的才算；上下捲動和手抖不會換天', () => {
  assert.equal(X.swipe(-90, 10, 300), 1); assert.equal(X.swipe(90, 10, 300), -1); assert.equal(X.swipe(-40, 5, 120), 1, '短但很快的一撥'); assert.equal(X.swipe(-40, 5, 600), 0); assert.equal(X.swipe(-90, 80, 300), 0, '斜著捲'); assert.equal(X.swipe(-15, 0, 30), 0); assert.equal(X.swipe(5, 300, 300), 0);
});
test('金額跳動：中途維持同樣的格式，最後一定是正確的數字', () => {
  assert.equal(X.tween('NT$1,000', 'NT$2,000', .5), 'NT$1,500'); assert.equal(X.tween('NT$1,000', 'NT$2,345', 1), 'NT$2,345'); assert.equal(X.tween('NT$900', 'NT$0', .5), 'NT$450'); assert.equal(X.tween('US$1.50', 'US$2.50', .5), 'US$2.00');
});
test('幣別換了、不是金額、正負號變了：直接顯示結果，不亂跳', () => { assert.equal(X.tween('NT$100', '¥500', .5), '¥500'); assert.equal(X.tween('還沒設定', 'NT$500', .5), 'NT$500'); assert.equal(X.tween('NT$500', '還沒設定', .5), '還沒設定'); assert.equal(X.tween('−NT$100', 'NT$300', .5), 'NT$300'); assert.equal(X.tween(undefined, 'NT$3', .5), 'NT$3'); });
