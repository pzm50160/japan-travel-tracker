// 分攤畫面、每筆的頭像、首頁「我的帳」、邀請連結、每天不同的封面
import { test, before, after } from 'node:test'; import assert from 'node:assert/strict';
import fs from 'fs'; import { P, launch, wait, errs, over } from './phone.mjs'; import { start } from './server.mjs'; import * as C from '../v2/core.js';
const PORT = 6107, URL_ = `http://localhost:${PORT}/v2/`, today = C.local(new Date()), day = n => C.addDay(today, n); let S, B, A;
const rows = async (q, a) => (await S.db.query(q, a)).rows, doc = (id, kind, data) => S.db.query(`insert into trip_docs(trip_id,id,kind,data) values('t1',$1,$2,$3)`, [id, kind, JSON.stringify(data)]);
const e = (id, name, twd, d, by, mode, parts) => S.db.query(`insert into expenses (id,trip_id,name,amount,amount_original,currency,date,cat,pay,store,payer_id,split_mode,participants,created_by,sort_order,created_at) values ($1,'t1',$2,$3,$3,'TWD',$4,'餐飲','現金','',$5,$6,$7,$5,600,now())`, [id, name, twd, d, by, mode, JSON.stringify(parts)]);
const row = name => A.p.evaluate(n => { const r = [...document.querySelectorAll('.exp')].find(x => x.innerText.includes(n)); return r && { txt: r.innerText, who: r.querySelector('.stack')?.getAttribute('aria-label') || '', av: r.querySelectorAll('.split .av').length }; }, name);
const split = async () => { await A.go('money'); await A.sel('[data-k=money][data-v=split]'); }, list = async () => { await A.go('money'); await A.sel('[data-k=money][data-v=list]'); };
before(async () => {
  S = await start(PORT); B = await launch();
  S.ext.wx = () => ({ current: { weather_code: 73 }, daily: { time: [0, 1, 2].map(day), weather_code: [0, 61, 0], temperature_2m_max: [9, 9, 9], temperature_2m_min: [4, 4, 4], precipitation_probability_max: [0, 90, 0] } });
  await S.db.query(`insert into trips (id,name,start_date,end_date,budget,rate,invite_code) values ('t1','四人旅行',$1,$2,100000,0.2,'JOIN77')`, [day(-3), day(2)]);
  await S.db.exec(`insert into members (id,trip_id,name,emoji) values ('m1','t1','阿明','😎'),('m2','t1','小美','👩'),('m3','t1','大華','🧔'),('m4','t1','小安','👧')`);
  await S.db.query(`insert into user_trips (user_id,trip_id,member_id,role) values ($1,'t1','m1','owner')`, [S.a.id]);
  await e('e1', '火鍋', 4000, day(-1), 'm1', 'equal', { m1: true, m2: true, m3: true, m4: true }); await e('e2', '門票', 600, day(-1), 'm1', 'equal', { m2: true, m3: true }); await e('e3', '伴手禮', 900, day(-2), 'm2', 'custom', { m2: 600, m3: 300 }); await e('e4', '藥妝', 500, day(-2), 'm1', 'equal', { m4: true }); await e('e5', '咖啡', 100, day(-2), 'm1', 'payer', {});
  await doc('spot:s1', 'spot', { name: '雙美瀑布', ll: '44.05,145.01' }); await doc('spot:s2', 'spot', { name: '北海道神宮', ll: '43.05,141.3' });
  await doc('i:1', 'item', { d: today, o: 1, t: '23:59', txt: '看瀑布', spot: 's1', tr: ['自駕'] }); await doc('i:2', 'item', { d: day(1), o: 1, t: '10:00', txt: '參拜', spot: 's2', tr: ['JR'] }); await doc('i:3', 'item', { d: day(2), o: 1, t: '10:00', txt: '搭破冰船', tr: ['破冰船'] });
  A = await P.open('甲', B, URL_); await A.login('a@test.test'); await A.tap('四人旅行', '[data-a=pick]'); await A.synced();
});
after(async () => { await B?.close(); S?.close(); });

