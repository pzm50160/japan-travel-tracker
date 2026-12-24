// 兩個人同時改「同一筆」：各改各的欄位都要留下。後端是真的資料庫，時間點刻意撞在一起
import { test, before, after } from 'node:test'; import assert from 'node:assert/strict';
import { P, launch, wait, errs, trip } from './phone.mjs'; import { start } from './server.mjs';
const PORT = 6199, URL_ = `http://localhost:${PORT}/v2/`; let S, B, A, G;
const rows = async (q, a) => (await S.db.query(q, a)).rows, doc = async txt => (await rows(`select data from trip_docs where data->>'txt'=$1`, [txt]))[0].data;
const open = async (p, txt) => { await p.go('plan'); await p.p.$eval(`[aria-label$="修改 ${txt}"]`, e => e.click()); await wait(150); };
const pull = async p => { await p.p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await wait(700); };   // 視窗開著時，背景照樣會同步
before(async () => {
  S = await start(PORT); B = await launch(); A = await P.open('甲', B, URL_); await A.login('a@test.test'); await trip(A, '合併之旅', '日圓');
  await A.go('plan'); await A.tap('新增行程'); await A.fill('t', '16:30'); await A.fill('txt', '看夕陽'); await A.ok('行程已儲存'); await A.synced();
  const code = (await rows('select invite_code from trips'))[0].invite_code; G = await P.open('乙', B, URL_); await G.see('免註冊'); await G.tap('免註冊，用邀請碼加入'); await G.see('邀請碼'); await wait(600); await G.fill('code', code); await G.ok('你是哪一位'); await G.tap('都不是，新增我'); await G.fill('name', '小美'); await G.ok('已加入'); await G.synced();
});
after(async () => { await B?.close(); S?.close(); });

test('兩人都開著同一個行程的視窗，一人改時間、一人寫備註：都留下', async () => {
  await open(A, '看夕陽'); await open(G, '看夕陽'); await G.fill('t', '15:50'); await G.ok('行程已儲存'); await G.synced(); await A.fill('sub', '帶外套'); await A.ok('行程已儲存'); await A.synced();
  const d = await doc('看夕陽'); assert.equal(d.t, '15:50'); assert.equal(d.sub, '帶外套'); await G.sync(); await G.go('plan'); for (const p of [A, G]) { await p.see('15:50'); await p.see('帶外套'); }
});
test('視窗開著時已經收到對方的修改，按儲存也不會把舊內容寫回去；復原只復原自己的', async () => {
  await open(A, '看夕陽'); await open(G, '看夕陽'); await G.fill('t', '14:20'); await G.ok('行程已儲存'); await G.synced(); await pull(A); await A.fill('sub', '帶相機'); await A.ok('行程已儲存'); await A.synced();
  let d = await doc('看夕陽'); assert.equal(d.t, '14:20'); assert.equal(d.sub, '帶相機'); await A.tap('復原'); await A.see('已復原'); await A.synced(); d = await doc('看夕陽'); assert.equal(d.t, '14:20'); assert.equal(d.sub, '帶外套');
});
test('送出的瞬間剛好被別人搶先改：會重新合併，不會蓋掉', async () => {
  let n = 0; S.hook = async (m, p) => { if (n || !p.endsWith('/trip_docs') || m === 'GET') return; n++; await S.db.exec(`update trip_docs set data = data || '{"t":"13:10"}' where data->>'txt'='看夕陽'`); };
  await open(A, '看夕陽'); await A.fill('sub', '搶先測試'); await A.ok('行程已儲存'); await A.synced(); S.hook = null; assert.equal(n, 1); const d = await doc('看夕陽'); assert.equal(d.t, '13:10'); assert.equal(d.sub, '搶先測試');
});
test('斷網時改的行程，連線後補傳也不會蓋掉旅伴這段時間改的', async () => {
  S.down = true; await open(A, '看夕陽'); await A.fill('sub', '離線寫的'); await A.ok('行程已儲存'); await S.db.exec(`update trip_docs set data = data || '{"t":"12:00"}' where data->>'txt'='看夕陽'`); S.down = false; await A.sync(); const d = await doc('看夕陽'); assert.equal(d.t, '12:00'); assert.equal(d.sub, '離線寫的');
});
test('同一個帳號兩支手機改同一筆帳：各改各的欄位都留下，沒動時間就不會重新排序', async () => {
  await A.tap('記帳', 'nav button'); await A.fill('amt', 1000); await A.fill('name', '拉麵'); await A.ok('已儲存'); await A.synced(); await A.go('money'); await A.tap('拉麵', '.exp'); const o = (await rows(`select sort_order from expenses`))[0].sort_order;
  await S.db.exec(`update expenses set store='一蘭', time_min=60`); await pull(A); await A.fill('note', '好吃'); await A.ok('已儲存'); await A.synced(); const [e] = await rows('select * from expenses'); assert.equal(e.store, '一蘭'); assert.equal(e.notes, '好吃'); assert.equal(e.time_min, 60); assert.equal(e.sort_order, o); assert.equal(+e.amount, 1000);
});
test('整個過程沒有程式錯誤', () => assert.deepEqual(errs, []));
