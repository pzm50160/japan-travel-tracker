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
// ── 打地名找位置 ──
test('查到的跟打的字完全對不上時要提醒：台和臺算一樣，打英文不判斷', () => {
  const x = (n, a = '') => [{ n, a }]; assert.equal(G.alike('台中車站', x('臺中車站')), true); assert.equal(G.alike('釧路站', x('釧路', '北海道釧路市')), true); assert.equal(G.alike('網走監獄', [...x('常呂漁港', '北海道北見市'), ...x('毛玉山林道', '北海道北見市')]), false); assert.equal(G.alike('網走監獄', [...x('常呂漁港'), ...x('博物館 網走監獄')]), true); assert.equal(G.alike('Sapporo Station', x('札幌')), true);
});
const NOM = (name, display_name, lat, lon) => ({ name, display_name, lat, lon });
test('查到的地點：名稱和從大到小的地址；同一個車站的出口、站牌合併成一筆，外縣市同名的留著', () => {
  const l = G.found([NOM('臺中車站', '臺中車站, 復興路四段, 新庄里, 東區, 臺中市, 401, 臺灣', '24.1371', '120.6868'), NOM('臺中車站(大智北路)', '臺中車站(大智北路), 大智北路, 新庄里, 東區, 臺中市, 401, 臺灣', '24.1377', '120.6876'), NOM('士林國小', '士林國小, 165, 大東路, 福德里, 士林區, 臺北市, 街上次分區, 111, 臺灣', '25.0931', '121.5242'), NOM('士林國小', '士林國小, 26, 馬那邦, 士林村, 泰安鄉, 苗栗縣, 365044, 臺灣', '24.3475', '120.9306')]);
  assert.deepEqual(l, [{ n: '臺中車站', a: '臺中市東區新庄里復興路四段', p: [24.1371, 120.6868] }, { n: '士林國小', a: '臺北市士林區福德里大東路165', p: [25.0931, 121.5242] }, { n: '士林國小', a: '苗栗縣泰安鄉士林村馬那邦26', p: [24.3475, 120.9306] }]);
});
test('查到的地點：日本地址拿掉多餘的行政區；英文地址不倒過來；沒有名稱就用地址第一段；壞資料不算；最多六筆', () => {
  assert.equal(G.found([NOM('常呂漁港', '常呂漁港, 北見市, 鄂霍茨克综合振兴局, 北海道, 北海道地方, 日本', '44.12', '144.10')])[0].a, '北海道北見市'); assert.equal(G.found([NOM('Cafe', 'Cafe, 5th Avenue, New York, 10001, United States', '40.7', '-73.9')])[0].a, '5th Avenue, New York');
  assert.equal(G.found([NOM('', '7, 信義路五段, 臺北市, 臺灣', '25.03', '121.56')])[0].n, '7'); assert.deepEqual(G.found([NOM('x', 'x, y', 'abc', '1')]), []); assert.deepEqual(G.found(null), []); assert.equal(G.found(Array.from({ length: 12 }, (_, i) => NOM('店' + i, '店' + i + ', 臺灣', String(23 + i / 10), '121'))).length, 6);
});
/* ── 副駕模式：現在該往哪一站開 ── */
// 前一晚和今晚都住 h；10:00 湖、11:30 山、13:00 沒有地點的午餐、15:00 館
const DRV = T([['spot:h', 'spot', { name: '飯店', ll: '43.6500,144.4500' }], ['spot:a', 'spot', { name: '湖', ll: '43.6200,144.3700' }], ['spot:b', 'spot', { name: '山', ll: '43.6106,144.2000' }], ['spot:c', 'spot', { name: '館', ll: '43.9940,144.2290' }], ['spot:x', 'spot', { name: '沒有位置的店' }],
  ['i:0', 'item', { d: '2027-02-11', o: 1, t: '15:00', txt: '逛館', spot: 'c' }], ['i:1', 'item', { d: '2027-02-12', o: 1, t: '10:00', txt: '看湖', spot: 'a' }], ['i:2', 'item', { d: '2027-02-12', o: 2, t: '11:30', txt: '爬山', spot: 'b' }], ['i:3', 'item', { d: '2027-02-12', o: 3, t: '13:00', txt: '吃午餐' }], ['i:4', 'item', { d: '2027-02-12', o: 4, t: '15:00', txt: '看館', spot: 'c' }], ['i:5', 'item', { d: '2027-02-13', o: 1, t: '09:00', txt: '買東西', spot: 'x' }], ['hotel:1', 'hotel', { from: '2027-02-11', n: 2, spot: 'h' }]]);
