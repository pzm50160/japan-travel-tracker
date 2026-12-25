// 手機裡已經有別趟旅程的人點邀請連結；封面不拿別的地方的天氣
import { test, before, after } from 'node:test'; import assert from 'node:assert/strict'; import { P, launch, wait, errs, trip } from './phone.mjs'; import { start } from './server.mjs'; import * as C from '../v2/core.js';
const PORT = 6116, URL_ = `http://localhost:${PORT}/v2/`, LINK = URL_ + '?openExternalBrowser=1&join=NEW999', today = C.local(new Date()), day = n => C.addDay(today, n); let S, B, G, net = '';
const old = () => G.p.evaluate(() => !document.body.classList.contains('out') && document.querySelector('#tripBtn').textContent === '上一個旅程'), title = () => G.p.$eval('#tripBtn', e => e.textContent), code = () => G.p.evaluate(() => Object.keys(localStorage).some(k => /NEW999/.test(localStorage[k])));
before(async () => {
  S = await start(PORT); B = await launch(); await S.db.query(`insert into trips (id,name,start_date,end_date,budget,rate,invite_code) values ('t9','新的旅程',$1,$2,0,0.2,'NEW999')`, [day(30), day(33)]); await S.db.exec(`insert into members (id,trip_id,name,emoji) values ('m1','t9','阿明','😎'),('m2','t9','小美','👩')`);
  G = await P.open('朋友', B, URL_); await G.login('b@test.test'); await trip(G, '上一個旅程'); await G.go('today'); await G.p.setRequestInterception(true);
  G.p.on('request', r => { const rpc = /\/rest\//.test(r.url()); if (net === 'cut' && rpc) return r.abort(); if (net === 'slow' && rpc) return setTimeout(() => r.continue().catch(() => {}), 1500); r.continue(); });
});
after(async () => { await B?.close(); S?.close(); });
test('網路慢的時候：馬上說正在打開旅伴的旅程，不會停在上一趟', async () => { net = 'slow'; await G.p.goto(LINK, { waitUntil: 'domcontentloaded' }); await G.see('正在打開旅伴的旅程'); for (let i = 0; i < 6; i++) { assert.equal(await old(), false); await wait(200); } net = ''; await G.see('加入「新的旅程」', 9000); assert.equal(await old(), false, '選名字的時候，後面也不是舊旅程'); await G.shot('160選名字'); });
test('不小心關掉或點到外面：邀請還在畫面上，按一下就能繼續', async () => {
  await G.p.evaluate(() => document.querySelector('#dlg').click()); await wait(350); assert.equal(await G.p.$('dialog[open]'), null); await G.see('旅伴邀請你加入'); await G.see('新的旅程'); assert.equal(await old(), false); await G.shot('161邀請卡'); await G.tap('加入旅伴的旅程'); await G.see('你是哪一位'); await G.sel('dialog .x'); await G.see('旅伴邀請你加入');
  await G.p.goto(URL_); await G.see('加入「新的旅程」', 9000);
});
test('先不加入：回到原本的旅程，之後打開不會一直問；想加入時「我的旅程」裡找得到', async () => {
  await G.sel('dialog .x'); await G.tap('先不加入'); await wait(400); assert.equal(await old(), true); await G.go('trips'); await G.see('加入旅伴的旅程'); await G.p.goto(URL_); await wait(1200); assert.equal(await G.p.$('dialog[open]'), null); assert.equal(await old(), true); assert.equal(await code(), false);
});
test('點連結時沒網路：說清楚原因，可以先回自己的旅程；有網路再按一次就能加入', async () => {
  net = 'cut'; await G.p.goto(LINK); await G.see('現在連不上網路', 9000); assert.equal(await old(), false); await G.shot('162沒網路'); await G.tap('先回我的旅程'); await wait(400); assert.equal(await old(), true, '在國外沒網路也要能看自己的行程'); assert.equal(await code(), true, '邀請先留著'); net = ''; await G.p.goto(URL_); await G.see('加入「新的旅程」', 9000);
});
test('選好名字就直接進到那趟旅程，重開也停在那裡；再點一次連結不會先閃過別趟', async () => {
  await G.tap('小美'); await G.ok('已加入 新的旅程'); await G.synced(); assert.equal(await title(), '新的旅程'); assert.equal(await code(), false); await G.p.goto(URL_); await wait(1000); assert.equal(await title(), '新的旅程'); assert.equal(await G.p.$('dialog[open]'), null); await G.go('trips'); assert.doesNotMatch(await G.app(), /加入旅伴的旅程/);
  await G.tap('上一個旅程'); await wait(500); assert.equal(await old(), true); net = 'slow'; await G.p.goto(LINK, { waitUntil: 'domcontentloaded' }); await G.see('正在打開旅伴的旅程'); assert.equal(await old(), false); net = ''; await G.see('你已經在這趟旅程裡', 12000); assert.equal(await title(), '新的旅程');
});
test('連結已經失效：說明後回到原本的旅程', async () => { await G.p.goto(URL_ + '?join=NOPE99'); await G.see('這個邀請碼已經失效', 9000); await wait(400); assert.equal(await title(), '新的旅程'); assert.equal(await G.p.evaluate(() => document.body.classList.contains('out')), false); });
test('封面：那天的地區查不到天氣，就不拿別的地區的雨來畫', async () => {
  const doc = (id, kind, data) => S.db.query(`insert into trip_docs(trip_id,id,kind,data) values('t9',$1,$2,$3)`, [id, kind, JSON.stringify(data)]); S.ext.past = q => { const a = [], c = []; for (let d = q.get('start_date'); d <= q.get('end_date'); d = C.addDay(d, 1)) { a.push(d); c.push(61); } return { utc_offset_seconds: 28800, daily: { time: a, weather_code: c, temperature_2m_max: c.map(() => 20), temperature_2m_min: c.map(() => 15) } }; };
  await doc('wx:w1', 'wx', { n: '台灣', area: '台灣', lat: 23.6, lon: 120.84 }); await doc('day:' + day(30), 'day', { area: '網走' }); await doc('day:' + day(33), 'day', { area: '台灣' }); await G.sync(); await G.p.goto(URL_); await wait(1500); const wx = () => G.p.$eval('.scene', e => e.dataset.wx); assert.equal(await wx(), 'clear', '網走沒有資料，不能畫成台灣的雨');
  await doc('wx:w2', 'wx', { n: '網走市', area: '網走', lat: 44.02, lon: 144.27 }); S.ext.past = undefined; const f = q => { const a = [], c = []; for (let d = q.get('start_date'); d <= q.get('end_date'); d = C.addDay(d, 1)) { a.push(d); c.push(73); } return { utc_offset_seconds: 32400, daily: { time: a, weather_code: c, temperature_2m_max: c.map(() => -1), temperature_2m_min: c.map(() => -9) } }; }; S.ext.past = f; await G.sync(); await G.p.goto(URL_); await wait(1500); assert.equal(await wx(), 'snow', '有網走的資料就照網走畫');
});
test('整段測試沒有程式錯誤', () => assert.deepEqual(errs, []));
