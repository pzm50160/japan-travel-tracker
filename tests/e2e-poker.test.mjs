// 連線打牌：開桌、旅伴一鍵加入、每局成績存進這趟旅程、排名和成就。遊戲本身用一個只會說那幾句話的替身
import { test, before, after } from 'node:test'; import assert from 'node:assert/strict'; import { P, launch, wait, errs, over } from './phone.mjs'; import { start } from './server.mjs'; import * as C from '../v2/core.js';
const PORT = 6142, URL_ = `http://localhost:${PORT}`, today = C.local(new Date()), end = C.addDay(today, 2); let S, B, A, D; const q = (s, a) => S.db.query(s, a);
const STUB = `<!DOCTYPE html><meta charset="utf-8"><body>牌桌<script>const say = m => parent.postMessage(m, location.origin); window.said = say; addEventListener('message', e => { window.got = e.data; document.body.append(' 收到 ' + e.data.go); }); say({ pz: 'ready' });</script>`;
const rows = async k => (await q(`select id,data from trip_docs where kind=$1 and trip_id='t1' and not coalesce(deleted,false) order by id`, [k])).rows, frame = p => p.p.frames().find(f => f.url().includes('/fries-poker/')), tell = (p, m) => frame(p).evaluate(m => window.said(m), m), until = async (f, m, ms = 8000) => { for (let t = Date.now(); Date.now() - t < ms; await wait(60)) if (await f()) return; throw new Error('等不到：' + m); }, top = p => p.p.evaluate(() => scrollTo(0, 0));
const s4 = (a, x = [{}, {}, {}, {}]) => [['阿明', 'm1'], ['小美', 'm2'], ['隔壁老王'], ['大餅', 0, 1]].map(([n, m, bot], i) => ({ n, ...(m && { m }), ...(bot && { bot }), p: a[i], c: a[i] * 10, x: x[i] })), rd = (w, a, x, k = 'big2') => ({ k, rule: 'home', base: 10, w, s: s4(a, x) });
before(async () => {
  S = await start(PORT); S.game = f => f ? [404, ''] : [200, STUB, { 'content-type': 'text/html' }]; B = await launch(); await q(`insert into trips(id,name,start_date,end_date,rate,currency,invite_code) values('t1','道東之旅',$1,$2,.2,'JPY','PKRZZZ'),('t2','台北散步',$1,$2,1,'TWD','PKRYYY')`, [today, end]); for (const [i, n, e] of [['m1', '阿明', '😎'], ['m2', '小美', '👩']]) await q(`insert into members(id,trip_id,name,emoji) values($1,'t1',$2,$3)`, [i, n, e]); await q(`insert into members(id,trip_id,name,emoji) values('m3','t2','阿明','😎')`);
  await q(`insert into user_trips(user_id,trip_id,member_id,role) values($1,'t1','m1','owner'),($1,'t2','m3','owner'),($2,'t1','m2','member')`, [S.a.id, S.b.id]);
  [A, D] = await Promise.all([['甲', 'a@test.test'], ['乙', 'b@test.test']].map(async ([n, m]) => { const p = await P.open(n, B, URL_ + '/v2/'); await p.login(m); await p.tap('道東之旅'); await p.synced(); return p; }));
});
after(async () => { await B?.close(); S?.close(); });

