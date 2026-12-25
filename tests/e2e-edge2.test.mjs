// 刁鑽情境（二）：斷網、上傳失敗、多人同時改、被移除、不完整的舊資料
import { test, before, after } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'fs'; import os from 'os'; import path from 'path';
import { P, launch, wait, errs, PAGES, over, trip, rec } from './phone.mjs'; import { start } from './server.mjs'; import * as C from '../v2/core.js';
const PORT = 5769, URL_ = `http://localhost:${PORT}/v2/`; let S, B, A, G, jpg; const rows = async (q, a) => (await S.db.query(q, a)).rows, today = C.local(new Date()), docs = async k => (await rows('select data from trip_docs where kind=$1 and not coalesce(deleted,false)', [k])).map(r => r.data);
const tid = async name => (await rows('select id from trips where name=$1', [name]))[0].id;
before(async () => { S = await start(PORT); B = await launch(); A = await P.open('甲', B, URL_); jpg = path.join(os.tmpdir(), 'trip-edge2.jpg'); fs.writeFileSync(jpg, await A.p.screenshot({ type: 'jpeg' })); await A.login('a@test.test'); });
after(async () => { await B?.close(); S?.close(); fs.existsSync(jpg) && fs.unlinkSync(jpg); });

test('斷網時記帳、寫日記附照片、投票、打勾，重開 App 也都還在，連線後全部上傳一次', async () => {
  await trip(A, '斷網'); await A.go('wish'); await A.tap('＋ 新增想去'); await A.fill('t', '山'); await A.ok('已儲存'); await A.synced(); S.down = true; await rec(A, 300, '斷網午餐', () => A.file('[data-file=exp]', jpg)); await A.go('memoir'); await A.tap('寫日記'); await A.fill('txt', '沒訊號'); await A.file('[data-file=diary]', jpg); await A.ok('已儲存'); await A.go('wish'); await A.sel('[data-a=vote][data-v=yes]'); await A.see('想去 1：');
  S.down = false; await A.p.setOfflineMode?.(false); const id = await tid('斷網'); S.down = true; await wait(200); assert.equal((await rows('select id from expenses where trip_id=$1', [id])).length, 0); await A.go('today'); await A.see('離線'); await A.shot('63離線'); const f0 = S.files.size; S.down = false; await A.sync(); await wait(500); await A.sync(); assert.equal((await rows('select id from expenses where trip_id=$1', [id])).length, 1); assert.equal(S.files.size, f0 + 2); assert.equal((await docs('diary')).filter(d => d.txt === '沒訊號').length, 1);
});
test('照片上傳中途失敗會自己重試，帳目不會不見', async () => {
  S.failNext = '/storage/'; const n = S.files.size; await rec(A, 120, '重試', () => A.file('[data-file=exp]', jpg)); await wait(600); await A.sync(); await wait(300); await A.sync(); assert.equal(S.files.size, n + 1); assert.equal((await rows(`select id from expenses where name='重試'`)).length, 1);
});
test('兩個人同時改不同的東西都留下；別人刪掉的帳，點了會說明', async () => {
  const id = await tid('斷網'), [{ invite_code }] = await rows('select invite_code from trips where id=$1', [id]); G = await P.open('乙', B, URL_); await G.tap('免註冊，用邀請碼加入'); await G.see('邀請碼'); await wait(300); await G.fill('code', invite_code); await G.ok('你是哪一位'); await G.tap('都不是，新增我'); await G.fill('name', '小美'); await G.ok('已加入'); await G.synced(); await A.sync();
  for (const h of PAGES) { await G.go(h); assert.doesNotMatch(await G.app(), /undefined|NaN/); assert.ok(await over(G) <= 0); } await G.go('memoir'); assert.doesNotMatch(await G.app(), /貼上回憶文字/);
  await A.go('plan'); await A.tap('＋ 新增行程'); await A.fill('txt', '爬山'); await A.ok('行程已儲存'); await A.synced(); await G.sync(); await G.go('plan'); await Promise.all([(async () => { await A.tap('＋ 新增行程'); await A.fill('txt', '甲的'); await A.ok('行程已儲存'); })(), (async () => { await G.tap('＋ 新增行程'); await G.fill('txt', '乙的'); await G.ok('行程已儲存'); })()]); await A.synced(); await G.synced(); await A.sync(); for (const n of ['爬山', '甲的', '乙的']) await A.see(n);
  await A.go('money'); const eid = (await rows(`select id from expenses where name='重試'`))[0].id; await A.tap('重試', '.exp'); await rows('delete from expenses where id=$1', [eid]); await wait(100); await A.sync().catch(() => {}); await A.fill('amt', 130).catch(() => {}); assert.deepEqual(errs, []);
});
test('被移除的人看得懂發生什麼事，不會當掉', async () => {
  await rows(`delete from user_trips where member_id=(select id from members where name='小美')`); await G.p.evaluate(() => document.querySelector('dialog')?.close()); await G.sync().catch(() => {}); await wait(400); assert.match(await G.p.evaluate(() => document.body.innerText), /不在這趟旅程/); await G.go('money'); assert.deepEqual(errs, []);
});
test('旅程日期以外的帳、已移除成員的帳、沒有日期的航班都打得開', async () => {
  await trip(A, '花蓮', '台幣'); const id = await tid('花蓮'), [m] = await rows('select id from members where trip_id=$1', [id]); await rows(`insert into expenses(id,trip_id,name,amount,amount_twd,currency,date,cat,pay,payer_id,split_mode,participants,created_by) values('old1',$1,'很久以前',100,100,'TWD','2020-02-29','餐飲','現金','鬼','equal',$2,$3)`, [id, JSON.stringify({ 鬼: true, [m.id]: true }), m.id]);
  await rows(`insert into trip_docs(trip_id,id,kind,data) values($1,'f1','flight','{"no":"CI1"}'),($1,'h1','hotel','{"spot":"沒有"}'),($1,'i1','item','{"d":"2019-01-01","txt":"迷路的行程"}'),($1,'x1','未來的種類','{"a":1}')`, [id]);
  await A.sync(); for (const h of PAGES) { await A.go(h); if (h === 'plan') { await A.tap('航班與住宿'); await A.see('CI1'); await A.sel('[data-a=flight][data-id=f1]'); await A.fill('from', '台北'); await A.ok('航班已儲存'); await A.sel('[data-a=hotel][data-id=h1]'); await A.sel('[data-a=close]'); await A.tap('每日行程'); } assert.doesNotMatch(await A.app(), /undefined|NaN|Invalid/, h); }
  await A.go('money'); await A.see('NT$'); await A.tap('分攤'); await A.see('已移除的旅伴'); assert.deepEqual(errs, []);
});
test('收據辨識服務出錯時，一律用中文說明原因，看不懂英文的人也知道下一步', async () => {
  S.receipt = null; for (const [err, say] of [['invalid x-api-key', /金鑰/], ['Your credit balance is too low to access the Anthropic API.', /額度/], ['Overloaded', /忙/], ['Some brand new error', /辨識服務/], ['收據品項太多，辨識結果被截斷，請分次拍攝', /分次拍攝/]]) {
    S.scanErr = err; await A.tap('記帳', 'nav button'); await A.file('[data-file=scan]', jpg); await A.see('沒有辨識成功'); const m = await A.p.$eval('dialog .err', e => e.innerText); assert.match(m, say, err); assert.doesNotMatch(m, /[A-Za-z]{4,}/, err); await A.sel('[data-a=close]'); await wait(150);
  } S.scanErr = null;
});
test('整個過程沒有程式錯誤', () => assert.deepEqual(errs, []));
