// 地圖用的計算：座標、找地點時要用哪些字、選哪個結果、路線順序
import { test } from 'node:test'; import assert from 'node:assert/strict'; import * as G from '../v2/geo.js'; import { build } from '../v2/core.js';
const T = (docs, start = '2027-02-11', end = '2027-02-13') => build({ trip: { id: 't', start_date: start, end_date: end, currency: 'JPY' }, doc: Object.fromEntries(docs.map(([id, kind, data]) => [id, { id, kind, data }])) });
test('座標文字轉數字：格式不對、超出範圍都當成沒有位置', () => { assert.deepEqual(G.ll({ ll: '44.0206,144.2733' }), [44.0206, 144.2733]); assert.deepEqual(G.ll({ ll: '-33.8, 151.2' }), [-33.8, 151.2]); for (const v of [undefined, '', 'abc', '91,10', '10,181', '44.02', '1,2,3']) assert.equal(G.ll({ ll: v }), null, String(v)); assert.equal(G.ll(undefined), null); });
test('兩點距離：網走到釧路大約 120 公里', () => { const d = G.dist([44.0206, 144.2733], [42.9849, 144.3817]); assert.ok(d > 113 && d < 118, d); assert.equal(G.dist([1, 1], [1, 1]), 0); });
test('找地點用的字：先用指定的搜尋字，再用名稱、括號裡外、地址；去掉門牌再試一次；不重複', () => {
  assert.deepEqual(G.queries({ name: '雙美瀑布（オシンコシンの滝）' }), ['雙美瀑布（オシンコシンの滝）', '雙美瀑布', 'オシンコシンの滝']);
  assert.deepEqual(G.queries({ name: '硫黄山', q: 'アトサヌプリ', addr: '北海道網走市新町1-3-3' }), ['アトサヌプリ', '硫黄山', '北海道網走市新町1-3-3', '北海道網走市新町']);
  assert.deepEqual(G.queries({ name: '川湯観光ホテル', addr: '北海道川上郡弟子屈町川湯温泉1丁目2番30号' }).at(-1), '北海道川上郡弟子屈町川湯温泉'); assert.deepEqual(G.queries({ name: '網走ハイヤー（計程車）' }), ['網走ハイヤー（計程車）', '網走ハイヤー'], '括號裡只是說明，拿去找會找到別的東西'); assert.deepEqual(G.queries({ name: 'JR 北濱站' }), ['JR 北濱站']);
});
test('同名的地方很多時，選離當天其他行程最近的；太遠的寧可不要', () => {
  const r = [{ lat: '35.68', lon: '139.76', display_name: '東京店' }, { lat: '43.05', lon: '141.35', display_name: '札幌店' }], sapporo = [43.06, 141.35];
  assert.deepEqual(G.choose(r, sapporo), [43.05, 141.35]); assert.equal(G.choose(r, [26.2, 127.7]), null, '沖繩附近沒有這家店，不能標到東京去'); assert.deepEqual(G.choose(r, null), [35.68, 139.76], '沒有參考點就用第一個'); assert.equal(G.choose([], sapporo), null); assert.equal(G.choose([{ lat: 'x', lon: '1' }], null), null);
});
const docs = [['spot:a', 'spot', { name: '監獄', ll: '43.99,144.23' }], ['spot:b', 'spot', { name: '流冰館', ll: '43.98,144.24' }], ['spot:h', 'spot', { name: '飯店', ll: '44.01,144.26' }], ['spot:x', 'spot', { name: '還沒有位置' }],
  ['i:1', 'item', { d: '2027-02-11', o: 1, t: '09:00', txt: '看監獄', spot: 'a', tr: ['巴士'] }], ['i:2', 'item', { d: '2027-02-11', o: 2, txt: '買點心' }], ['i:3', 'item', { d: '2027-02-11', o: 3, txt: '看監獄商店', spot: 'a' }], ['i:4', 'item', { d: '2027-02-12', o: 1, t: '10:00', txt: '流冰', spot: 'b' }], ['i:5', 'item', { d: '2027-02-12', o: 2, txt: '神秘', spot: 'x' }], ['hotel:1', 'hotel', { from: '2027-02-11', n: 2, spot: 'h' }]];
