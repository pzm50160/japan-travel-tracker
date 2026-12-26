// 牌局的各種玩法：手機上實際記一局，分數、播報、走勢、結算都要對；畫面不能超出手機
import { test, before, after } from 'node:test'; import assert from 'node:assert/strict'; import { P, launch, wait, errs, over } from './phone.mjs'; import { start } from './server.mjs'; import * as C from '../v2/core.js';
const PORT = 6142, today = C.local(new Date()); let S, B, A;
const docs = async k => (await S.db.query(`select id,data from trip_docs where kind=$1 and not deleted`, [k])).rows, pick = n => A.tap(n, 'dialog .chips button');
const row = (n, sel) => A.p.evaluate((n, sel) => { const g = [...document.querySelectorAll('dialog .gr')].find(e => e.innerText.includes(n)); g.querySelector(sel).click(); }, n, sel);
const put = (n, v) => A.p.evaluate((n, v) => { const e = [...document.querySelectorAll('dialog .gr')].find(e => e.innerText.includes(n)).querySelector('input'); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, n, v);
const sum = () => A.p.$eval('#gsum', e => e.innerText.replace(/\s+/g, ' ').trim()), main = () => A.p.$eval('#app', e => e.innerText.replace(/\s+/g, ' ')), save = () => A.p.$eval('dialog .foot .main', e => e.click());
before(async () => {
  S = await start(PORT); B = await launch(); await S.db.query(`insert into trips (id,name,start_date,end_date,budget,rate,invite_code) values ('t1','牌友旅行',$1,$1,100000,0.2,'DEAL42')`, [today]);
  await S.db.exec(`insert into members (id,trip_id,name,emoji) values ('m1','t1','阿明','😎'),('m2','t1','小美','👩'),('m3','t1','大華','🧔')`); await S.db.query(`insert into user_trips (user_id,trip_id,member_id,role) values ($1,'t1','m1','owner')`, [S.a.id]);
  A = await P.open('甲', B, `http://localhost:${PORT}/v2/`); await A.login('a@test.test'); await A.tap('牌友旅行', '[data-a=pick]'); await A.synced();
});
after(async () => { await B?.close(); S?.close(); });
test('建立大老二：旅伴先幫你選好，可以抽處罰、設定打幾局', async () => {
  await A.go('game'); await A.tap('建立第一個場次'); await pick('大老二'); await A.tap('加倍規則，可以改', 'summary'); await A.see('超過 8 張：2 倍、手上有老二：2 倍、一張都沒出：2 倍、尾張老二：2 倍'); await A.shot('419規則'); assert.ok(await over(A) <= 1); await A.tap('幫我想一個'); assert.ok((await A.p.$eval('[data-f=stake]', e => e.value)).length > 3); await A.fill('stake', '請大家喝熱飲'); await pick('5 局'); await A.shot('420新場次'); assert.ok(await over(A) <= 1);
  await A.ok('已建立'); assert.match(await main(), /最後一名要：請大家喝熱飲/); assert.match(await main(), /大老二・打 5 局，還剩 5 局/); assert.equal((await A.p.$$('.seats .av')).length, 3);
});
test('記一局大老二：只填剩幾張，分數馬上算給你看；沒選誰出完不能存', async () => {
  await A.tap('記一局'); await put('小美', 3); await save(); await A.see('請選誰先出完'); await row('阿明', '[data-a=gWin]'); await put('小美', 3); await put('大華', 12); assert.match(await sum(), /阿明 \+27 小美 -3 大華 -24 大華：12 × 2（超過 8 張）/); await flag('大華', '手上有老二'); assert.match(await sum(), /大華 -48/); await flag('阿明', '尾張老二'); assert.match(await sum(), /阿明 \+102 小美 -6 大華 -96/); await A.shot('421大老二'); await flag('大華', '手上有老二'); await flag('阿明', '尾張老二'); assert.equal((await A.p.$$('dialog .gr.win input')).length, 0, '出完的人不用填');
  assert.ok(await over(A) <= 1); await A.ok('已記錄這一局'); await A.synced(); const r = (await docs('round'))[0].data; assert.deepEqual(Object.values(r.s).sort((a, b) => a - b), [-24, -3, 27]); assert.equal(r.m, 'big2'); assert.match(await main(), /剩 12 張 × 2/);
});
test('修改那一局：張數和贏家都還在，改了分數跟著變', async () => {
  await A.sel('.rnd'); assert.match(await sum(), /大華 -24/); await put('大華', 5); assert.match(await sum(), /阿明 \+8/); await A.ok('已更新'); await A.synced(); const l = await docs('round'); assert.equal(l.length, 1); assert.deepEqual(Object.values(l[0].data.s).sort((a, b) => a - b), [-5, -3, 8]);
});
const flag = (n, t) => A.p.evaluate((n, t) => { const g = [...document.querySelectorAll('dialog .gr')].find(e => e.innerText.includes(n)); [...g.querySelectorAll('[data-a=gFlag]')].find(e => e.innerText.includes(t)).click(); }, n, t);
const quick = async (w, a, b, x, y, end) => { await A.tap('記一局'); await row(w, '[data-a=gWin]'); await put(a, x); await put(b, y); if (end) { await save(); await A.see('願賭服輸'); } else await A.ok('已記錄這一局'); await A.synced(); };
test('播報、走勢圖、封號：連贏會喊、可以點某一局看當時幾分', async () => {
  await quick('阿明', '小美', '大華', 2, 4); await quick('阿明', '小美', '大華', 1, 6); const m = await main(); assert.match(m, /阿明連贏 3 局/); assert.match(m, /牌桌之王/); assert.match(m, /送財童子/); assert.equal((await A.p.$$('.gch path[stroke]')).length, 3); assert.match(await A.p.$eval('.gch .cap', e => e.innerText), /現在/);
  await A.p.$eval('.gch rect[data-n="1"]', e => e.dispatchEvent(new MouseEvent('click', { bubbles: true }))); await wait(150); assert.match(await A.p.$eval('.gch .cap', e => e.innerText.replace(/\s+/g, ' ')), /第 1 局後：.*阿明 \+8/);
  await A.p.$eval('.gch', e => e.scrollIntoView({ block: 'center' })); await wait(200); await A.shot('422走勢'); await A.p.evaluate(() => scrollTo(0, 0)); await wait(150); await A.shot('423牌局上半'); assert.ok(await over(A) <= 1);
});
test('打滿局數自動結算：冠軍、輸的人要做什麼；再來一場會帶同樣的設定，舊的不會被改', async () => {
  await quick('小美', '阿明', '大華', 3, 9); assert.match(await main(), /剩最後一局/); await quick('小美', '阿明', '大華', 2, 5, true); const t = await A.p.$eval('dialog', e => e.innerText.replace(/\s+/g, ' ')); assert.match(t, /拿下冠軍/); assert.match(t, /大華願賭服輸 請大家喝熱飲/); await wait(700); await A.shot('424結算'); assert.ok(await over(A) <= 1);
  await A.tap('再來一場'); await A.see('已建立 第 2 場'); await A.synced(); const g = (await docs('game')).map(x => x.data).sort((a, b) => a.name.localeCompare(b.name)); assert.equal(g.length, 2); assert.equal(g[0].end, today); assert.deepEqual([g[1].mode, g[1].goal, g[1].stake, g[1].players.length, g[1].end], ['big2', 5, '請大家喝熱飲', 3, undefined]); assert.equal((await docs('round')).length, 5);
});
test('結束後不會不小心又記一局；想繼續打可以打開', async () => {
  await A.tap('第 1 場', '[data-a=gPick]'); await A.see('看結算'); assert.equal(await A.p.$('.main[data-a=round]'), null); await A.tap('繼續打這場'); await A.see('可以繼續記了'); assert.ok(await A.p.$('.main[data-a=round]')); await A.tap('結束這一場'); await A.see('拿下冠軍'); await A.sel('[data-a=close]');
});
test('撿紅點、抓輸家、抽誰先出牌', async () => {
  await A.tap('＋', '[data-a=gNew]'); await pick('撿紅點'); await A.ok('已建立'); await A.tap('記一局'); await put('阿明', 100); await put('小美', 60); await put('大華', 40); assert.match(await sum(), /200 點，通常是 210/); await put('大華', 50); assert.match(await sum(), /阿明 \+30 小美 -10 大華 -20$/); await A.shot('425撿紅點'); await A.ok('已記錄這一局');
  await A.tap('＋', '[data-a=gNew]'); await pick('抓輸家'); await A.ok('已建立'); await A.tap('抽誰先出牌'); await A.see('先出牌！'); await wait(700); await A.shot('426抽先手'); await A.sel('[data-a=close]'); await A.tap('記一局'); await row('大華', '[data-a=gWin]'); assert.match(await sum(), /阿明 \+1 小美 \+1 大華 -2/); await A.ok('已記錄這一局');
  await A.sel('[data-a=gPick][data-id=all]'); await A.see('排名'); assert.ok(await over(A) <= 1);
});
test('排七：填蓋幾點就好，自動找出贏的人；脫手、尾張 7、全蓋點一下就加倍', async () => {
  await A.tap('＋', '[data-a=gNew]'); await pick('排七'); await A.see('脫手：2 倍、尾張 7：4 倍、全蓋算贏：5 倍、接龍一條：+5 分'); await A.shot('427排七規則'); await A.ok('已建立'); await A.tap('記一局'); await save(); await A.see('沒蓋牌的填 0'); await put('阿明', 4); await put('小美', 18); await put('大華', 52); assert.match(await sum(), /阿明 \+122 小美 -18 大華 -104 大華：52 × 2（超過 50 分）/); assert.match(await A.p.$eval('dialog .gr.win', e => e.innerText), /阿明/);
  await flag('阿明', '尾張 7'); assert.match(await sum(), /小美 -72 大華 -416/); await wait(200); await A.shot('428排七'); assert.ok(await over(A) <= 1); await A.ok('已記錄這一局'); assert.match(await main(), /阿明 尾張 7 \+488/); assert.match(await main(), /蓋 52 點 × 8/);
  await A.sel('.rnd'); assert.match(await sum(), /大華 -416/, '打開修改，尾張 7 還在'); await flag('大華', '全蓋'); assert.match(await sum(), /小美 -90 大華 \+90/); assert.equal(await A.p.$$eval('dialog .gr input', a => a.length), 2, '全蓋的人不用填'); assert.equal(await A.p.$$eval('dialog [data-k=last7][aria-pressed=true]', a => a.length), 0, '有人全蓋，別人就不是尾張 7'); await A.shot('429全蓋'); await A.ok('已更新'); assert.match(await main(), /大華 全蓋 \+90/);
});
test('排七同分：直接點名字選誰贏；規則改了只影響之後，以前那局不變', async () => {
  await A.tap('記一局'); await put('阿明', 5); await put('小美', 5); await put('大華', 20); await A.see('誰先到這個分數'); await A.tap('小美', '#gsum button'); assert.match(await sum(), /阿明 -5 小美 \+25 大華 -20/); const run = () => A.p.evaluate(() => [...document.querySelectorAll('dialog .gr')].find(e => e.innerText.includes('大華')).querySelector('[data-a=gRun]').click()); await run(); assert.match(await sum(), /大華 -15 大華：20 − 5（接龍 1 條）＝ 15/); await A.shot('430接龍'); for (let i = 0; i < 4; i++) await run(); assert.match(await sum(), /大華 -20$/, '按到四條再按一次就歸零'); await run(); await A.ok('已記錄這一局'); assert.match(await main(), /大華 蓋 20 點・接龍 1 條 -15/);
  await A.tap('場次設定'); await A.p.$$eval('dialog .rul', a => [...a.find(e => e.innerText.includes('全蓋')).querySelectorAll('button')].find(e => e.innerText === '不算').click()); await A.ok('已更新'); await A.p.$$eval('.rnd', a => a.at(-1).click()); await A.see('全蓋'); assert.match(await sum(), /大華 \+90/); await A.sel('[data-a=close]'); await A.tap('記一局'); assert.doesNotMatch(await A.p.$eval('dialog', e => e.innerText), /全蓋/); await A.sel('[data-a=close]');
});
test('中途換玩法：之前記的那幾局不變，照原本的玩法改', async () => {
  await A.tap('第 4 場', '[data-a=gPick]'); await A.tap('場次設定'); await pick('自己記分'); await A.ok('已更新'); assert.match(await main(), /第 1 局・抓輸家/); await A.sel('.rnd'); await A.see('輸了'); await A.sel('[data-a=close]'); await A.tap('記一局'); await A.see('加起來剛好是 0'); await A.sel('[data-a=close]');
});
test('整段測試沒有程式錯誤', () => assert.deepEqual(errs, []));
