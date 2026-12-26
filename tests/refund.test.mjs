// 退稅清單：一張收據一筆。期限、下一步、什麼時候提醒、收到的錢怎麼退給大家
import { test } from 'node:test'; import assert from 'node:assert/strict'; import * as R from '../v2/refund.js'; import * as C from '../v2/core.js'; import * as BK from '../v2/backup.js'; import * as PL from '../v2/play.js';
const X_FUND = 'fund', by = a => Object.fromEntries(a.map(x => [x.id, x])), row = (id, amount, x = {}) => ({ id, name: id, amount, amount_original: amount, amount_twd: Math.round(amount * .2), rate: .2, currency: 'JPY', date: '2027-02-22', cat: '藥品', pay: '現金', store: '札幌藥妝', payer_id: 'a', split_mode: 'equal', participants: { a: true, b: true, c: true }, created_by: 'a', created_at: '', ...x });
const T = (tax = [], exp = [], trip = {}) => C.build({ me: 'a', trip: { id: 't', name: '道東', start_date: '2027-02-11', end_date: '2027-02-24', currency: 'JPY', rate: .2, ...trip }, mem: by([['a', '甲'], ['b', '乙'], ['c', '丙']].map(([id, name]) => ({ id, name }))), exp: by(exp), doc: by(tax.map((x, i) => ({ id: 'tax_' + (x.id || i), kind: 'tax', data: { d: '2027-02-22', shop: '札幌藥妝', amt: 11000, who: 'a', firm: 'jtr', exp: [], ...x, id: undefined } }))) });
const st = (x, today = '2027-02-22') => { const t = T([x]); return R.status(t, t.tax[0], today); }, nag = (l, today, me = 'a') => R.nag(T(l), me, today);