test('路線順序：依日期和順序，沒有位置的跳過，連續同一個地方只算一站，晚上回到住宿', () => {
  const s = G.stops(T(docs)); assert.deepEqual(s.map(x => [x.day, x.k, x.stay]), [[0, 'a', false], [0, 'h', true], [1, 'b', false], [1, 'h', true]]); assert.equal(s[0].t, '09:00'); assert.equal(s[0].tr, '巴士'); assert.equal(s[1].name, '飯店'); assert.deepEqual(G.stops(T(docs), 1).map(x => x.k), ['b', 'h']);
});
test('最後一天不回住宿（已退房）；沒有行程的旅程不會出錯', () => { assert.deepEqual(G.stops(T(docs)).filter(x => x.day === 2), []); assert.deepEqual(G.stops(T([])), []); });
test('還沒有位置的地點：只列有排進行程或住宿的，並附上當天地區', () => { const t = T([...docs, ['day:2027-02-12', 'day', { area: '網走' }], ['spot:z', 'spot', { name: '沒排進去的' }]]); assert.deepEqual(G.missing(t).map(x => [x.k, x.area]), [['x', '網走']]); });
test('參考點：同一天已知的地點優先，其次天氣設定的地區', () => { const t = T([...docs, ['day:2027-02-12', 'day', { area: '網走' }]]); const p = G.anchor(t, 'x'); assert.ok(G.dist(p, [43.98, 144.24]) < 5); const u = T([['spot:x', 'spot', { name: 'x' }], ['i:5', 'item', { d: '2027-02-12', txt: 'x', spot: 'x' }], ['day:2027-02-12', 'day', { area: '釧路' }], ['wx:釧路', 'wx', { area: '釧路', n: '釧路', lat: 42.99, lon: 144.38 }]]); assert.deepEqual(G.anchor(u, 'x'), [42.99, 144.38]); assert.equal(G.anchor(T([['spot:x', 'spot', { name: 'x' }], ['i:5', 'item', { d: '2027-02-12', txt: 'x', spot: 'x' }]]), 'x'), null); });
test('弧線：起點終點準確，中間往旁邊彎一點', () => { const c = G.curve([44, 144], [43, 145], 10); assert.equal(c.length, 11); assert.deepEqual(c[0], [44, 144]); assert.deepEqual(c.at(-1), [43, 145]); assert.ok(G.dist(c[5], [43.5, 144.5]) > 5); assert.deepEqual(G.curve([1, 1], [1, 1], 4).length, 5); });
test('地圖投影：跟標準圖磚編號一致，可以換回經緯度', () => { const [x, y] = G.proj([44.0206, 144.2733], 10); assert.equal(Math.floor(x / 256), 922); assert.equal(Math.floor(y / 256), 372); const b = G.unproj([x, y], 10); assert.ok(Math.abs(b[0] - 44.0206) < 1e-6 && Math.abs(b[1] - 144.2733) < 1e-6); });
test('剛好放得下所有點的縮放：框比較小就要縮得更遠；只有一點時不會放到太大', () => { const p = [[44.0, 144.2], [43.0, 145.0]], a = G.fit(p, 720, 1280, 80), b = G.fit(p, 360, 640, 40); assert.ok(a.z > b.z); const [ax, ay] = G.proj(a.c, a.z); for (const q of p) { const [x, y] = G.proj(q, a.z); assert.ok(Math.abs(x - ax) <= 280.5 && Math.abs(y - ay) <= 560.5); } assert.ok(G.fit([[44, 144]], 720, 1280, 80).z <= 14); });
// 天氣用哪個景點代表整個地區
const far = (area, ...a) => T([...a.map(([k, ll]) => ['spot:' + k, 'spot', { name: k, ll }]), ['day:2027-02-11', 'day', { area }], ...a.map(([k], i) => ['i:' + i, 'item', { d: '2027-02-11', o: i, txt: k, spot: k }])]);
test('地區的代表景點：移動日先在上一個城市還車，不能拿還車的地方當這個地區的天氣', () => { const t = far('札幌', ['釧路機場還車', '43.046,144.198'], ['神宮', '43.055,141.309'], ['拉麵', '43.052,141.348'], ['小樽', '43.201,141.001']); assert.ok(['神宮', '拉麵'].includes(G.heart(t, '札幌').k)); });
test('地區的代表景點：只有一兩個景點時用第一個；住宿不算；沒有景點就沒有', () => {
  assert.equal(G.heart(far('網走', ['甲', '44.02,144.27'], ['乙', '43.99,144.23']), '網走').k, '甲'); assert.equal(G.heart(far('網走', ['甲', '44.02,144.27']), '知床'), null);
  const t = T([['spot:h', 'spot', { name: '飯店', ll: '44.01,144.26' }], ['spot:a', 'spot', { name: '監獄', ll: '43.99,144.23' }], ['hotel:1', 'hotel', { from: '2027-02-11', n: 1, spot: 'h' }], ['day:2027-02-11', 'day', { area: '網走' }], ['i:1', 'item', { d: '2027-02-11', o: 1, txt: '寄行李', spot: 'h' }], ['i:2', 'item', { d: '2027-02-11', o: 2, txt: '看監獄', spot: 'a' }]]); assert.equal(G.heart(t, '網走').k, 'a');
});
test('地區的代表景點：同一個地方去很多次，只算一個，不會因此變成代表', () => { const t = far('知床', ['租車店', '44.020,144.254'], ['瀑布', '44.038,144.935'], ['岬', '44.095,145.010'], ['中心', '44.092,145.023']); for (let i = 0; i < 9; i++) t.days[0].items.push({ id: 'x' + i, txt: '回來', spot: i % 2 ? '租車店' : '瀑布', tr: [] }); assert.equal(G.heart(t, '知床').k, '岬'); });

