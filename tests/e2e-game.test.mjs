// 牌局的樣子（頒獎台、圖示、每局卡片）與會話卡放大後的位置
import { test, before, after } from 'node:test'; import assert from 'node:assert/strict';
import { P, launch, wait, errs, over } from './phone.mjs'; import { start } from './server.mjs'; import * as C from '../v2/core.js';
const PORT = 6108, today = C.local(new Date()); let S, B, A; const doc = (id, kind, data) => S.db.query(`insert into trip_docs(trip_id,id,kind,data) values('t1',$1,$2,$3)`, [id, kind, JSON.stringify(data)]);
const pods = () => A.p.$$eval('.podium .step', l => l.map(e => ({ rank: e.dataset.rank, txt: e.innerText.replace(/\s+/g, ' '), crown: !!e.querySelector('.crown'), h: e.querySelector('.base').offsetHeight })));
before(async () => {
  S = await start(PORT); B = await launch();
  await S.db.query(`insert into trips (id,name,start_date,end_date,budget,rate,invite_code) values ('t1','牌友旅行',$1,$1,100000,0.2,'GAME77')`, [today]);
  await S.db.exec(`insert into members (id,trip_id,name,emoji) values ('m1','t1','阿明','😎'),('m2','t1','小美','👩'),('m3','t1','大華','🧔'),('m4','t1','小安','👧')`); await S.db.query(`insert into user_trips (user_id,trip_id,member_id,role) values ($1,'t1','m1','owner')`, [S.a.id]);
  A = await P.open('甲', B, `http://localhost:${PORT}/v2/`); await A.login('a@test.test'); await A.tap('牌友旅行', '[data-a=pick]'); await A.synced();
});
after(async () => { await B?.close(); S?.close(); });
test('還沒有牌局：有圖案，不是空白一片；按了能建立', async () => { await A.go('game'); assert.ok(await A.p.$('.felt svg')); await A.see('還沒有牌局'); await A.shot('130牌局空'); await A.tap('建立第一個場次'); for (const n of ['阿明', '小美', '大華', '小安']) await A.tap(n, 'dialog .chips button'); await A.ok('已建立'); await A.see('還沒有玩家'); });
test('加了玩家但還沒開打：先看到誰在牌桌上，不排名次', async () => { await A.sel('[data-a=gPl]'); for (const n of ['阿明', '小美', '大華', '小安']) await A.tap(n); await A.ok('已加入 4 位'); await A.see('按「記一局」開始'); assert.equal((await pods()).length, 0); assert.equal((await A.p.$$('.seats .av')).length, 4); await A.synced(); });
test('頒獎台：第一名在中間、最高、戴皇冠；名次和分數正確', async () => {
  const g = (await S.db.query(`select id,data from trip_docs where kind='game'`)).rows[0], [a, b, c, d] = g.data.players.map(p => p.id); for (const [i, s] of [[1, [30, -10, -15, -5]], [2, [20, -5, -10, -5]], [3, [-12, 24, -6, -6]]]) await doc('r:' + i, 'round', { g: g.id, o: i, date: today, s: { [a]: s[0], [b]: s[1], [c]: s[2], [d]: s[3] } });
  await A.sync(); await A.go('game'); const p = await pods(); assert.deepEqual(p.map(x => x.rank), ['2', '1', '3']); assert.match(p[1].txt, /阿明.*\+38/); assert.match(p[0].txt, /小美.*\+9/); assert.match(p[2].txt, /小安.*-16/); assert.deepEqual(p.map(x => x.crown), [false, true, false]); assert.ok(p[1].h > p[0].h && p[0].h > p[2].h); assert.ok(await over(A) <= 1); await A.shot('131牌局');
});
test('紀錄之最有圖示和頭像；每局卡片列出每個人的頭像和分數，贏家有皇冠', async () => {
  const box = await A.p.$$eval('.gs>div', l => l.map(e => [e.innerText.replace(/\s+/g, ' '), !!e.querySelector('svg'), e.querySelectorAll('.av').length])); assert.ok(box.length >= 4); for (const [t, s, n] of box) { assert.ok(s, t); assert.ok(n >= 1, t); } assert.ok(box.some(x => /最長連勝.*2 連勝/.test(x[0])));
  const r = await A.p.$$eval('.rnd', l => l.map(e => [e.innerText.replace(/\s+/g, ' '), e.querySelectorAll('.av').length, e.querySelectorAll('.crown').length])); assert.equal(r.length, 3); assert.match(r[0][0], /第 3 局/); assert.match(r[0][0], /小美 \+24/); assert.equal(r[0][1], 4); assert.equal(r[0][2], 1); await A.p.evaluate(() => scrollTo(0, 700)); await A.shot('132牌局下半');
});
test('同分的人名次一樣，也都站得上台；只有兩個人也正常', async () => {
  await S.db.query(`update trip_docs set deleted=true, updated_at=now() where kind='round' and id in ('r:2','r:3')`); const g = (await S.db.query(`select data from trip_docs where kind='game'`)).rows[0].data.players.map(p => p.id); await S.db.query(`update trip_docs set data=jsonb_set(data,'{s}',$1::jsonb), updated_at=now() where id='r:1'`, [JSON.stringify({ [g[0]]: 10, [g[1]]: 10, [g[2]]: -20 })]);
  await A.sync(); await A.go('game'); const p = await pods(); assert.equal(p.filter(x => x.rank === '1').length, 2); assert.equal(p.filter(x => x.crown).length, 2);
  await A.tap('＋', '[data-a=gNew]'); await A.tap('大華', 'dialog .chips button'); await A.tap('小安', 'dialog .chips button'); await A.ok('已建立'); await A.tap('記一局'); await A.tap('贏家'); assert.ok(await A.p.$('dialog .gr.win .crown'), '選贏家會戴皇冠'); await A.p.$$eval('.gr input', l => { const e = l.find(x => !x.readOnly); e.value = -8; e.dispatchEvent(new Event('input', { bubbles: true })); }); await A.ok('已記錄這一局'); assert.deepEqual((await pods()).map(x => x.rank), ['2', '1']); assert.ok(await over(A) <= 1);
});
test('會話卡放大：出現在畫面正中間，字夠大；一般視窗還是在下面', async () => {
  await A.go('phrases'); await A.sel('[data-a=show]'); await wait(350); const r = await A.p.$eval('dialog', e => { const b = e.getBoundingClientRect(); return { t: b.top, b: innerHeight - b.bottom, l: b.left, r: innerWidth - b.right, f: parseFloat(getComputedStyle(e.querySelector('.show b')).fontSize) }; }); assert.ok(Math.abs(r.t - r.b) <= 2 && r.t > 40, `上下要一樣寬 ${JSON.stringify(r)}`); assert.ok(Math.abs(r.l - r.r) <= 2 && r.l > 4); assert.ok(r.f >= 30); await A.shot('133會話卡'); await A.sel('[data-a=close]');
  await A.tap('記帳', 'nav button'); await wait(200); assert.ok(await A.p.$eval('dialog', e => innerHeight - e.getBoundingClientRect().bottom) <= 1); await A.sel('[data-a=close]');
});
test('會話卡：很長的句子不會超出畫面，還是在中間', async () => { await A.go('phrases'); await A.p.$eval('[data-a=show]', e => { e.dataset.x = 'とても長い文章です。'.repeat(30); }); await A.sel('[data-a=show]'); await wait(300); const r = await A.p.$eval('dialog', e => { const b = e.getBoundingClientRect(); return [b.top, innerHeight - b.bottom]; }); assert.ok(r[0] >= 0 && r[1] >= 0 && Math.abs(r[0] - r[1]) <= 2, r.join()); assert.ok(await over(A) <= 1); await A.sel('[data-a=close]'); });
test('會話卡可以唸給對方聽：用當地語言唸', async () => { await A.p.evaluate(() => { window.said = []; speechSynthesis.speak = u => window.said.push([u.text, u.lang]); }); await A.go('phrases'); const w = await A.p.$eval('[data-a=show]', e => e.dataset.x); await A.sel('[data-a=show]'); await A.tap('唸給對方聽'); assert.deepEqual(await A.p.evaluate(() => window.said), [[w, 'ja-JP']]); await A.sel('[data-a=close]'); });
test('整段測試沒有程式錯誤', () => assert.deepEqual(errs, []));
