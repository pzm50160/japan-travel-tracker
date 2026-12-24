// 離線同步測試：驗「斷網時記的帳一定不會不見」。
import test from 'node:test'; import assert from 'node:assert/strict';
import { Sync } from '../v2/sync.js'; import * as C from '../v2/core.js';
const trip = { id: 't', name: '旅程', start_date: '2027-02-10', end_date: '2027-02-12', rate: .2, budget: 1, currency: 'JPY' };
const store = (m = new Map()) => ({ m, get: async k => structuredClone(m.get(k)), put: async (k, v) => { m.set(k, structuredClone(v)); }, del: async k => { m.delete(k); }, keys: async () => [...m.keys()] });
function server() {
  const b = { trip, me: 'a', mem: { a: { id: 'a', name: '甲' } }, exp: {}, doc: {} };
  return { b, down: false, reject: null, log: [], async run(op) { if (this.down) return { net: true }; if (this.reject?.(op)) return { err: '沒有權限' }; if (op.t === 'exp' && op.a === 'upd' && !b.exp[op.id]) return { gone: true }; this.log.push(op.id); C.applyOp(b, op); return { ok: true }; },
    async pull() { if (this.down) return { net: true }; return { bundle: structuredClone(b) }; } };
}
const add = (T, id, amt = 100) => T.exps.push(C.priced({ id, name: id, amt, cur: 'JPY', rate: .2, date: '2027-02-10', by: 'a', parts: ['a'], mode: 'equal', cat: '餐飲', pay: '現金', store: '', note: '', ord: 1, created: 'a' }));
async function start(srv, st) { const s = new Sync({ api: srv, store: st, onChange() {} }); await s.init(); await s.open('t'); return s; }

test('斷網記帳：畫面看得到、關掉重開還在、連線後送出一次', async () => {
  const srv = server(), st = store(); let s = await start(srv, st); srv.down = true;
  const T = s.model(); add(T, 'e1'); await s.commit(T); await s.sync();
  assert.equal(s.model().exps.length, 1); assert.equal(s.pending(), 1); assert.equal(s.online, false);
  s = await start(srv, st); assert.equal(s.model().exps.length, 1, '重開後還在');
  srv.down = false; await s.sync(); assert.equal(s.pending(), 0); assert.ok(srv.b.exp.e1); await s.sync(); assert.deepEqual(srv.log, ['e1']);
});
test('切回 App 時斷網，帳目不會清空', async () => { const srv = server(); C.applyOp(srv.b, { t: 'exp', a: 'ins', id: 'e1', row: { id: 'e1', amount: 1, date: '2027-02-10' } }); const s = await start(srv, store()); srv.down = true; await s.sync(); assert.equal(s.model().exps.length, 1); });
test('有東西還沒送出時收到別人的更新，兩邊都要在', async () => {
  const srv = server(), s = await start(srv, store()); const run = srv.run; srv.run = async () => ({ net: true });
  const T = s.model(); add(T, '我的'); await s.commit(T); srv.b.exp['別人的'] = { id: '別人的', amount: 5, date: '2027-02-10' }; await s.sync();
  assert.deepEqual(s.model().exps.map(e => e.id).sort(), ['別人的', '我的'].sort()); srv.run = run; await s.sync(); assert.equal(Object.keys(srv.b.exp).length, 2);
});
test('被資料庫拒絕的要明確列出來，不能默默當成功，也不能卡住後面的', async () => {
  const srv = server(), s = await start(srv, store()); srv.reject = o => o.id === '壞';
  let T = s.model(); add(T, '壞'); await s.commit(T); T = s.model(); add(T, '好'); await s.commit(T); await s.sync();
  assert.ok(srv.b.exp['好']); assert.equal(s.failed.length, 1); assert.equal(s.failed[0].err, '沒有權限');
  srv.reject = null; await s.retry(); assert.ok(srv.b.exp['壞']); assert.equal(s.failed.length, 0);
});
test('改了一筆已被別人刪掉的帳，會說明而不是復活', async () => {
  const srv = server(), s = await start(srv, store()); let T = s.model(); add(T, 'e1'); await s.commit(T); await s.sync();
  delete srv.b.exp.e1; T = s.model(); T.exps[0].note = 'x'; await s.commit(T); await s.sync(); assert.equal(s.model().exps.length, 0); assert.match(s.failed[0].err, /刪除/);
});
test('離線新增又馬上復原，不留痕跡', async () => {
  const srv = server(), s = await start(srv, store()); srv.down = true; const T = s.model(); add(T, 'e1'); const undo = await s.commit(T); await undo(); srv.down = false; await s.sync(); assert.deepEqual(srv.b.exp, {}); assert.equal(s.model().exps.length, 0);
});
test('兩個分頁同時離線記帳，兩筆都會送出', async () => {
  const srv = server(), st = store(), a = await start(srv, st), b = await start(srv, st); srv.down = true;
  for (const [s, id] of [[a, 'e1'], [b, 'e2']]) { const T = s.model(); add(T, id); await s.commit(T); } srv.down = false; await a.sync(); assert.deepEqual(Object.keys(srv.b.exp).sort(), ['e1', 'e2']);
});
test('存進手機失敗時要丟出錯誤，不能說已儲存', async () => {
  const st = store(), s = await start(server(), st); st.put = async () => { throw new Error('空間不足'); }; const T = s.model(); add(T, 'e1'); await assert.rejects(s.commit(T), /空間不足/); assert.equal(s.model().exps.length, 0);
});
test('換到別的旅程後才按復原，還是復原原本那趟，不會寫進現在這趟', async () => {
  const srv = server(), s = await start(srv, store()), T = s.model(), sent = []; add(T, 'e1'); const undo = await s.commit(T); await s.sync();
  const run = srv.run; srv.run = function (op) { sent.push([op.trip, op.a, op.id]); return run.call(this, op); }; s.id = '別趟'; await undo(); await s.sync(); assert.deepEqual(sent, [['t', 'del', 'e1']]);
});
test('旅伴新增的花費會通知，自己記的不會', async () => {
  const srv = server(), s = await start(srv, store()), got = []; s.onNews = a => got.push(...a.map(e => e.id));
  const T = s.model(); add(T, 'mine'); await s.commit(T); await s.sync(); assert.deepEqual(got, []);
  srv.b.exp.other = { ...srv.b.exp.mine, id: 'other', created_by: 'b' }; await s.sync(); await s.sync(); assert.deepEqual(got, ['other']);
});
test('編輯視窗開著時旅伴改了同一筆：存檔只送自己改的欄位，也只復原自己的', async () => {
  const srv = server(); srv.b.doc.i = { id: 'i', kind: 'item', data: { d: '2027-02-10', o: 1, t: '16:30', txt: '看夕陽' }, deleted: false }; const s = await start(srv, store()), seen = s.view();   // 打開視窗時看到的內容
  srv.b.doc.i = { ...srv.b.doc.i, data: { ...srv.b.doc.i.data, t: '15:50' } }; await s.sync(); assert.equal(s.model().days[0].items[0].t, '15:50');
  const T = C.build(seen); T.days[0].items[0].sub = '帶外套'; const undo = await s.commit(T, seen); await s.sync(); assert.deepEqual([srv.b.doc.i.data.t, srv.b.doc.i.data.sub], ['15:50', '帶外套']); await undo(); await s.sync(); assert.deepEqual([srv.b.doc.i.data.t, srv.b.doc.i.data.sub], ['15:50', undefined]);
});