/* ── 封面跟著人走 ── */
const HOKU = { spots: { a: { name: '屈斜路湖 砂湯（冬季）', ll: '43.6200,144.3700' }, b: { name: '硫磺山', ll: '43.6106,144.4400' }, c: { name: '網走流冰碼頭', ll: '44.0200,144.2800' }, x: { name: '沒有位置的店' } } };
test('現在在哪：景點一公里內算「在」，十五公里內算「附近」，再遠就是在路上', () => {
  assert.equal(G.around(HOKU, [43.6201, 144.3702]).t, '在屈斜路湖 砂湯'); assert.equal(G.around(HOKU, [43.60, 144.50]).t, '在硫磺山附近'); assert.equal(G.around(HOKU, [43.82, 144.30], { spot: 'c' }).t, '在路上');
});
test('離下一站多遠：寫直線距離；到了就說到了；下一站沒有位置就不寫', () => {
  assert.equal(G.around(HOKU, [43.6106, 144.4400], { spot: 'a' }).s, '離下一站直線 5.7 公里'); assert.equal(G.around(HOKU, [43.6107, 144.4401], { spot: 'b' }).s, '下一站就在這裡'); assert.equal(G.around(HOKU, [43.6106, 144.4400], { spot: 'x' }).s, ''); assert.equal(G.around(HOKU, [43.6106, 144.4400], null).s, '');
});
test('人還在台灣，或離行程很遠：不顯示，封面照行程', () => { assert.equal(G.around(HOKU, [25.03, 121.56], { spot: 'a' }), null); assert.equal(G.around({ spots: {} }, [43.6, 144.4]), null); });
test('天氣用離人最近的那個地區；太遠就不用', () => { const l = [{ n: '網走', lat: 44.02, lon: 144.27 }, { n: '川湯', lat: 43.63, lon: 144.44 }]; assert.equal(G.closest(l, [43.62, 144.37], 40).n, '川湯'); assert.equal(G.closest(l, [25, 121], 40), null); assert.equal(G.closest([], [43, 144], 40), null); });
