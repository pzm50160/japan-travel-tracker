// 一起玩：給未來的信、打賭、祕密任務、同一刻、報紙、頒獎、往年今天、體感翻譯
import { test } from 'node:test'; import assert from 'node:assert/strict'; import * as C from '../v2/core.js'; import * as P from '../v2/play.js'; import * as S from '../v2/scene.js'; import * as BK from '../v2/backup.js'; import { MISSIONS, LUCK, BETS } from '../v2/data.js'; import { PLACES } from '../v2/place.js';
const mem = Object.fromEntries([['a', '甲'], ['b', '乙'], ['c', '丙']].map(([id, name]) => [id, { id, name, emoji: '😊' }]));
const row = (id, amount, o = {}) => ({ id, name: id, amount, amount_twd: Math.round(amount * .2), currency: 'JPY', date: '2027-02-10', cat: '餐飲', pay: '現金', store: '', notes: null, payer_id: 'a', split_mode: 'equal', participants: { a: true, b: true, c: true }, created_by: 'a', time_min: null, sort_order: 700, ...o });
const make = (docs = [], exp = [], me = 'a', t = {}) => C.build({ trip: { id: 't', name: '旅程', start_date: '2027-02-10', end_date: '2027-02-12', rate: .2, budget: 50000, currency: 'JPY', ...t }, me, mem, exp: Object.fromEntries(exp.map(e => [e.id, e])), doc: Object.fromEntries(docs.map(([id, kind, data]) => [id, { id, kind, data }])) });
const PL2 = T => P.paper(T, '2027-02-10');
const PH = 'https://x.test/storage/v1/object/public/r/1.jpg';

/* 給未來的信 */
test('信：最後一天之前只有寫的人看得到內容；最後一天才能拆；指定收信人的信，別人永遠看不到內容', () => {
  const d = [['cap:1', 'cap', { by: 'a', txt: '給大家的話' }], ['cap:2', 'cap', { by: 'b', to: 'c', txt: '悄悄話' }]], see = (me, day) => P.letters(make(d, [], me), me, day).map(x => [x.id, x.open, x.txt]);
  assert.deepEqual(see('a', '2027-02-11'), [['cap:1', false, '給大家的話'], ['cap:2', false, '']]); assert.deepEqual(see('c', '2027-02-11'), [['cap:1', false, ''], ['cap:2', false, '']]);
  assert.deepEqual(see('a', '2027-02-12'), [['cap:1', true, '給大家的話'], ['cap:2', false, '']]); assert.deepEqual(see('c', '2027-02-12'), [['cap:1', true, '給大家的話'], ['cap:2', true, '悄悄話']]);
});
test('信跟著旅程改期：回程延後，就晚一點才能拆', () => { const d = [['cap:1', 'cap', { by: 'a', txt: 'x' }]]; assert.equal(P.letters(make(d, [], 'b'), 'b', '2027-02-12')[0].open, true); assert.equal(P.letters(make(d, [], 'b', { end_date: '2027-02-14' }), 'b', '2027-02-12')[0].open, false); });

/* 打賭 */
const bet = (o = {}) => ['bt1', 'bet', { by: 'a', q: '看得到流冰嗎？', opts: ['看得到', '看不到'], ...o }], pick = (m, v) => ['pick:bt1:' + m, 'pick', { bet: 'bt1', by: m, v }];
test('打賭：自己還沒押之前，看不到別人押什麼，只知道有幾個人押了；押了才看得到', () => { const d = [bet(), pick('b', '看得到')], x = P.bets(make(d), 'a', '2027-02-01')[0], y = P.bets(make(d), 'b', '2027-02-01')[0]; assert.equal(x.n, 1); assert.equal(x.show, false); assert.deepEqual(x.who, {}); assert.equal(y.mine, '看得到'); assert.equal(y.by, 'a'); assert.deepEqual(y.who, { 看得到: ['b'], 看不到: [] }); });
test('打賭：有揭曉日的，到那天就不能再改；公布答案後也不能改，猜對的列出來', () => {
  assert.equal(P.bets(make([bet({ d: '2027-02-11' })]), 'a', '2027-02-10')[0].lock, false); assert.equal(P.bets(make([bet({ d: '2027-02-11' })]), 'a', '2027-02-11')[0].lock, true);
  const x = P.bets(make([bet({ ans: '看不到' }), pick('a', '看得到'), pick('b', '看不到'), pick('gone', '看不到')]), 'c', '2027-02-01')[0]; assert.equal(x.lock, true); assert.equal(x.show, true); assert.deepEqual(x.right, ['b'], '已經移除的旅伴不算');
});
test('打賭：改了選項後，押在舊選項的不算數，要重押', () => { const x = P.bets(make([bet({ opts: ['會', '不會'] }), pick('a', '看得到')]), 'a', '2027-02-01')[0]; assert.equal(x.mine, ''); assert.equal(x.n, 0); });
test('猜對次數：只算有公布答案的題目', () => { const T = make([bet({ ans: '看得到' }), pick('a', '看得到'), pick('b', '看不到'), ['bt2', 'bet', { by: 'a', q: '?', opts: ['1', '2'] }], ['pick:bt2:a', 'pick', { bet: 'bt2', by: 'a', v: '1' }]]); assert.deepEqual(P.score(T), [{ id: 'a', ok: 1, all: 1 }, { id: 'b', ok: 0, all: 1 }]); });
test('出題靈感從行程來：有流冰就問流冰、有設預算才問預算；出過的不再出現', () => {
  const ice = ['i1', 'item', { d: '2027-02-11', o: 1, txt: '搭船看流冰' }], q = T => P.ideas(T).map(x => x.q).join(); assert.match(q(make([ice])), /2\/11.*流冰/); assert.doesNotMatch(q(make()), /流冰/); assert.match(q(make()), /預算/); assert.doesNotMatch(q(make([], [], 'a', { budget: 0 })), /預算/);
  const one = P.ideas(make([ice]))[0]; assert.ok(one.opts.length >= 2); assert.ok(!q(make([ice, ['bt9', 'bet', { by: 'a', ...one }]])).includes(one.q)); assert.ok(P.ideas(make(), BETS).some(x => x.opts.join() === '甲,乙,丙'), '有一題的選項是旅伴');
});