test('更多裡找得到，還沒打過時說明怎麼開始', async () => { await A.go('more'); await A.sel('[href="#poker"]'); await wait(300); assert.match(await A.app(), /開一桌/); assert.match(await A.app(), /還沒有戰績/); await A.shot('380空的'); assert.ok(await over(A) <= 1); });
test('開一桌：遊戲在 App 裡打開，拿到這趟旅程和我是誰；網址不帶任何個人資料', async () => {
  await A.tap('開一桌', 'button'); await until(() => frame(A), '遊戲打開'); await until(() => frame(A).evaluate(() => window.got), '交資料'); assert.deepEqual(await frame(A).evaluate(() => window.got), { pz: 'trip', key: 't1', me: { id: 'm1', n: '阿明' }, go: 'open' }); assert.equal(new URL(frame(A).url()).search, '?trip'); assert.equal(await A.p.evaluate(() => document.querySelector('.tbl .wait')), null);
  await tell(A, { pz: 'open', code: '246810' }); await until(async () => (await rows('table')).length === 1, '桌子存進旅程'); const t = (await rows('table'))[0]; assert.deepEqual([t.id, t.data.code, t.data.by], ['table:246810', '246810', 'm1']);
});
test('旅伴的首頁跳出來，按一下就帶著房號進去', async () => {
  await D.go('today'); await D.sync(); await D.see('阿明開了一桌牌，等你來'); await top(D); await D.shot('381首頁有人開桌'); await D.go('poker'); assert.match(await D.app(), /阿明開了一桌\s+等你來\s+加入/); await D.shot('382加入'); await D.tap('加入', 'button'); await until(() => frame(D)?.evaluate(() => window.got).catch(() => 0), '交資料'); const g = await frame(D).evaluate(() => window.got); assert.deepEqual([g.go, g.code, g.me.id], ['join', '246810', 'm2']);
});
test('每局打完存一筆；同一局送兩次只算一次；看不懂的不存', async () => {
  await tell(A, { pz: 'end', id: '246810-1-1', x: rd(0, [9, -5, -3, -1], [{ four: 1 }, {}, {}, {}]) }); await tell(A, { pz: 'end', id: '246810-1-1', x: rd(0, [9, -5, -3, -1]) }); await tell(A, { pz: 'end', id: '壞的', x: { k: 1 } }); await tell(A, { pz: 'end', id: '246810-1-2', x: rd(1, [-12, 20, -6, -2], [{ bao: 1 }, { two: 1 }, {}, {}]) }); await tell(A, { pz: 'end', id: '246810-2-3', x: rd(1, [-40, 70, -20, -10], [{}, { off: 1, chain: 2 }, {}, {}], 'sev') });
  await until(async () => (await rows('poker')).length === 3, '三局都存了'); await wait(400); const l = await rows('poker'); assert.equal(l.length, 3); assert.deepEqual([l[0].id, l[0].data.d, l[0].data.by, l[0].data.s[0].m, l[0].data.s[3].bot], ['poker:246810-1-1', today, 'm1', 'm1', 1]);
});
test('離開牌桌：回到這一頁，桌子收掉，旅伴那邊也不見', async () => {
  await tell(A, { pz: 'shut' }); await tell(A, { pz: 'bye' }); await until(() => A.p.evaluate(() => !document.querySelector('.tbl') && location.hash === '#poker'), '回到戰績頁'); await until(async () => !(await rows('table')).length, '桌子收掉'); await tell(D, { pz: 'bye' }); await wait(300); await D.sync(); assert.doesNotMatch(await D.app(), /開了一桌/);
});
test('排名、成就、每一局都看得到；可以只看一種玩法', async () => {
  const t = await A.app(); assert.match(t, /排名/); assert.match(t, /小美\s+3 局贏 2 局・勝率 67%・最長連贏 2 局\s+\+850/); assert.match(t, /阿明\s+3 局贏 1 局・勝率 33%\s+−430/); assert.doesNotMatch(t.split('每一局')[0], /老王/); assert.match(t, /共 3 局/); assert.match(t, /隔壁老王/); await A.p.evaluate(() => document.querySelector('.seg').scrollIntoView()); await A.shot('383排名'); await A.p.evaluate(() => document.querySelector('.pkm').scrollIntoView()); await wait(150); await A.shot('384成就'); await A.p.evaluate(() => scrollTo(0, 1e6)); await wait(150); await A.shot('385每一局');
  await A.tap('接龍', '.seg button'); assert.match(await A.app(), /小美\s+1 局贏 1 局・勝率 100%・\+70 分/); assert.match(await A.app(), /共 1 局/); await A.tap('全部', '.seg button'); assert.ok(await over(A) <= 1);
  await A.sel('[aria-label^="鐵支"]'); assert.match(await A.text(), /拿到的人\s+😎\s+阿明/); await A.shot('386成就說明'); await A.p.keyboard.press('Escape'); await A.sel('[aria-label^="牌桌常客"]'); assert.match(await A.text(), /你目前\s+3 \/ 20/); await A.p.keyboard.press('Escape');
});
test('手機返回鍵直接離開也會收桌；重新整理不會卡在空白頁', async () => {
  await A.go('poker'); await A.tap('開一桌', 'button'); await until(() => frame(A)?.evaluate(() => window.got).catch(() => 0), '打開'); await tell(A, { pz: 'open', code: '135790' }); await until(async () => (await rows('table')).length === 1, '開桌'); await A.p.goBack(); await until(async () => !(await rows('table')).length, '收桌'); assert.equal(await A.p.evaluate(() => !!document.querySelector('.tbl')), false);
  await A.go('table'); await until(() => A.p.evaluate(() => location.hash === '#poker'), '回到戰績頁'); assert.match(await A.app(), /排名/);
});
test('別的網頁冒充遊戲送成績，不會被收', async () => { await A.p.evaluate(() => postMessage({ pz: 'end', id: 'x-1-1', x: {} }, location.origin)); await A.tap('開一桌', 'button'); await until(() => frame(A)?.evaluate(() => window.got).catch(() => 0), '打開'); await A.p.evaluate(x => postMessage({ pz: 'end', id: 'fake-1-1', x }, location.origin), rd(0, [9, -5, -3, -1])); await wait(500); assert.equal((await rows('poker')).length, 3); await tell(A, { pz: 'bye' }); await wait(300); });
test('回憶錄看得到；別趟旅程看不到這趟的戰績', async () => { await A.go('memoir'); await A.p.evaluate(() => document.querySelectorAll('summary,[role=button]').forEach(e => /第 1 天/.test(e.innerText) && e.click())); await wait(300); assert.match(await A.p.$eval('#app', e => e.textContent), /連線打牌 3 局，小美贏最多/); await A.go('trips'); await A.tap('台北散步'); await A.synced(); await A.go('poker'); assert.match(await A.app(), /還沒有戰績/); });
test('深色和窄手機不會跑版；封存後只能看', async () => {
  await A.go('trips'); await A.tap('道東之旅'); await A.synced(); await A.go('poker'); await A.p.evaluate(() => document.documentElement.classList.add('dark')); await top(A); await A.shot('387深色'); await A.p.setViewport({ width: 320, height: 640, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true }); await wait(250); assert.ok(await over(A) <= 1); await A.p.evaluate(() => document.querySelector('.pkm').scrollIntoView()); await A.shot('388窄');
  await q(`update trips set archived=true where id='t1'`); await A.sync(); await A.go('poker'); assert.doesNotMatch(await A.app(), /開一桌/); assert.match(await A.app(), /排名/); assert.deepEqual(errs, []);
});
