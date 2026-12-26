// 存成 PDF：照片多或網路慢時，要等每張都放進去才列印；讀不到的要講清楚，不能悄悄漏掉
import { test, before, after } from 'node:test'; import assert from 'node:assert/strict'; import { P, launch, wait, errs } from './phone.mjs'; import { start } from './server.mjs'; import * as C from '../v2/core.js';
const PORT = 6131, today = C.local(new Date()), q = (s, a) => S.db.query(s, a), url = n => `http://localhost:${PORT}/storage/v1/object/public/travel-images/receipts/${n}.jpg`; let S, B, A;
const printed = () => A.p.evaluate(() => window.pr), inPdf = () => A.p.evaluate(() => [...document.querySelector('#print').shadowRoot.querySelectorAll('img')].map(i => [i.alt, i.complete ? i.naturalWidth : 0]));
before(async () => {
  S = await start(PORT); B = await launch(); const g = await B.newPage(); await g.setViewport({ width: 1568, height: 1176 }); await g.setContent('<body style="background:linear-gradient(#79a,#fed)">'); const buf = Buffer.from(await g.screenshot({ type: 'jpeg' })); await g.close();
  for (const n of ['fast', 'slow']) S.files.set(`travel-images/receipts/${n}.jpg`, buf);   // gone 這張故意不存在
  await q(`insert into trips(id,name,start_date,end_date,rate,currency,invite_code) values('t1','照片測試',$1,$1,.2,'JPY','PDFZZZ')`, [today]); await q(`insert into members(id,trip_id,name,emoji) values('m1','t1','阿明','😎')`); await q(`insert into user_trips(user_id,trip_id,member_id,role) values($1,'t1','m1','owner')`, [S.a.id]);
  await q(`insert into trip_docs(trip_id,id,kind,data) values('t1','dy1','diary',$1)`, [JSON.stringify({ d: today, by: 'm1', txt: '好多照片', ph: ['fast', 'slow', 'gone'].map(url) })]);
  A = await P.open('甲', B, `http://localhost:${PORT}/v2/`); await A.login('a@test.test'); await A.tap('照片測試'); await A.synced(); await A.go('memoir');
  await A.p.evaluate(() => { window.pr = 0; window.print = () => { window.pr++; }; });
});
after(async () => { await B?.close(); S?.close(); });

test('照片還沒放完就關掉視窗，不會跳出列印畫面', async () => {
  S.pic = f => f.includes('slow') ? wait(3000) : null; await A.tap('PDF'); await A.see('正在放進照片'); await A.sel('[data-a=close]'); await wait(4000); assert.equal(await printed(), 0);
});
test('有一張要等 9 秒：等它放好才列印，不會漏掉；讀不到的那張會先說', async () => {
  await A.p.evaluate(async () => { for (const k of await caches.keys()) { const c = await caches.open(k); for (const r of await c.keys()) if (r.url.includes('/storage/')) await c.delete(r); } });
  S.pic = f => f.includes('slow') ? wait(9000) : null; await A.tap('PDF'); await A.see('正在放進照片'); await wait(8300); assert.equal(await printed(), 0, '照片沒放完就列印了'); assert.match(await A.text(), /正在放進照片 \d \/ 3/);
  await A.see('有 1 張照片讀不到', 6000); await A.shot('pdf'); assert.equal(await printed(), 0); await A.tap('打開列印畫面'); assert.equal(await printed(), 1);
  const l = await inPdf(); assert.equal(l.length, 2); assert.ok(l.every(x => x[1] > 0), JSON.stringify(l)); assert.ok(l.every(x => x[1] <= 800), '三欄的小圖要縮小，手機記憶體才夠');
  await A.sel('[data-a=close]');
});
test('照片很快就放好時，直接打開列印畫面，不用多按一次', async () => {
  S.pic = null; S.files.set('travel-images/receipts/gone.jpg', S.files.get('travel-images/receipts/fast.jpg')); await A.tap('PDF'); await A.p.waitForFunction(() => window.pr === 2, { timeout: 5000 }); assert.equal((await inPdf()).length, 3); assert.equal(await A.p.$eval('#dlg', e => e.open), false); assert.deepEqual(errs, []);
});