const D12 = '2027-02-12', HM = (h, m = 0) => h * 60 + m, LAKE = [43.6201, 144.3701], HOTEL = [43.6501, 144.4501], ROAD = [43.75, 144.30], go = (min, p, keep, d = D12) => G.ahead(DRV, d, min, p, keep), id = r => r.x?.id;
test('副駕：今天要開去的地方照順序，沒有地點的項目不算，最後回住宿', () => { assert.deepEqual(G.legs(DRV, D12).map(x => x.id), ['i:1', 'i:2', 'i:4', 'stay:2027-02-12']); assert.deepEqual(G.legs(DRV, '2027-02-13').map(x => x.k), ['x'], '退房那天不回飯店'); });
test('副駕：不知道人在哪時照時間；今天的時間都過了就是回住宿，不會跳到明天', () => { assert.equal(id(go(HM(9))), 'i:1'); assert.equal(id(go(HM(10, 30))), 'i:2'); assert.equal(id(go(HM(12))), 'i:4'); assert.equal(id(go(HM(22))), 'stay:2027-02-12'); });
test('副駕：路上晚到了，還是往同一站，不會自己跳到再下一站', () => { const keep = { d: D12, id: 'i:1', min: HM(9, 30) }; assert.equal(id(go(HM(10, 20), ROAD, keep)), 'i:1'); assert.equal(id(go(HM(11, 40), ROAD, keep)), 'i:4', '兩個多小時前看的，連再下一站的時間都過了，改照時間'); assert.equal(id(go(HM(11, 40), ROAD, { ...keep, min: HM(11, 39) })), 'i:1', '雪天慢慢開，畫面一直開著，晚再久都不能跳'); assert.equal(id(go(HM(11, 40), null, { ...keep, min: HM(11, 39) })), 'i:4', '不知道人在哪就沒辦法判斷到了沒，只能照時間'); assert.equal(id(go(HM(9), ROAD, { ...keep, d: '2027-02-11' })), 'i:1', '昨天記的不算'); assert.equal(id(go(HM(9), ROAD, { d: D12, id: 'stay:2027-02-12', min: HM(18) })), 'i:1', '手機時間往回調過，比現在還晚的紀錄不算'); });
test('副駕：到了就換下一站，並說現在在哪', () => { const r = go(HM(9, 50), LAKE, { d: D12, id: 'i:1', min: HM(9) }); assert.equal(id(r), 'i:2'); assert.equal(r.at, 'a'); assert.ok(r.km > 13 && r.km < 14); assert.equal(go(HM(9), ROAD).at, ''); });
test('副駕：晚出發時，從人在的地方算下一站', () => { assert.equal(id(go(HM(10, 20), HOTEL)), 'i:1', '還在昨晚的飯店，第一站的時間過了也要先去'); assert.equal(id(go(HM(11, 50), LAKE)), 'i:2', '還在湖邊，山的時間過了也要先去'); assert.equal(id(go(HM(11, 50))), 'i:4'); });
test('副駕：到了今晚的住宿，換明天第一站；沒有位置就不寫公里', () => { const r = go(HM(18), HOTEL); assert.equal(id(r), 'i:5'); assert.equal(r.x.date, '2027-02-13'); assert.equal(r.km, null); assert.equal(r.at, 'h'); });
test('副駕：自己換站，兩小時內不會被時間蓋掉；開到了才往下', () => {
  const man = { d: D12, id: 'i:1', min: HM(12), man: 1 }; assert.equal(id(go(HM(12, 30), ROAD, man)), 'i:1'); assert.equal(id(go(HM(14, 30), ROAD, man)), 'i:4'); assert.equal(id(go(HM(12, 30), LAKE, man)), 'i:2'); assert.equal(id(go(HM(12, 30), LAKE, { ...man, near: 1 })), 'i:1', '人就在旁邊時切過來看，不能馬上又跳走');
  const r = go(HM(12), ROAD); assert.equal(r.prev, 'i:2'); assert.equal(r.next, 'stay:2027-02-12'); assert.equal(go(HM(9)).prev, ''); assert.equal(go(HM(18), HOTEL).prev, 'stay:2027-02-12'); });
test('副駕：還沒出發看第一天第一站；旅程結束、沒有行程都不出錯', () => { const r = go(HM(9), null, null, '2027-02-01'); assert.equal(id(r), 'i:0'); assert.equal(r.x.date, '2027-02-11'); assert.equal(go(HM(9), null, null, '2027-03-01').x, null); assert.equal(G.ahead(T([]), D12, 0).x, null); });
