// 刁鑽情境（一）：超長文字、特殊字元、各種幣別、連點、大量資料、封存
import { test, before, after } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'fs'; import os from 'os'; import path from 'path';
import { P, launch, wait, errs, PAGES, over, trip, rec } from './phone.mjs'; import { start } from './server.mjs'; import * as C from '../v2/core.js';
const PORT = 5759, URL_ = `http://localhost:${PORT}/v2/`; let S, B, A, G, jpg; const rows = async (q, a) => (await S.db.query(q, a)).rows, today = C.local(new Date()), docs = async k => (await rows('select data from trip_docs where kind=$1 and not coalesce(deleted,false)', [k])).map(r => r.data);
const LONG = '超級無敵長的名字'.repeat(12), WORD = 'Wwwwwwwwww'.repeat(12), EVIL = `<img src=x onerror="window.hacked=1">'"&\\`;
const tid = async name => (await rows('select id from trips where name=$1', [name]))[0].id;
before(async () => { S = await start(PORT); B = await launch(); A = await P.open('甲', B, URL_); jpg = path.join(os.tmpdir(), 'trip-edge.jpg'); fs.writeFileSync(jpg, await A.p.screenshot({ type: 'jpeg' })); await A.login('a@test.test'); });
after(async () => { await B?.close(); S?.close(); fs.existsSync(jpg) && fs.unlinkSync(jpg); });

test('超長文字和網頁程式碼：不會撐破畫面，也不會被執行', async () => {
  await trip(A, LONG, null, { me: WORD }); for (const n of [LONG, WORD, EVIL]) await rec(A, 9999999, n, async () => { await A.p.$$eval('dialog details', a => a.forEach(d => { d.open = true; })); await A.fill('store', n); await A.fill('note', n); });
  await A.go('wish'); for (const n of [WORD, EVIL]) { await A.tap('＋ 新增想去'); await A.fill('t', n); await A.fill('note', n); await A.ok('已儲存'); } await A.go('memoir'); await A.tap('寫日記'); await A.fill('txt', WORD + EVIL); await A.ok('已儲存'); await A.tap('貼上回憶文字'); await A.fill('txt', '## ' + WORD + '\n' + EVIL); await A.ok('已儲存');
  await A.go('todo'); await A.tap('＋ 新增一個分類'); await A.fill('title', WORD); await A.ok('已儲存'); await A.tap('＋ 新增項目'); await A.fill('t', WORD); await A.fill('s', EVIL); await A.ok('已儲存'); await A.go('plan'); await A.tap('＋ 新增行程'); await A.fill('txt', WORD); await A.fill('sub', EVIL); await A.fill('sp.name', WORD); await A.fill('sp.addr', WORD); await A.ok('行程已儲存'); await A.go('game'); await A.tap('建立第一個場次'); await A.fill('name', WORD); await A.ok('已建立'); await A.sel('[data-a=gPl]'); await A.fill('name', WORD + '二'); await A.ok('已加入');
  for (const w of [390, 320]) { await A.p.setViewport({ width: w, height: 700, isMobile: true, hasTouch: true }); for (const h of PAGES) { await A.go(h); if (h === 'money') for (const k of ['split', 'stat', 'list']) { await A.sel(`[data-k=money][data-v=${k}]`); assert.ok(await over(A) <= 0, `${w} 帳務 ${k}`); } await A.p.$$eval('#app details', a => a.forEach(d => { d.open = true; })); assert.ok(await over(A) <= 0, `${w} ${h} 超出 ${await over(A)}`); } }
  await A.p.setViewport({ width: 390, height: 844, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true }); await A.go('money'); await A.shot('60超長'); await A.sel('.exp'); assert.ok(await over(A) <= 1); await A.sel('[data-a=close]'); await A.go('memoir'); await A.tap('海報'); await A.p.waitForSelector('dialog img.full'); await A.shot('61超長海報'); await A.sel('[data-a=close]'); await A.tap('PDF'); await wait(300); assert.equal(await A.p.evaluate(() => window.hacked), undefined); assert.deepEqual(errs, []);
});
test('韓元和台幣旅程：小數、大金額、每一頁都正常', async () => {
  await trip(A, '首爾', '韓元'); await rec(A, 1234567, '烤肉'); await rec(A, '15500.5', '咖啡'); await A.synced(); const e = await rows(`select amount,amount_twd from expenses where currency='KRW' order by amount`); assert.equal(+e[1].amount_twd, Math.round(1234567 * .023)); for (const h of PAGES) { await A.go(h); assert.doesNotMatch(await A.app(), /undefined|NaN/); } await A.go('conv'); await A.shot('62韓元換算');
  await trip(A, '花蓮', '台幣'); await rec(A, 250, '便當'); await A.synced(); for (const h of PAGES) { await A.go(h); assert.doesNotMatch(await A.app(), /undefined|NaN|¥/); } await A.go('money'); await A.see('NT$250');
});
test('連點兩下儲存只會存一筆', async () => {
  await A.tap('記帳', 'nav button'); await A.fill('amt', 88); await A.fill('name', '連點'); await A.p.$eval('.foot .main', e => { e.click(); e.click(); e.click(); }); await A.see('已儲存'); await A.synced(); assert.equal((await rows(`select id from expenses where name='連點'`)).length, 1);
});
test('大量資料：一千二百筆帳、一年的行程，開啟和切頁都不卡', async () => {
  await trip(A, '環島', '台幣', { e: C.addDay(today, 365) }); const id = await tid('環島'), [m] = await rows('select id from members where trip_id=$1', [id]);
  await rows(`insert into expenses(id,trip_id,name,amount,amount_twd,currency,date,cat,pay,payer_id,split_mode,participants,created_by) select 'b'||g,$1,'第'||g||'筆',g,g,'TWD',(current_date+(g%300)),'餐飲','現金',$2,'equal',$3,$2 from generate_series(1,1200) g`, [id, m.id, JSON.stringify({ [m.id]: true })]); await A.sync(); await A.go('money'); await A.see('共 1200 筆'); const n = 1200 * 1201 / 2; await A.see('NT$' + n.toLocaleString());
  const ms = await A.p.evaluate(async () => { const o = {}; for (const h of ['today', 'plan', 'money', 'more', 'memoir', 'find']) { const t = performance.now(); location.hash = h; await new Promise(r => requestAnimationFrame(() => setTimeout(r))); o[h] = Math.round(performance.now() - t); } return o; }); console.log('切頁毫秒', JSON.stringify(ms)); assert.ok(Math.max(...Object.values(ms)) < 700, JSON.stringify(ms));
});
test('封存旅程：每一頁都沒有會改資料的按鈕，記帳會說明', async () => {
  await A.go('info'); await A.tap('封存旅程'); await A.ok('旅程已封存'); for (const h of PAGES.filter(h => !['trips', 'pack', 'ticket', 'look', 'info'].includes(h))) { await A.go(h); const b = await A.p.$$eval('#app [data-a]', a => a.map(e => e.dataset.a)); for (const x of ['item', 'wish', 'vote', 'diary', 'memo', 'todo', 'todog', 'jp', 'sos', 'local', 'fund', 'settle', 'settleNew', 'gNew', 'round', 'cover', 'dayEdit', 'flight', 'hotel', 'addFrom', 'sort']) assert.ok(!b.includes(x), `${h} 還有 ${x}`); } await A.go('today'); await A.tap('記帳', 'nav button'); await A.see('已封存');
});
test('整個過程沒有程式錯誤', () => assert.deepEqual(errs, []));