test('紀錄頁：今天還沒花錢，就打開最近有花錢的那一天；收起、再打開都正常', async () => {
  const op = () => A.p.$$eval('.grp h3', l => l.map(x => x.getAttribute('aria-expanded'))); await list(); assert.deepEqual(await op(), ['true', 'false']);
  await A.sel('.grp h3'); assert.deepEqual(await op(), ['false', 'false']); await A.sel('.grp h3'); assert.deepEqual(await op(), ['true', 'false']);
});
test('每一筆看得到分給誰：大家的頭像、少數人的名字、不同金額各自列出、只算一個人', async () => {
  await list(); await A.press((await A.p.$$('.grp h3'))[1]);
  let r = await row('火鍋'); assert.equal(r.who, '阿明、小美、大華、小安'); assert.equal(r.av, 4); assert.match(r.txt, /每人 NT\$1,000/);
  r = await row('門票'); assert.equal(r.who, '小美、大華'); assert.match(r.txt, /小美、大華 各 NT\$300/);
  r = await row('伴手禮'); assert.equal(r.av, 2); assert.match(r.txt, /小美\s*NT\$600/); assert.match(r.txt, /大華\s*NT\$300/);
  r = await row('藥妝'); assert.match(r.txt, /算小安的/); assert.equal(r.av, 1); r = await row('咖啡'); assert.match(r.txt, /自付/); assert.equal(r.av, 0);
  assert.ok(await over(A) <= 1); await A.shot('120紀錄頭像');
});
test('分攤頁：先告訴我自己要收還是要付，再列誰給誰，都有頭像', async () => {
  await split(); const t = await A.app(); assert.match(t, /大家要還你\s*NT\$4,100/); assert.match(t, /你先付了 NT\$5,200/); assert.match(t, /你的份 NT\$1,100/);
  const pay = await A.p.$$eval('.pay', l => l.map(x => [x.getAttribute('aria-label'), x.querySelectorAll('.av').length])); assert.equal(pay.length, 3);
  for (const [l, n] of pay) { assert.match(l, /給 阿明 NT\$/); assert.equal(n, 2); } assert.ok(await over(A) <= 1); await A.shot('121分攤');
});
test('分攤頁：點人會展開每一筆他要分多少，點那一筆能打開', async () => {
  await split(); await A.tap('大華', 'summary'); const t = await A.p.$eval('details[open].per', x => x.innerText);
  assert.match(t, /火鍋[\s\S]*NT\$1,000/); assert.match(t, /門票[\s\S]*NT\$300/); assert.doesNotMatch(t, /藥妝/); assert.ok(await A.p.$('details[open].per .stack .av')); await A.shot('122分攤展開');
  await A.sel('details[open].per [data-a=exp]'); await A.p.waitForSelector('dialog[open]'); await A.see('花費'); await A.sel('[data-a=close]');
});
test('分攤頁：最近幾筆直接看得到，按「看全部」會到紀錄頁', async () => { await split(); assert.ok((await A.p.$$('#each .exp')).length >= 4); await A.tap('看全部'); assert.ok(await A.p.$('#q')); });
test('首頁有「我的帳」：說清楚要收還是要付，點了到分攤頁', async () => { await A.go('today'); await A.see('大家要還你'); await A.sel('[data-a=goSplit]'); await A.see('怎麼還最簡單'); });
test('按已還款：馬上重算，可以復原；全部還完會說結清，首頁就不再提醒', async () => {
  await split(); await A.sel('[data-a=settle]'); await A.see('已記下還款'); assert.equal((await A.p.$$('.pay')).length, 2); await A.tap('復原', '#toast button'); await A.see('已復原'); assert.equal((await A.p.$$('.pay')).length, 3);
  for (let i = 0; i < 3; i++) { await A.sel('[data-a=settle]'); await wait(250); }
  await A.see('大家都結清了'); assert.ok(await A.p.$('[data-a=shareSettle]'), '結清了也要能傳給旅伴'); assert.match(await A.app(), /你已經結清/); await A.synced(); assert.equal((await rows(`select count(*)::int n from trip_docs where kind='settle' and not deleted`))[0].n, 3); await A.go('today'); assert.equal(await A.p.$('[data-a=goSplit]'), null);
});
test('封面：沒設定天氣地點，也會用行程的座標自動查天氣；今天用現在的天氣', async () => {
  await A.go('today'); await A.p.waitForSelector('.hero .scene[data-wx=snow]', { timeout: 6000 }); assert.ok(await A.p.$('.hero .scene [data-place=fall]')); assert.equal(await A.p.$eval('.hero .scene', x => x.dataset.ride), 'car');
  assert.match(S.log.find(x => x.startsWith('EXT wx')), /latitude=44\.05&longitude=145\.01/);
});
test('行程頁：每天的圖不一樣，跟著那天的天氣、地點、交通走', async () => {
  const at = async d => { await A.go('plan'); await A.sel(`[data-k=day][data-v="${d}"]`); return A.p.$eval('#app .scene', x => ({ ...x.dataset, place: x.querySelector('[data-place]')?.dataset.place })); };
  let s = await at(day(1)); assert.equal(s.ride, 'train'); assert.equal(s.place, 'torii'); assert.equal(s.wx, 'rain'); assert.equal(s.time, 'day'); await A.shot('123每天封面');
  s = await at(day(2)); assert.equal(s.ride, 'ship'); assert.equal(s.place, 'ice'); assert.ok(await over(A) <= 1);
});
const LINK = URL_ + '?openExternalBrowser=1&join=JOIN77';
test('邀請連結：複製和分享都已經帶好邀請碼，旅伴不用自己打', async () => {
  await A.p.evaluate(() => { window.cp = ''; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async v => { window.cp = v; } } }); navigator.share = async d => { window.sh = d.text; }; });
  await A.go('info'); await A.tap('複製邀請連結'); await A.see('邀請連結已複製'); assert.equal(await A.p.evaluate(() => window.cp), LINK, '帶著 LINE 的設定，從 LINE 點開才會用手機的瀏覽器');
  await A.tap('傳給旅伴'); const t = await A.p.evaluate(() => window.sh); assert.ok(t.includes(LINK)); assert.doesNotMatch(t, /邀請碼/, '寫了邀請碼會讓人以為要自己打');
  assert.equal(await A.p.$$eval('#app button', a => a.filter(b => b.dataset.v === 'JOIN77').length), 0, '不留只複製邀請碼的按鈕，免得傳錯'); await A.shot('125邀請頁');
});
test('旅伴點連結：不用登入、不用打邀請碼，直接選自己是誰就進去', async () => {
  const G = await P.open('乙', B, LINK); await G.see('加入「四人旅行」', 9000); await G.shot('124邀請'); assert.equal(await G.p.evaluate(() => location.search + location.hash), '', '網址收乾淨，加到主畫面或再分享不會帶著');
  await G.sel('dialog .x'); await G.tap('加入旅伴的旅程'); await G.see('加入「四人旅行」'); assert.equal(await G.p.$('[data-f=code]'), null, '不小心關掉，再進來也不用打邀請碼');
  await G.tap('小美'); await G.ok('已加入 四人旅行'); await G.synced(); await G.p.reload(); await wait(900); assert.equal(await G.p.$('dialog[open]'), null, '加入過就不再問');
  await G.p.goto(LINK); await G.see('你已經在這趟旅程裡', 9000); assert.equal((await rows(`select count(*)::int n from user_trips where trip_id='t1'`))[0].n, 2, '再點一次不會重複加入');
});
test('以前傳出去的舊連結一樣直接進去', async () => { const o = await P.open('舊連結', B, URL_ + '#join=join77'); await o.see('加入「四人旅行」', 9000); });
test('有帳號的人點連結：可以改用帳號登入，登入後接著加入；已經在裡面的直接打開旅程', async () => {
  const b = await P.open('丙', B, LINK); await b.see('加入「四人旅行」', 9000); await b.tap('改用帳號登入'); await b.see('旅伴邀請你'); await b.p.type('#a-email', 'b@test.test'); await b.p.type('#a-pw', 'test1234'); await b.sel('#authForm .main'); await b.see('加入「四人旅行」', 9000); assert.doesNotMatch(await b.text(), /改用帳號登入/); await b.tap('大華'); await b.ok('已加入 四人旅行'); await b.synced();
  assert.equal((await rows(`select user_id from user_trips where trip_id='t1' and member_id='m3'`))[0].user_id, S.b.id, '算在正式帳號上');
  await b.p.goto('about:blank'); await b.p.goto(LINK); await b.see('你已經在這趟旅程裡', 9000); assert.equal(await b.p.$('dialog[open]'), null);
});
test('邀請碼失效會說明；網址亂填不會當掉', async () => {
  const c = await P.open('丁', B, URL_ + '?join=NOPE99'); await c.see('這個邀請碼已經失效', 9000);
  const d = await P.open('戊', B, URL_ + '?join=%3Cimg%20src=x%3E'); await d.see('登入'); assert.doesNotMatch(await d.app(), /旅伴邀請你/);
});
test('點連結時剛好連不上：留著邀請，再按一次就能加入', async () => {
  const f = await P.open('己', B, 'about:blank'); await f.p.setRequestInterception(true); let cut = true; f.p.on('request', r => cut && r.url().includes('/auth/v1/signup') ? r.abort() : r.continue());
  await f.p.goto(LINK); await f.see('旅伴邀請你', 9000); await f.see('連不上網路'); assert.doesNotMatch(await f.app(), /JOIN77/); cut = false; await f.tap('免註冊，直接加入'); await f.see('加入「四人旅行」', 9000);
});
test('手機裡存著舊版的人點連結：自動換成新版並接著加入，不會停在登入畫面', async () => {
  const src = f => fs.readFileSync(new URL('../v2/' + f, import.meta.url), 'utf8'); S.override['sw.js'] = src('sw.js') + '\n// 舊版'; S.override['app.js'] = src('app.js').replace('const grab = () => {', 'const grab = () => { return false;').replaceAll('&join=', '#join=');
  const o = await P.open('舊版', B, URL_); await o.see('登入'); await o.p.evaluate(async () => { await navigator.serviceWorker.ready; while (!navigator.serviceWorker.controller) await new Promise(r => setTimeout(r, 50)); }); S.override = {};
  await o.p.goto(LINK); await o.see('加入「四人旅行」', 15000); await wait(4000); await o.see('加入「四人旅行」'); 
});
test('整段測試沒有程式錯誤', () => assert.deepEqual(errs, []));