/* 每天的紀錄（回憶錄用） */
const D1 = '2027-02-10', D2 = '2027-02-11', D3 = '2027-02-12', all = (T, me = 'a', d = D3, m = 1300) => P.daybook(T, me, d, m), rowsOf = (b, k) => b.find(x => x.k === k)?.rows || [], said = b => b.flatMap(x => x.rows).map(r => [r.x, r.s].filter(Boolean).join('｜')).join('\n');
test('每天的紀錄：一天裡發生的每一種事都在，照時間排，天氣放最前面', () => {
  const T = make([['day:' + D1, 'day', { title: '看流冰', area: '網走' }], ['i1', 'item', { d: D1, o: 1, t: '09:00', txt: '搭船' }], ['stamp:s', 'stamp', { n: '流冰船', d: D1, by: 'a', t: '09:30', ph: PH }], ['dy1', 'diary', { d: D1, by: 'b', txt: '好冷', ph: [PH] }], ['snap:' + D1 + ':a', 'snap', { d: D1, by: 'a', t: '13:05', ph: PH }],
    ['quest:' + D1 + ':a', 'quest', { d: D1, by: 'a', t: '拍狐狸', ok: true }], ['stamp:x_q:' + D1 + ':a', 'stamp', { n: '拍狐狸', d: D1, by: 'a', t: '15:00', ph: PH + '?q' }], ['luck:' + D1 + ':b', 'luck', { d: D1, by: 'b', t: '08:00', rank: '大吉', line: '今天會遇到好事' }],
    ['bt1', 'bet', { by: 'a', q: '看得到流冰嗎', opts: ['看得到', '看不到'], ans: '看得到', ad: D1 }], ['pick:bt1:b', 'pick', { bet: 'bt1', by: 'b', v: '看得到' }], ['g1', 'game', { name: '大老二', players: [{ id: 'p1', ref: 'a' }, { id: 'p2', n: '路人' }] }], ['r1', 'round', { g: 'g1', date: D1, s: { p1: 30, p2: -30 } }],
    ['st1', 'settle', { from: 'a', to: 'b', amt: 500, date: D1 }], ['poll:w1', 'poll', { d: D1, to: D2, t: '流冰館', by: 'c', v: [{ by: 'a' }, { by: 'b', v: 'no', say: '太遠' }] }], ['sky:' + D1, 'sky', { d: D1, c: 73, hi: -2, lo: -12, s: 3, cm: 15, w: ['大雪警報'] }]], [row('拉麵', 1000, { time_min: 750, store: '麵屋', notes: '好吃' })]);
  const b = all(T), day = b.find(x => x.k === D1), s = said(b); assert.equal(day.no, '第 1 天'); assert.equal(day.title, '看流冰'); assert.deepEqual(day.plan, ['09:00 搭船']); assert.deepEqual(day.rows.map(r => r.k), ['sky', 'luck', 'stamp', 'exp', 'snap', 'quest', 'poll', 'bet', 'game', 'settle', 'diary'], '有時間的照時間，沒時間的排後面');
  for (const x of ['−2°', '−12°', '新雪 3 公分', '積雪 15 公分', '大雪警報', '乙搖到大吉', '今天會遇到好事', '流冰船', '拉麵', 'NT$200', '麵屋', '好吃', '拍狐狸', '流冰館', '2/11', '不想去：乙', '太遠', '看得到流冰嗎', '猜對的是乙', '大老二', '甲 +30', '路人 −30', '甲給乙 NT$500', '好冷']) assert.ok(s.includes(x), x + '\n' + s);
  assert.deepEqual(day.rows.find(r => r.k === 'quest').ph, [PH + '?q']); assert.equal(day.rows.filter(r => /拍狐狸/.test(r.x)).length, 1, '任務的章和任務不重複列');
});
test('每天的紀錄：還不能公布的不會提前洩漏——旅伴的任務、還沒拆的信、指定給別人的信', () => {
  const T = make([['quest:' + D3 + ':b', 'quest', { d: D3, by: 'b', t: '祕密內容' }], ['quest:' + D1 + ':b', 'quest', { d: D1, by: 'b', t: '昨天的' }], ['cap:1', 'cap', { by: 'a', txt: '給大家的話' }], ['cap:2', 'cap', { by: 'b', to: 'a', txt: '悄悄話' }], ['bt1', 'bet', { by: 'a', q: '還沒公布的題目', opts: ['1', '2'] }]]);
  const noon = said(all(T, 'a', D3, 720)); assert.doesNotMatch(noon, /祕密內容/); assert.match(said(all(T, 'a', D3, P.REVEAL)), /祕密內容｜沒有完成/); assert.match(noon, /昨天的｜沒有完成/); assert.doesNotMatch(noon, /悄悄話|還沒公布/, '回憶錄會傳給別人看，指定收信人的信不放'); assert.match(noon, /給大家的話/); assert.doesNotMatch(said(all(T, 'a', D2)), /給大家的話/);
});
test('每天的紀錄：出發前和回家後的帳也收得到；還沒到的日子不列；什麼都沒有就是空的', () => {
  const T = make([['i9', 'item', { d: D3, o: 1, t: '10:00', txt: '搭飛機' }]], [row('機票', 9000, { date: '2027-01-05' }), row('洗照片', 100, { date: '2027-02-20' })]); const b = all(T, 'a', '2027-02-21'); assert.deepEqual(b.map(x => x.k), ['pre', D3, 'post']); assert.match(rowsOf(b, 'pre')[0].x, /1\/5.*機票/); assert.match(rowsOf(b, 'post')[0].x, /2\/20.*洗照片/);
  assert.deepEqual(all(T, 'a', D1).map(x => x.k), ['pre']); assert.deepEqual(all(make()), []);
});
test('每天的紀錄：備份檔帶得走搖籤、天氣和投票結果，換成新的旅伴編號', () => {
  const T = make([['luck:' + D1 + ':b', 'luck', { d: D1, by: 'b', rank: '吉' }], ['sky:' + D1, 'sky', { d: D1, c: 73 }], ['poll:w1', 'poll', { d: D1, t: '館', v: [{ by: 'b' }] }]]), f = BK.make(T); let i = 0; const o = BK.open(f, { me: 'a', user: 'u', uid: () => 'n' + i++ }), nb = o.others.find(m => m.name === '乙').id, get = k => o.docs.find(d => d.kind === k); assert.equal(get('luck').id, `luck:${D1}:${nb}`); assert.equal(get('luck').data.by, nb); assert.equal(get('poll').data.v[0].by, nb); assert.ok(get('sky'));
});

