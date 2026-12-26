// 集章冊：哪些地方可以蓋章、蓋章圖案、進度
import { test } from 'node:test'; import assert from 'node:assert/strict'; import * as S from '../v2/stamp.js'; import * as C from '../v2/core.js';
const doc = (id, kind, data) => [id, { id, kind, data }], T = (more = []) => C.build({ trip: { id: 't', start_date: '2027-02-11', end_date: '2027-02-13', currency: 'JPY' }, doc: Object.fromEntries([
  doc('spot:a', 'spot', { name: '博物館網走監獄（入口）' }), doc('spot:h', 'spot', { name: '大飯店' }), doc('spot:r', 'spot', { name: '豐田租車 網走店' }), doc('spot:b', 'spot', { name: '小樽運河' }), doc('hotel:1', 'hotel', { from: '2027-02-11', n: 2, spot: 'h' }),
  doc('i:1', 'item', { d: '2027-02-11', o: 1, t: '09:00', txt: '看監獄', spot: 'a' }), doc('i:2', 'item', { d: '2027-02-11', o: 2, txt: '搭巴士' }), doc('i:3', 'item', { d: '2027-02-11', o: 3, txt: '回飯店', spot: 'h' }), doc('i:4', 'item', { d: '2027-02-12', o: 1, txt: '取車', spot: 'r' }), doc('i:5', 'item', { d: '2027-02-12', o: 2, txt: '泡足湯（一定要）', must: true }), doc('i:6', 'item', { d: '2027-02-12', o: 3, txt: '再去監獄商店', spot: 'a' }), doc('i:7', 'item', { d: '2027-02-13', o: 1, txt: '運河散步', spot: 'b' }), ...more]) });
