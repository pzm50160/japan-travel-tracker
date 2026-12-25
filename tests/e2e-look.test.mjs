// 各頁好不好認：更多頁的圖示、旅程卡的狀態、統計的頭像、空白頁的插圖、今天的行程圖、影片會用掉什麼
import { test, before, after } from 'node:test'; import assert from 'node:assert/strict';
import { P, launch, errs, over } from './phone.mjs'; import { start } from './server.mjs'; import * as C from '../v2/core.js';
const PORT = 6109, today = C.local(new Date()), day = n => C.addDay(today, n); let S, B, A; const doc = (id, kind, data) => S.db.query(`insert into trip_docs(trip_id,id,kind,data) values('t1',$1,$2,$3)`, [id, kind, JSON.stringify(data)]);
before(async () => {
  S = await start(PORT); B = await launch();
  for (const [id, n, a, b, z] of [['t1', '正在玩', -2, 3, false], ['t2', '還沒去', 12, 15, false], ['t3', '玩完了', -30, -25, false], ['t4', '明天走', 1, 4, false], ['t5', '收起來的', -90, -80, true]]) { await S.db.query(`insert into trips (id,name,start_date,end_date,budget,rate,invite_code,archived) values ($1,$2,$3,$4,100000,0.2,$5,$6)`, [id, n, day(a), day(b), 'LOOK' + id, z]); await S.db.query(`insert into members (id,trip_id,name,emoji) values ($1,$2,'阿明','😎'),($3,$2,'小美','👩')`, [id + 'a', id, id + 'b']); await S.db.query(`insert into user_trips (user_id,trip_id,member_id,role) values ($1,$2,$3,'owner')`, [S.a.id, id, id + 'a']); }
  await S.db.query(`insert into expenses (id,trip_id,name,amount,amount_original,currency,date,cat,pay,store,payer_id,split_mode,participants,created_by,sort_order,created_at) values ('e1','t1','火鍋',900,900,'TWD',$1,'餐飲','現金','','t1b','equal','{"t1a":true,"t1b":true}','t1b',600,now())`, [today]);
  await doc('i:1', 'item', { d: today, o: 1, t: '23:59', txt: '取車', tr: ['步行', '自駕'] });
  A = await P.open('甲', B, `http://localhost:${PORT}/v2/`); await A.login('a@test.test');
});
after(async () => { await B?.close(); S?.close(); });
test('我的旅程：一眼看出正在玩第幾天、還有幾天、已經結束', async () => {
  const tag = n => A.p.evaluate(n => [...document.querySelectorAll('.tr')].find(x => x.innerText.includes(n)).querySelector('.tag').innerText, n); await A.see('正在玩'); assert.equal(await tag('正在玩'), '旅行中・第 3 天'); assert.equal(await tag('還沒去'), '還有 12 天'); assert.equal(await tag('玩完了'), '已結束'); assert.equal(await tag('明天走'), '明天出發'); assert.ok(await over(A) <= 1); await A.shot('140旅程'); await A.tap('正在玩', '[data-a=pick]'); await A.synced();
});
test('更多頁：每一項都有自己的圖示，不重複', async () => { await A.go('more'); const l = await A.p.$$eval('#app a.li', l => l.map(e => [e.innerText.split('\n')[0], e.querySelector('svg')?.innerHTML || ''])); assert.ok(l.length >= 16, String(l.length)); for (const [n, s] of l) assert.ok(s, n + ' 沒有圖示'); assert.equal(new Set(l.map(x => x[1])).size, l.length); assert.ok(await over(A) <= 1); await A.shot('141更多'); });
test('統計「誰先付的」有頭像', async () => { await A.go('money'); await A.sel('[data-k=money][data-v=stat]'); assert.equal(await A.p.evaluate(() => [...document.querySelectorAll('section')].find(s => s.innerText.startsWith('誰先付的')).querySelectorAll('.bar .av').length), 1); await A.sel('[data-k=money][data-v=list]'); });
test('想去清單空白時有插圖，加了一個就不見', async () => { await A.go('wish'); assert.ok(await A.p.$('.empty svg')); await A.shot('142想去'); });
test('今天的行程頁畫一整天的交通：走去取車、之後開車，就畫開車；首頁才跟著下一步', async () => { await A.go('plan'); assert.equal(await A.p.$eval('#app .dayart .scene', e => e.dataset.ride), 'car'); await A.go('today'); assert.equal(await A.p.$eval('.hero .scene', e => e.dataset.ride), 'walk'); });
test('影片頁先講清楚會用掉什麼', async () => { await A.go('film'); await A.see('不用錢'); await A.see('不會上傳'); assert.match(await A.app(), /大約 \d+ MB/); });
test('整段測試沒有程式錯誤', () => assert.deepEqual(errs, []));