/* 今日運勢 */
test('運勢：同一天每支手機看到的都一樣；每天換；兩個星期內同一個人不會抽到一樣的話，旅伴也不會同一天撞在一起', () => {
  const T = make(), ds = Array.from({ length: 14 }, (_, i) => C.addDay('2027-02-10', i)), l = id => ds.map(d => P.luck(T, id, d, LUCK)); assert.deepEqual(l('a'), l('a')); assert.deepEqual(P.luck(make([], [], 'b'), 'a', ds[0], LUCK), l('a')[0], '在別人手機上看也一樣');
  for (const id of 'abc') assert.equal(new Set(l(id).map(x => x.line)).size, 14, id); ds.forEach((d, i) => assert.equal(new Set([...'abc'].map(id => l(id)[i].line)).size, 3, d)); assert.ok(new Set(l('a').map(x => x.rank)).size >= 3, '不會每天都一樣好');
});
test('運勢：好籤比較常見、沒有嚇人的籤；冬天的小物只有冬天的旅程才出現；幸運時刻是醒著的時間', () => {
  const n = {}, item = [new Set(), new Set()], T = make(); for (let i = 0; i < 2000; i++) { const d = C.addDay('2027-01-01', i); [false, true].forEach(cold => item[+cold].add(P.luck(T, 'a', d, LUCK, cold).item)); const x = P.luck(T, 'a', d, LUCK); n[x.rank] = (n[x.rank] || 0) + 1; assert.ok(x.hour >= 9 && x.hour <= 20); assert.ok(x.color[0] && /^#/.test(x.color[1])); }
  assert.deepEqual(Object.keys(n).sort(), LUCK.rank.map(r => r[0]).sort(), '每一種都抽得到'); assert.ok(n.大吉 > n.末吉 && n.大吉 < 700); assert.ok(!Object.keys(n).some(k => k.includes('凶'))); const cold = LUCK.item.filter(x => x[1] === 'cold').map(x => x[0]); assert.ok(cold.length); for (const c of cold) { assert.ok(!item[0].has(c), c); assert.ok(item[1].has(c), c); }
});

/* 祕密任務 */
const LIST = [['甲任務'], ['乙任務'], ['雪任務', 'cold'], ['開車任務', 'car']];
test('抽任務：不會抽到這趟抽過的；冬天才有雪地任務、有開車才有開車任務；全部抽完就重頭來', () => {
  const all = (T, o) => new Set(Array.from({ length: 40 }, (_, i) => P.draw(T, LIST, () => i / 40, o))); assert.deepEqual([...all(make(), {})].sort(), ['乙任務', '甲任務'].sort()); assert.deepEqual([...all(make([['quest:2027-02-10:b', 'quest', { d: '2027-02-10', by: 'b', t: '甲任務' }]]), {})], ['乙任務']);
  assert.ok(all(make(), { cold: true }).has('雪任務')); assert.ok(all(make(), { car: true }).has('開車任務')); assert.ok(P.draw(make(LIST.map(([t], i) => ['quest:2027-02-0' + i + ':b', 'quest', { d: '2027-02-10', by: 'b', t }])), LIST, () => 0, {}));
});
test('每一題都能用照片證明，沒有只能自己說了算的；題目夠三個人玩兩個星期不重複', () => {
  for (const [x, k] of MISSIONS) { assert.match(x, /拍/, x + '：沒有照片就沒辦法證實'); assert.ok(!k || ['cold', 'car', ...PLACES].includes(k), x + '：種類不對，永遠抽不到'); }
  assert.equal(new Set(MISSIONS.map(m => m[0])).size, MISSIONS.length, '有重複的題目'); assert.ok(MISSIONS.filter(m => m[1] === 'cold').some(m => /印一張臉/.test(m[0]))); assert.ok(MISSIONS.some(m => m[1] === 'car' && /主動說好聽的歌/.test(m[0]) && /停好車/.test(m[0])), '開車時不拍照');
  const T = make(), got = new Set(); for (let i = 0; i < 3 * 14; i++) { const t = P.draw(T, MISSIONS, () => (i * 7 % 10) / 10, {}); got.add(t); T.quest.push({ t }); } assert.equal(got.size, 42, '不靠冬天、開車和特定地點的題目也要夠');
});
test('今天要去的地方有專屬任務就先抽；沒有要去就抽不到；被抽過了就抽一般的', () => {
  const L = [['甲任務'], ['流冰任務', 'ice'], ['溫泉任務', 'spa']], all = (T, o) => [...new Set(Array.from({ length: 20 }, (_, i) => P.draw(T, L, () => i / 20, o)))].sort();
  assert.deepEqual(all(make(), {}), ['甲任務']); assert.deepEqual(all(make(), { here: ['ice', 'view'] }), ['流冰任務']); assert.deepEqual(all(make([['quest:2027-02-10:b', 'quest', { d: '2027-02-10', by: 'b', t: '流冰任務' }]]), { here: ['ice'] }), ['甲任務']);
  const T = make([['spot:s', 'spot', { name: '網走流冰船' }], ['i1', 'item', { d: '2027-02-11', o: 1, txt: '集合', spot: 's' }], ['i2', 'item', { d: '2027-02-11', o: 2, txt: '泡溫泉' }], ['i3', 'item', { d: '2027-02-12', o: 1, txt: '賞鶴' }]]);
  assert.deepEqual(P.hereOf(T, '2027-02-11').sort(), ['ice', 'spa']); assert.deepEqual(P.hereOf(T, '2027-02-10'), []);
});
test('任務是祕密：當天晚上九點前別人看不到內容；完成了或過了九點、隔天就公布', () => {
  const T = o => make([['quest:2027-02-10:b', 'quest', { d: '2027-02-10', by: 'b', t: '拍到狐狸', ...o }]]), see = (o, me, d, h) => P.quests(T(o), me, d, h * 60)[0].t; assert.equal(see({}, 'a', '2027-02-10', 20), ''); assert.equal(see({}, 'b', '2027-02-10', 8), '拍到狐狸'); assert.equal(see({ ok: true }, 'a', '2027-02-10', 8), '拍到狐狸'); assert.equal(see({}, 'a', '2027-02-10', 21), '拍到狐狸'); assert.equal(see({}, 'a', '2027-02-11', 1), '拍到狐狸');
});

/* 同一刻 */
test('同一刻：同一天每支手機算出來的時間一樣，每天不同，都在早上十點到晚上八點之間', () => { const l = Array.from({ length: 60 }, (_, i) => P.moment({ id: 't' }, C.addDay('2027-02-10', i))); assert.deepEqual(l, Array.from({ length: 60 }, (_, i) => P.moment({ id: 't' }, C.addDay('2027-02-10', i)))); assert.ok(l.every(m => Number.isInteger(m) && m >= 600 && m < 1200)); assert.ok(new Set(l).size > 40); assert.notEqual(P.moment({ id: 'x' }, '2027-02-10'), P.moment({ id: 't' }, '2027-02-10')); });
test('同一刻：時間到之前不透露，到了可以拍，過了二十分鐘算補拍，拍過就完成；不在旅程中沒有', () => {
  const T = make(), m = P.moment(T, '2027-02-10'), st = (n, t = T, d = '2027-02-10') => P.snapState(t, 'a', d, n)?.k; assert.equal(st(m - 1), 'wait'); assert.equal(P.snapState(T, 'a', '2027-02-10', m - 1).at, undefined, '不能洩漏時間'); assert.equal(st(m), 'now'); assert.equal(st(m + 20), 'now'); assert.equal(st(m + 21), 'late'); assert.equal(st(m, T, '2027-02-13'), undefined);
  assert.equal(st(m, make([['snap:2027-02-10:a', 'snap', { d: '2027-02-10', by: 'a', ph: PH, t: '12:00' }]])), 'done');
});
test('同一刻的長卷：一天一排，每位旅伴都有一格，沒拍的留空；超過二十分鐘的標出晚幾分鐘', () => { const T = make([['snap:2027-02-10:b', 'snap', { d: '2027-02-10', by: 'b', ph: PH, t: C.toTime(P.moment({ id: 't' }, '2027-02-10') + 45) }]]), r = P.rolls(T); assert.equal(r.length, 1); assert.deepEqual(r[0].cells.map(c => [c.m, !!c.ph, c.late]), [['a', false, 0], ['b', true, 45], ['c', false, 0]]); });

/* 頒獎、報紙、往年今天 */
test('頒獎：照紀錄算；一樣多就一起得獎；大家都一樣就不頒；沒得獎的人也有一個獎', () => {
  const T = make([['dy1', 'diary', { d: '2027-02-10', by: 'b', txt: '好冷', ph: [PH] }]], [row('蟹', 9000), row('水', 100), row('票', 500, { payer_id: 'b', cat: '門票' })]), l = P.awards(T), g = k => l.find(x => x.k === k); assert.deepEqual(g('pay').who, ['a']); assert.match(g('pay').why, /2 筆/); assert.match(g('big').why, /蟹/); assert.deepEqual(g('photo').who, ['b']); assert.equal(g('eat'), undefined, '大家平分，吃的一樣多，不頒'); assert.deepEqual(g('mate').who, ['c']);
  for (const m of T.members) assert.ok(l.some(x => x.who.includes(m.id)), m.n); assert.deepEqual(P.awards(make()).map(x => x.k), ['mate']);
});
test('報紙：有發生事情的那天才出刊；頭條從當天的紀錄來；同一天每次排出來都一樣', () => {
  const T = make([['dy1', 'diary', { d: '2027-02-10', by: 'b', txt: '看到流冰了！好感動。\n晚上吃蟹', ph: [PH] }], ['day:2027-02-10', 'day', { area: '網走', title: '看流冰' }], ['stamp:x_1', 'stamp', { n: '流冰館', d: '2027-02-10', by: 'a', ic: 'star' }]], [row('帝王蟹', 9000)]);
  assert.deepEqual(P.issues(T, '2027-02-12'), ['2027-02-10']); assert.deepEqual(P.issues(T, '2027-02-09'), []); const p = P.paper(T, '2027-02-10', { hi: -2, lo: -11, s: 12 }); assert.equal(p.no, 1); assert.ok(p.head.length > 4); assert.deepEqual(P.paper(T, '2027-02-10', { hi: -2, lo: -11, s: 12 }), p);
  const all = JSON.stringify(p); for (const x of ['看到流冰了！', '帝王蟹', '流冰館', '−11', 'NT$1,800']) assert.ok(all.includes(x), x); assert.equal(p.pic, PH);
});
test('報紙：日記只有一句時，內文不重複標題', () => { const p = PL2(make([['dy1', 'diary', { d: '2027-02-10', by: 'a', txt: '好冷。' }]])); assert.match(p.head, /好冷/); assert.doesNotMatch(p.lead, /好冷/); });
test('報紙：旅伴寫的文字不會變成程式', () => { const T = make([['dy1', 'diary', { d: '2027-02-10', by: 'a', txt: '<img src=x onerror=1>' }]], [row('<b>壞</b>', 900)]), h = P.paperHtml(P.paper(T, '2027-02-10'), T); assert.doesNotMatch(h, /<img src=x|<b>壞/); assert.match(h, /&lt;img/); });
test('往年今天：滿一年以後，同月同日才出現；旅途中和隔天都沒有', () => { const T = make([['day:2027-02-11', 'day', { title: '看鶴' }]], [row('湯', 500, { date: '2027-02-11' })]); assert.equal(P.yearsAgo(T, '2027-02-11'), null); assert.equal(P.yearsAgo(T, '2027-03-11'), null); const x = P.yearsAgo(T, '2029-02-11'); assert.equal(x.y, 2); assert.equal(x.day.title, '看鶴'); assert.equal(x.twd, 100); assert.equal(P.yearsAgo(T, '2028-02-13'), null); });
test('往年今天：閏年的 2/29，平年在 2/28 看得到', () => { const T = make([], [], 'a', { start_date: '2028-02-28', end_date: '2028-02-29' }); assert.equal(P.yearsAgo(T, '2032-02-29').date, '2028-02-29'); assert.equal(P.yearsAgo(T, '2029-02-28').date, '2028-02-28'); });

/* 體感翻譯、封面 */
test('體感翻譯：從極冷到極熱都有一句，越冷說得越嚴重；沒有資料就不說', () => { const l = [-30, -20, -14, -6, 0, 6, 12, 18, 24, 30, 35, 40].map(P.feels); assert.equal(new Set(l).size, 12); assert.ok(l.every(Boolean)); assert.match(P.feels(-18), /冷凍庫/); assert.equal(P.feels(null), ''); assert.equal(P.feels(undefined), ''); });
test('封面跟著現場：人在流冰旁邊就是海冰，在鶴的地方有鶴飛過，在溫泉有熱氣；其他地方照原本', () => {
  const T = make([['i1', 'item', { d: '2027-02-10', o: 1, t: '09:00', txt: '搭船看流冰' }], ['i2', 'item', { d: '2027-02-10', o: 2, t: '15:00', txt: '鶴見台賞鳥' }], ['i3', 'item', { d: '2027-02-10', o: 3, t: '18:00', txt: '商店街' }]]); assert.equal(S.decoOf(T, '2027-02-10', 500), 'ice', '還沒到，先看下一站'); assert.equal(S.decoOf(T, '2027-02-10', 600), 'ice'); assert.equal(S.decoOf(T, '2027-02-10', 910), 'crane'); assert.equal(S.decoOf(T, '2027-02-10', 1090), ''); assert.equal(S.decoOf(T, '2027-02-10', 1090, 'spa'), 'spa', '定位抓到的地方優先');
  const b = { ...S.sceneOf({ when: new Date('2027-02-10T03:00Z'), lat: 44, lon: 144, lo: -5 }), ride: 'car' }, d = o => S.draw({ ...b, ...o }, []); for (const k of ['ice', 'crane', 'spa']) assert.match(d({ deco: k }), new RegExp(`data-deco="${k}"`)); assert.doesNotMatch(d({}), /data-deco="\w|undefined|NaN/); assert.notEqual(d({ deco: 'ice' }), d({ deco: 'spa' }));
});
test('封面的積雪：現場實測的積雪越深，車頂和路邊堆得越高；沒有雪就沒有', () => { assert.deepEqual([null, 0, .4, 5, 45, 120].map(S.pileOf), [0, 0, 0, 1, 2, 3]); const b = { ...S.sceneOf({ when: new Date('2027-02-10T03:00Z'), lat: 44, lon: 144, lo: -5 }) }; for (const ride of ['car', 'bus', 'train', 'ship', 'plane', 'walk']) assert.doesNotMatch(S.draw({ ...b, ride, pile: 3 }, []), /undefined|NaN/, ride); assert.match(S.draw({ ...b, ride: 'car', pile: 1 }, []), /class="pile"/); assert.doesNotMatch(S.draw({ ...b, ride: 'car', pile: 0 }, []), /class="pile"/); });
test('定位：離行程上的地點三公里內才算在那裡', () => { const T = make([['spot:x', 'spot', { name: '硫磺山溫泉', ll: '43.6100,144.4400' }], ['i1', 'item', { d: '2027-02-10', o: 1, txt: '看火山', spot: 'x' }]]); assert.equal(S.nearKind(T, [43.615, 144.445]), 'spa'); assert.equal(S.nearKind(T, [43.9, 144.44]), ''); });

/* 首頁提醒、存檔 */
test('首頁提醒：只在該做的時候出現，做完就沒有；封存的旅程不吵', () => {
  const k = (T, d, m = 480, seen = {}) => P.nudges(T, 'a', d, m, seen).map(x => x.k); assert.deepEqual(k(make(), '2027-01-01'), []); assert.deepEqual(k(make(), '2027-02-01'), ['cap']); assert.deepEqual(k(make([['cap:1', 'cap', { by: 'a', txt: 'x' }]]), '2027-02-01'), []); assert.deepEqual(k(make([bet()]), '2027-01-01'), ['bet']); assert.deepEqual(k(make([bet(), pick('a', '看得到')]), '2027-01-01'), []);
  assert.deepEqual(k(make(), '2027-02-10'), ['quest']); assert.ok(k(make(), '2027-02-10', P.moment({ id: 't' }, '2027-02-10') + 1).includes('snap')); const e = make([['cap:1', 'cap', { by: 'b', txt: 'x' }]], [row('蟹', 100)]); assert.ok(k(e, '2027-02-12').includes('open')); assert.ok(k(e, '2027-02-12').includes('award')); assert.ok(!k(e, '2027-02-12', 480, { open: 1, award: 1 }).includes('open')); assert.deepEqual(k(e, '2027-03-12'), []); assert.deepEqual(P.nudges(make([bet()], [], 'a', { archived: true }), 'a', '2027-02-10', 700, {}), []);
});
test('存檔來回一致；複製旅程不帶走；照片會進備份；還原到新旅程時，人和題目都還對得上', () => {
  const d = [['cap:1', 'cap', { by: 'a', to: 'b', txt: '信' }], bet({ ans: '看得到' }), pick('a', '看得到'), ['quest:2027-02-10:a', 'quest', { d: '2027-02-10', by: 'a', t: '任務', ok: true }], ['snap:2027-02-10:a', 'snap', { d: '2027-02-10', by: 'a', ph: PH, t: '12:00' }]], T = make(d); assert.deepEqual(C.diff(T, structuredClone(T)), []);
  const kinds = [...C.flat(T)].filter(([k]) => k.startsWith('doc|')).map(([, r]) => r.kind).sort(); assert.deepEqual(kinds, ['bet', 'cap', 'pick', 'quest', 'snap']); assert.deepEqual(C.copyDocs(T, '2028-01-01', '2028-01-03'), []); assert.ok(C.tripPhotos(T).includes(PH));
  let n = 0; const o = BK.open(JSON.parse(JSON.stringify(BK.make(T))), { me: 'a', user: 'u', uid: p => p + 'N' + n++ }), N = C.build({ trip: { ...o.trip, id: 'n' }, me: o.me.id, mem: Object.fromEntries([o.me, ...o.others].map(m => [m.id, m])), exp: {}, doc: Object.fromEntries(o.docs.map(x => [x.id, x])) }); assert.deepEqual(P.score(N), [{ id: o.me.id, ok: 1, all: 1 }]); assert.equal(P.snapState(N, o.me.id, '2027-02-10', 1300).k, 'done');
});

/* ── 打賭題庫 ── */
test('打賭題庫：每一題都能直接出：題目不超過 40 字、2 到 8 個不同的選項、不重複、條件要存在', () => {
  const l = BETS.flatMap(([, q]) => q); assert.ok(l.length >= 80, String(l.length)); assert.equal(new Set(l.map(x => x[0])).size, l.length, '有重複的題目');
  for (const [q, o, k] of l) { assert.ok([...q].length <= 32 && /？$/.test(q), q); assert.ok(!o || o === 'who' || o === 'any' || Array.isArray(o) && o.length > 1 && o.length < 9 && new Set(o).size === o.length && o.every(x => [...x].length <= 24), q); assert.ok(!k || ['cold', 'car', 'budget', ...PLACES].includes(k), q + '：條件不對，永遠看不到'); }
});
test('打賭題庫：沒下雪、沒開車、沒去那種地方，就不出那些題目；有的話才出', () => {
  const all = (T, o) => new Set(P.ideas(T, BETS, o).map(x => x.q.replace(/^\d+\/\d+ /, ''))), of = k => BETS.flatMap(([, q]) => q).filter(x => x[2] === k).map(x => x[0]), none = all(make([], [], 'a', { budget: 0 })); for (const k of ['cold', 'car', 'budget', 'crane', 'spa']) { assert.ok(of(k).length, k); assert.ok(of(k).every(q => !none.has(q)), k); }
  assert.ok(none.size >= 40, '什麼條件都沒有也要夠選：' + none.size); const c = all(make(), { cold: true, car: true }); assert.ok(['cold', 'car', 'budget'].every(k => of(k).every(q => c.has(q)))); const s = all(make([['i9', 'item', { d: '2027-02-11', o: 1, txt: '川湯溫泉泡湯' }]])); assert.ok(of('spa').every(q => s.has(q))); assert.ok(of('crane').every(q => !s.has(q)));
});
test('打賭題庫：選項是旅伴的，換成大家的名字；可能沒人做到的多一個「沒有人」；只有一個人或人太多就不出', () => {
  const find = (T, k) => P.ideas(T, BETS).find(x => x.q === BETS.filter(([g]) => g !== '明天').flatMap(([, q]) => q).find(y => y[1] === k && !y[2])[0]); assert.deepEqual(find(make(), 'who').opts, ['甲', '乙', '丙']); assert.deepEqual(find(make(), 'any').opts, ['甲', '乙', '丙', '沒有人']);
  const solo = make(); solo.members = solo.members.slice(0, 1); assert.equal(find(solo, 'who'), undefined); const many = make(); many.members = Array.from({ length: 8 }, (_, i) => ({ id: 'n' + i, n: '人' + i })); assert.equal(find(many, 'who').opts.length, 8); assert.equal(find(many, 'any'), undefined, '選項最多 8 個');
});
test('打賭題庫：明天的題目寫上日期，那天開始就不能再改；最後一天沒有明天；出過的不再列，隔天又有新的', () => {
  const at = (d, docs = []) => P.ideas(make(docs), BETS, { today: d }).filter(x => x.g === '明天'); assert.ok(at('2027-02-10').length >= 5); assert.ok(at('2027-02-10').every(x => x.q.startsWith('2/11 ') && x.d === '2027-02-11')); assert.ok(at('2027-01-01').every(x => x.d === '2027-02-10'), '還沒出發：問第一天'); assert.equal(at('2027-02-12').length, 0);
  const x = at('2027-02-10')[0], used = [['bt1', 'bet', { by: 'a', ...x }]]; assert.ok(!at('2027-02-10', used).some(y => y.q === x.q)); assert.ok(at('2027-02-11', used).some(y => y.q === x.q.replace('2/11', '2/12')));
});

/* ── 旅伴泡泡 ── */
const NOW = Date.parse('2027-02-12T10:00:00+09:00'), ago = m => NOW - m * 6e4, uidAt = (p, m) => `${p}_${ago(m)}_abc`;
const buzz = (docs, at = {}, o = {}) => P.buzz(make(docs), 'a', { at, now: NOW, today: '2027-02-12', ...o });
test('泡泡：旅伴剛做的事，新的在前面；自己做的不冒', () => {
  const l = buzz([['luck:2027-02-12:b', 'luck', { d: '2027-02-12', by: 'b', rank: '大吉', line: '' }], [uidAt('w', 5), 'wish', { t: '多和平', by: 'c' }], [uidAt('w', 1), 'wish', { t: '我提的', by: 'a' }]], { 'luck:2027-02-12:b': ago(30) });
  assert.deepEqual(l.map(x => [x.by, x.t, x.go]), [['c', '想去「多和平」', 'wish'], ['b', '搖到大吉！', 'today']]);
});
test('泡泡：超過一天的、按過的不再冒；昨天的籤不算', () => {
  const w = uidAt('w', 10); assert.equal(buzz([[uidAt('w', 1500), 'wish', { t: '太久了', by: 'b' }]]).length, 0); assert.equal(buzz([[w, 'wish', { t: 'A', by: 'b' }]], {}, { seen: { [w]: 1 } }).length, 0); assert.equal(buzz([['luck:2027-02-11:b', 'luck', { d: '2027-02-11', by: 'b', rank: '吉' }]], { 'luck:2027-02-11:b': ago(5) }).length, 0);
});
test('泡泡：不會洩漏祕密任務和寫給別人的信', () => {
  assert.deepEqual(buzz([['stamp:x_q:2027-02-12:b', 'stamp', { n: '祕密', d: '2027-02-12', by: 'b' }], ['quest:2027-02-12:b', 'quest', { d: '2027-02-12', by: 'b', ok: true }], [uidAt('cap', 3), 'cap', { to: 'c', by: 'b', txt: '給你的信' }]], { 'stamp:x_q:2027-02-12:b': ago(2), 'quest:2027-02-12:b': ago(2) }), []);
});
test('泡泡：別人後來改過同一筆，還是照原本提出的時間算；帳算記帳的人，不是付錢的人', () => {
  const w = uidAt('w', 2000); assert.equal(buzz([[w, 'wish', { t: '很久前提的', by: 'b' }]], { [w]: ago(1) }).length, 0);
  const T = make([]); T.exps = [{ id: 'exp_1', name: '帝王蟹', by: 'a', created: 'b', at: new Date(ago(3)).toISOString() }, { id: 'exp_2', name: '拉麵', by: 'b', created: 'a', at: new Date(ago(2)).toISOString() }]; assert.deepEqual(P.buzz(T, 'a', { at: {}, now: NOW, today: '2027-02-12' }).map(x => [x.by, x.t, x.go]), [['b', '記了「帝王蟹」', 'money']]);
});