test('可以蓋章的地方：景點和必去的；飯店、租車、搭車不算；同一個景點只有一個章', () => { const l = S.slots(T()); assert.deepEqual(l.map(x => [x.id, x.n, x.d]), [['stamp:a', '博物館網走監獄', '2027-02-11'], ['stamp:i:5', '泡足湯', '2027-02-12'], ['stamp:b', '小樽運河', '2027-02-13']]); assert.equal(l[0].k, 'a'); assert.equal(l[0].got, null); });
test('蓋過的會對上，自己加的章也會列出來；行程刪掉後章還在', () => {
  const st = [doc('stamp:a', 'stamp', { n: '博物館網走監獄', d: '2027-02-11', by: 'm1', ic: 'hall' }), doc('stamp:x_1', 'stamp', { n: '路邊的狐狸', d: '2027-02-12', by: 'm1', ic: 'paw' }), doc('stamp:gone', 'stamp', { n: '已經從行程拿掉的店', d: '2027-02-11', by: 'm1', ic: 'star' })], l = S.slots(T(st));
  assert.equal(l.length, 5); assert.equal(l.find(x => x.id === 'stamp:a').got.by, 'm1'); assert.ok(l.find(x => x.id === 'stamp:x_1').got); assert.ok(l.find(x => x.id === 'stamp:gone').got); assert.deepEqual(l.map(x => x.d), [...l.map(x => x.d)].sort(), '要照日期排'); assert.deepEqual(S.progress(T(st)), { got: 3, all: 5 });
});
test('圖案照地名猜，猜不到用星星', () => { for (const [n, k] of [['摩周湖第一展望台', 'mount'], ['屈斜路湖 砂湯', 'spa'], ['小樽運河', 'ship'], ['北海道神宮', 'torii'], ['鶴見台', 'bird'], ['らーめん 信玄', 'bowl'], ['和商市場', 'fish'], ['JR 北濱站', 'train'], ['流冰館', 'snow'], ['博物館網走監獄', 'hall'], ['堺町通商店街', 'bag'], ['狸小路', 'bag'], ['不知道什麼', 'star']]) assert.equal(S.iconOf(n), k, n); });
test('章的圖案：同一個章每次畫都一樣，不同的章長得不一樣；名稱太長會縮小；地名裡的符號不會變成程式', () => {
  const a = S.stampSvg({ id: 'stamp:a', n: '小樽運河', d: '2027-02-13', ic: 'ship' }); assert.equal(a, S.stampSvg({ id: 'stamp:a', n: '小樽運河', d: '2027-02-13', ic: 'ship' })); assert.notEqual(a, S.stampSvg({ id: 'stamp:b', n: '小樽運河', d: '2027-02-13', ic: 'ship' })); assert.match(a, /2027\.2\.13/); assert.match(a, /小樽運河/); assert.match(S.stampSvg({ id: 'q', n: '<img onerror=1>', d: '2027-02-13', ic: 'star' }), /&lt;img/); assert.match(S.stampSvg({ id: 'q', n: '很長很長很長很長很長很長的地名', d: '2027-02-13', ic: 'star' }), /…/); assert.ok(S.stampSvg({ id: 'q', n: 'x', d: '2027-02-13', ic: '沒有這個' }).includes('<svg'));
});
test('複製旅程時不會把章帶過去', () => { assert.ok(!C.copyDocs(T([doc('stamp:a', 'stamp', { n: 'x', d: '2027-02-11' })]), '2027-03-01', '2027-03-03', true).some(d => d.kind === 'stamp')); });
// ── 到站小卡 ──
const AT = [43.9940, 144.2290], near = (km, p = AT) => [p[0] + km / 111.19, p[1]], G = (more = []) => T([doc('spot:a', 'spot', { name: '博物館網走監獄（入口）', ll: AT.join(',') }), doc('spot:h', 'spot', { name: '大飯店', ll: near(3).join(',') }), doc('spot:r', 'spot', { name: '豐田租車 網走店', ll: near(6).join(',') }), doc('spot:b', 'spot', { name: '小樽運河', ll: '43.1990,141.0010' }), ...more]), arr = (t, p, d = '2027-02-11', hid) => { const x = S.arrive(t, p, d, hid); return x && [x.id, x.n, x.item?.id || '']; };
test('到站：一公里內才算到了，帶出今天在那裡的行程；沒有位置的地點不算', () => { assert.deepEqual(arr(G(), near(.3)), ['stamp:a', '博物館網走監獄', 'i:1']); assert.deepEqual(arr(G(), near(.3), '2027-02-12'), ['stamp:a', '博物館網走監獄', 'i:6'], '同一個景點排了兩天，用今天那一筆'); assert.equal(arr(G(), near(1.2)), null); assert.equal(arr(T(), near(0)), null); assert.equal(arr(G(), null), null); });
test('到站：離人最近的是飯店或租車店，就不會說到了隔壁的景點', () => { assert.equal(arr(G(), near(3)), null); assert.equal(arr(G(), near(6)), null); assert.equal(arr(G([doc('spot:h', 'spot', { name: '大飯店', ll: near(.6).join(',') })]), near(.5)), null); });
test('到站：行程臨時對調、比原本的日期早到，也算到了', () => assert.deepEqual(arr(G(), [43.1990, 141.0010]), ['stamp:b', '小樽運河', 'i:7']));
test('到站：今天蓋的章還在，前幾天蓋過的不再出現；收起來的也不出現', () => {
  const st = d => G([doc('stamp:a', 'stamp', { n: '博物館網走監獄', d, by: 'm1', ic: 'hall' })]); assert.equal(S.arrive(st('2027-02-12'), AT, '2027-02-12').got.by, 'm1'); assert.equal(arr(st('2027-02-11'), AT, '2027-02-12'), null); assert.equal(arr(G(), AT, '2027-02-11', ['stamp:a']), null);
});
test('到站：兩個地點幾乎在一起時，先出還沒蓋的那個；分得開的就用最近的', () => {
  const two = (km, ...x) => G([doc('spot:c', 'spot', { name: '監獄食堂', ll: near(km).join(',') }), doc('i:8', 'item', { d: '2027-02-11', o: 4, t: '12:00', txt: '吃飯', spot: 'c' }), ...x]), a = doc('stamp:a', 'stamp', { n: '博物館網走監獄', d: '2027-02-11', by: 'm1', ic: 'hall' });
  assert.equal(arr(two(.05), AT)[0], 'stamp:a'); assert.equal(arr(two(.05, a), AT)[0], 'stamp:c'); assert.equal(arr(two(.8, a), AT)[0], 'stamp:a');
});