test('只有新制之後的日本旅程才需要：去韓國、改制以前的都不出現', () => { assert.equal(R.on(T()), true); assert.equal(R.on(T([], [], { currency: 'KRW' })), false); assert.equal(R.on(T([], [], { start_date: '2026-05-01', end_date: '2026-05-05' })), false); assert.equal(R.on(T([], [], { start_date: '2026-10-30', end_date: '2026-11-03' })), true); });
test('哪些花費可以加：車票、住宿、門票是在日本用掉的服務，不能退；退款的負數、改制前買的也不行', () => { const t = T([], [row('ok', 6000), row('車', 6000, { cat: '交通' }), row('房', 6000, { cat: '住宿' }), row('票', 6000, { cat: '門票' }), row('退', -500), row('舊', 6000, { date: '2026-10-31' })]); assert.deepEqual(t.exps.filter(e => R.can(t, e)).map(e => e.id), ['ok']); });
test('從花費帶入：掃描的收據拆成好幾筆時，要合成同一張，金額加回來', () => {
  const p = { photo_url: 'https://x/1.jpg' }, t = T([], [row('e1', 6000, p), row('e2', 5000, { ...p, participants: { b: true } }), row('e3', 900, { photo_url: 'https://x/2.jpg' })]), d = R.from(t, t.exps.find(e => e.id === 'e1'));
  assert.deepEqual([d.shop, d.d, d.amt, d.who, [...d.exp].sort()], ['札幌藥妝', '2027-02-22', 11000, 'a', ['e1', 'e2']]); const n = T([], [row('e1', 100), row('e2', 200)]); assert.deepEqual(R.from(n, n.exps[0]).exp.length, 1, '沒有收據照片的，不能猜是同一張');
  const f = T([], [row('e1', 100, { payer_id: X_FUND })]); assert.equal(R.from(f, f.exps[0]).who, 'a', '公費付的沒有護照，先帶自己');
});
test('登錄期限照各家規定：PIE VAT 當天在店裡、Global Blue 看離開日本那天，其他看購買日', () => { const due = firm => R.due(T(), { d: '2027-02-22', firm }); assert.equal(due('pie'), '2027-02-22'); assert.equal(due('gb'), '2027-03-17'); assert.equal(due('jtr'), '2027-08-21'); assert.equal(due('jpr'), '2027-09-09'); assert.equal(due('etc'), ''); assert.equal(due(''), ''); });
test('下一步：登錄 → 刷護照 → 等錢 → 收到；沒做到的要說清楚', () => {
  assert.equal(st({}).k, 'reg'); assert.match(st({}).t, /還沒登錄/); assert.equal(st({ firm: 'pie' }).k, 'reg'); assert.match(st({ firm: 'pie' }).t, /離開店/); assert.equal(st({ firm: 'pie' }, '2027-02-23').k, 'late'); assert.equal(st({ reg: 1 }).k, 'cus'); assert.equal(st({ reg: 1, cus: 1 }).k, 'wait'); assert.equal(st({ reg: 1, cus: 1, got: 900 }).k, 'got'); assert.equal(st({ off: 1 }).k, 'off');
  assert.equal(st({ cus: 1 }, '2027-02-25').k, 'reg', '機場刷過了，回台灣再登錄還來得及'); assert.equal(st({ reg: 1 }, '2027-02-25').k, 'miss', '回國了還沒有刷護照的紀錄'); assert.equal(st({ firm: '' }).k, 'reg');
});
test('沒到門檻要提醒：同一人、同一家、同一天加起來算；不同人的護照不能加在一起', () => {
  const low = l => { const t = T(l); return R.low(t, t.tax[0]); }; assert.equal(low([{ amt: 3000 }]), 3000); assert.equal(low([{ amt: 3000 }, { amt: 3000 }]), 0); assert.equal(low([{ amt: 3000 }, { amt: 3000, who: 'b' }]), 3000); assert.equal(low([{ amt: 3000 }, { amt: 3000, d: '2027-02-23' }]), 3000); assert.equal(low([{ amt: 5400 }]), 0, '食品稅 8%，含稅 5,400 就到了'); assert.equal(low([{ amt: 0 }]), 0, '沒填金額不亂說');
});
test('PIE VAT：買的那天就要提醒，只提醒護照本人；登錄好就不提醒', () => { assert.deepEqual(nag([{ firm: 'pie' }], '2027-02-22').map(x => x.k), ['shop']); assert.deepEqual(nag([{ firm: 'pie' }], '2027-02-22', 'b'), []); assert.deepEqual(nag([{ firm: 'pie', reg: 1 }], '2027-02-22'), []); assert.deepEqual(nag([{ firm: 'pie' }], '2027-02-21'), []); });
test('回國前一天和當天提醒全部的人：先刷護照再託運，每個人要帶哪幾張；全部刷好就不出現', () => {
  const l = [{ reg: 1 }, { shop: '北一硝子', who: 'b' }, { shop: '音樂盒堂', who: 'b' }, { shop: '退不了', off: 1 }, { shop: '刷過了', cus: 1, reg: 1 }], a = nag(l, '2027-02-24', 'c')[0]; assert.equal(a.k, 'air'); assert.equal(a.eve, false); assert.deepEqual(a.who.map(x => [x.id, x.l.map(y => y.shop)]), [['a', ['札幌藥妝']], ['b', ['北一硝子', '音樂盒堂']]]);
  assert.equal(nag(l, '2027-02-23')[0].eve, true); assert.ok(!nag(l, '2027-02-22').some(x => x.k === 'air')); assert.ok(!nag([{ reg: 1, cus: 1 }], '2027-02-24').some(x => x.k === 'air'));
});
test('回國後馬上提醒還沒登錄的和還沒收到的錢，只提醒護照本人', () => {
  const g = [{ firm: 'gb', cus: 1 }]; assert.deepEqual(nag(g, '2027-02-24').map(x => x.k), []); assert.deepEqual(nag(g, '2027-02-25').map(x => [x.k, x.d]), [['due', '2027-03-17']]); assert.deepEqual(nag(g, '2027-02-25', 'b'), []); assert.deepEqual(nag([{ firm: 'jtr', cus: 1 }, ...g], '2027-03-01').map(x => [x.k, x.d, x.l.length]), [['due', '2027-03-17', 2]], '好幾家時寫最近的期限'); assert.deepEqual(nag(g, '2027-03-18').map(x => x.k), [], '過期了再催也沒用');
  const w = [{ reg: 1, cus: 1 }]; assert.deepEqual(nag(w, '2027-03-01').map(x => x.k), ['wait']); assert.deepEqual(nag(w, '2027-03-01', 'b'), []); assert.deepEqual(nag(w, '2027-02-24'), [], '還沒回國不用催');
});
test('收到的錢照原本的分攤退回去：平分的退給三個人，拿到錢的人要還給大家', () => {
  const t = T([{ exp: ['e1'], who: 'b' }], [row('e1', 9900)]), e = R.back(t, t.tax[0], { got: 900, pay: '現金', date: '2027-02-24', me: 'a', id: 'x' }); assert.deepEqual([e.amt, e.by, e.mode, [...e.parts].sort(), e.date, e.cat, e.pay], [-900, 'b', 'equal', ['a', 'b', 'c'], '2027-02-24', '藥品', '現金']);
  const n0 = C.nets(t), n1 = C.nets({ ...t, exps: [...t.exps, e] }), f = k => Math.round(n1[k] - n0[k]); assert.deepEqual(['a', 'b', 'c'].map(f), [60, -120, 60], '900 日圓是 180 元，每人 60；乙手上多了 180，所以要拿出 120');
});
test('一張收據各買各的：照每個人買多少比例退，加起來剛好等於收到的錢', () => {
  const t = T([{ exp: ['e1', 'e2'] }], [row('e1', 6000, { participants: { a: true, b: true } }), row('e2', 4000, { split_mode: 'custom', participants: { b: 4000 } })]), e = R.back(t, t.tax[0], { got: 1001, me: 'a', id: 'x', date: '2027-02-24' }); assert.equal(e.mode, 'custom'); assert.deepEqual(e.custom, { a: 300, b: 701 }); assert.equal(e.amt, -1001); assert.ok(!('c' in e.custom), '沒買的人不能分到');
});
test('沒連到花費、花費被刪了：算護照本人的，不影響別人的帳', () => { const t = T([{ exp: ['不見了'], who: 'b' }]), e = R.back(t, t.tax[0], { got: 500, me: 'a', id: 'x', date: '2027-02-24' }); assert.deepEqual([e.mode, e.parts, e.by], ['own', ['b'], 'b']); const n = C.nets({ ...t, exps: [e] }); assert.ok(Object.values(n).every(v => Math.abs(v) < 1e-6)); });
test('備份還原後，收據和花費的連結不能斷，不然收到的錢會退錯人', () => {
  const src = T([{ exp: ['e1'], got: 900, back: 'e9', who: 'b' }], [row('e1', 9900), row('e9', -900, { payer_id: 'b' })]), f = JSON.parse(JSON.stringify(BK.make(src))); let n = 0; const r = BK.open(f, { me: 'a', user: 'u', uid: p => p + '_n' + n++ }); const x = r.docs.find(d => d.kind === 'tax').data, id = nm => r.exps.find(e => e.name === nm).id;
  assert.deepEqual([x.exp, x.back], [[id('e1')], id('e9')]); assert.ok(!r.exps.some(e => ['e1', 'e9'].includes(e.id)), '編號還是要換新的'); assert.equal(x.who, r.others.find(m => m.name === '乙').id);
});
test('複製旅程不能把上一趟的退稅帶過去', () => { assert.ok(!C.copyDocs(T([{}]), '2028-01-01', '2028-01-14').some(d => d.kind === 'tax')); });
test('回憶錄寫「收到退稅」，不是「付了負的錢」', () => { const t = T([{ exp: ['e1'], who: 'b' }], [row('e1', 9900)]); t.exps.push(R.back(t, t.tax[0], { got: 900, date: '2027-02-24', me: 'a', id: 'x' })); const r = PL.daybook(t, 'a', '2027-02-25', 0).find(x => x.d === '2027-02-24').rows.map(x => x.x); assert.deepEqual(r, ['乙收到退稅：札幌藥妝 NT$180']); });
test('有東西吃掉用掉：那張不能退，也不能提醒去刷；但回國當天要先跟海關說，不能直接刷機器', () => {
  assert.equal(st({ used: 1 }).k, 'used'); assert.equal(st({ used: 1, got: 5 }).k, 'got'); assert.equal(st({ used: 1 }, '2027-03-01').k, 'used', '回國後不用再催'); const l = [{ reg: 1 }, { shop: '餅乾店', used: 1 }, { shop: '藥妝', who: 'b', used: 1 }], a = nag(l, '2027-02-24', 'c')[0]; assert.deepEqual(a.who.map(w => [w.id, w.l.map(x => x.shop), w.used.map(x => x.shop)]), [['a', ['札幌藥妝'], ['餅乾店']], ['b', [], ['藥妝']]]); assert.ok(!nag([{ used: 1, cus: 1 }], '2027-02-24').some(x => x.k === 'air'), '跟海關說過就不再提醒'); assert.deepEqual(nag(l, '2027-03-01').map(x => x.k), []);
});
test('大概能拿回多少：稅是含稅價裡面的 10%（食品 8%），再看哪家公司通常扣多少；不知道哪家就只算稅', () => {
  assert.equal(R.tax(11000), 1000); assert.equal(R.tax(10800, 8), 800); const e = R.guess(11000, 'jtr'); assert.equal(e[1], 1000); assert.ok(e[0] >= 800 && e[0] < 1000); for (const f of ['pie', 'gb', 'jpr']) { const [a, b] = R.guess(11000, f); assert.ok(a < b && b < 1000 && a > 0, f); } assert.equal(R.guess(11000, ''), null); assert.equal(R.guess(11000, 'etc'), null); assert.equal(R.guess(0, 'jtr'), null);
});
