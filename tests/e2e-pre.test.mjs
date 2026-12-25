// 行前那一天：把出發日往後改一天，前一晚的機場接送要留著，但不算在天數裡（今天就是行前那天）
import { test, before, after } from 'node:test'; import assert from 'node:assert/strict';
import { P, launch, wait, errs, over } from './phone.mjs'; import { start } from './server.mjs'; import * as C from '../v2/core.js';
const PORT = 6131, URL_ = `http://localhost:${PORT}/v2/`, today = C.local(new Date()), day = n => C.addDay(today, n); let S, B, A;
const rows = async (q, a) => (await S.db.query(q, a)).rows, doc = (id, kind, data) => S.db.query(`insert into trip_docs(trip_id,id,kind,data) values('t1',$1,$2,$3)`, [id, kind, JSON.stringify(data)]);
const chips = () => A.p.$$eval('.days button', a => a.map(b => b.innerText.replace(/\s+/g, ' ')));
before(async () => {
  S = await start(PORT); B = await launch();
  await S.db.query(`insert into trips (id,name,start_date,end_date,budget,rate,invite_code) values ('t1','北國之旅',$1,$2,100000,0.2,'PRE777')`, [today, day(14)]); await S.db.exec(`insert into members (id,trip_id,name,emoji) values ('m1','t1','阿明','😎')`); await S.db.query(`insert into user_trips (user_id,trip_id,member_id,role) values ($1,'t1','m1','owner')`, [S.a.id]);
  await doc('spot:s1', 'spot', { name: '機場', ll: '25.07,121.23' }); await doc('spot:s2', 'spot', { name: '天都山', ll: '44.01,144.27' }); await doc('day:' + today, 'day', { title: '夜間出發', area: '台灣' }); await doc('todog:g', 'todog', { name: '訂票' }); await doc('todo:1', 'todo', { g: 'todog:g', t: '帶護照' });
  await doc('i:1', 'item', { d: today, o: 1, t: '22:00', txt: '專車到機場', spot: 's1', tr: ['專車'] }); await doc('i:2', 'item', { d: day(1), o: 1, t: '10:00', txt: '看流冰', spot: 's2' });
  A = await P.open('甲', B, URL_); await A.login('a@test.test'); await A.tap('北國之旅', '[data-a=pick]'); await A.synced();
});
after(async () => { await B?.close(); S?.close(); });
test('出發日改成隔天：從 15 天變 14 天，前一晚的接送留著，別的日期不會跟著跑', async () => {
  await A.go('info'); await A.see('共 15 天'); await A.tap('修改旅程'); await A.fill('start', day(1)); const mv = await A.p.$('[data-mv]'); if (await mv.evaluate(e => e.checked)) await A.press(mv); await A.ok('已更新'); await A.see('共 14 天'); await A.synced();
  assert.equal((await rows(`select data->>'d' d from trip_docs where id='i:1'`))[0].d, today); assert.equal((await rows(`select data->>'d' d from trip_docs where id='i:2'`))[0].d, day(1)); assert.equal((await rows(`select data->>'title' x from trip_docs where id=$1`, ['day:' + today]))[0].x, '夜間出發');
});
test('行前那天打開首頁：說明天出發，看得到今天的接送和待辦，不寫第幾天', async () => {
  await A.go('today'); await A.see('行前，明天出發'); const t = await A.app(); assert.match(t, /夜間出發/); assert.match(t, /專車到機場/); assert.match(t, /帶護照/); assert.doesNotMatch(t, /第 \d+ 天/); await A.shot('126行前首頁'); assert.ok(await over(A) <= 1);
});
test('行程頁有行前那一天，標明不算在天數裡', async () => {
  await A.go('plan'); await A.tap('行前', '.days button'); await A.see('行前，不算在 14 天裡'); assert.match(await A.app(), /專車到機場/); await A.shot('127行前行程'); assert.equal((await chips()).length, 15);
});
test('可以把安排排到行前；移走後那一天就不見；太早的日期會說明', async () => {
  await A.tap('新增行程'); await A.fill('txt', '寄放鑰匙'); await A.fill('date', day(-1)); await A.ok('行程已儲存'); await A.see('寄放鑰匙'); await A.synced(); assert.equal((await rows(`select data->>'d' d from trip_docs where data->>'txt'='寄放鑰匙'`))[0].d, day(-1)); assert.equal((await chips()).length, 16);
  await A.sel('[aria-label="修改 寄放鑰匙"]'); await A.fill('date', day(-9)); await A.ok('日期要在旅程期間內'); await A.fill('date', day(2)); await A.ok('行程已儲存'); await A.synced(); assert.equal((await chips()).length, 15);
});
test('地圖：行前標「行前」，出發日是第 1 天，天數不含行前', async () => {
  await A.go('map'); await A.see('旅程地圖'); const c = await chips(); assert.match(c[0], /1 天/); assert.match(c[1], /行前/); assert.match(c[2], /第 1 天/);
});
test('回憶錄寫 14 天；重新打開資料一樣', async () => { await A.go('memoir'); assert.match(await A.app(), /旅行天數\s*14 天/); await A.synced(); await A.p.reload(); await A.synced(); await A.go('info'); await A.see('共 14 天'); });
test('整段測試沒有程式錯誤', () => assert.deepEqual(errs, []));
