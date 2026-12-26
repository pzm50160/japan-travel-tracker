// 想去清單投票：畫面、改票、同時投、統計、提醒、定案
import { test, before, after } from 'node:test'; import assert from 'node:assert/strict'; import { P, launch, wait, errs, over } from './phone.mjs'; import { start } from './server.mjs'; import * as C from '../v2/core.js';
const PORT = 6117, URL_ = `http://localhost:${PORT}/v2/`, today = C.local(new Date()); let S, B, A, G;
const doc = (id, kind, data) => S.db.query(`insert into trip_docs(trip_id,id,kind,data) values('t1',$1,$2,$3)`, [id, kind, JSON.stringify(data)]), votes = async () => (await S.db.query(`select id,data from trip_docs where kind='vote' and not deleted order by id`)).rows.map(r => [r.id, r.data.v || 'yes']);
const card = (p, n) => p.p.evaluate(n => [...document.querySelectorAll('.wish')].find(x => x.querySelector('h3').textContent === n)?.innerText, n), cast = async (p, n, v) => { await p.p.evaluate((n, v) => [...document.querySelectorAll('.wish')].find(x => x.querySelector('h3').textContent === n).querySelector(`[data-v=${v}]`).click(), n, v); await wait(120); /* 等 App 開始存，不然會把投票前的「已同步」當成存好了 */ }, on = (p, n) => p.p.evaluate(n => [...[...document.querySelectorAll('.wish')].find(x => x.querySelector('h3').textContent === n).querySelectorAll('[data-a=vote][aria-pressed=true]')].map(b => b.dataset.v), n);
before(async () => {
  S = await start(PORT); B = await launch(); await S.db.query(`insert into trips (id,name,start_date,end_date,budget,rate,invite_code) values ('t1','四人旅行',$1,$2,0,0.2,'VOTE77')`, [today, C.addDay(today, 3)]); await S.db.exec(`insert into members (id,trip_id,name,emoji) values ('m1','t1','阿明','😎'),('m2','t1','小美','👩'),('m3','t1','大華','🧔')`);
  for (const [u, m, r] of [[S.a.id, 'm1', 'owner'], [S.b.id, 'm2', 'member']]) await S.db.query(`insert into user_trips (user_id,trip_id,member_id,role) values ($1,'t1',$2,$3)`, [u, m, r]);
  await doc('w1', 'wish', { t: '小樽運河', by: 'm1', o: 1 }); await doc('w2', 'wish', { t: '流冰館', by: 'm1', o: 2 }); await doc('vote:w2:m3', 'vote', { w: 'w2', by: 'm3' });
  const open = async (n, e) => { const p = await P.open(n, B, URL_); await p.login(e); await p.tap('四人旅行'); await wait(500); await p.go('wish'); return p; }; A = await open('甲', 'a@test.test'); G = await open('乙', 'b@test.test');
});
after(async () => { await B?.close(); S?.close(); });
test('三種票都能投，再按一次取消，按別的就改票；一個人只有一票', async () => {
  await cast(A, '小樽運河', 'no'); await A.synced(); assert.deepEqual(await votes(), [['vote:w1:m1', 'no'], ['vote:w2:m3', 'yes']]); assert.match(await card(A, '小樽運河'), /有人不想去[^]*不想去 1：阿明/); assert.deepEqual(await on(A, '小樽運河'), ['no']);
  await cast(A, '小樽運河', 'yes'); await A.synced(); assert.deepEqual((await votes())[0], ['vote:w1:m1', 'yes']); await cast(A, '小樽運河', 'ok'); await A.synced(); assert.deepEqual((await votes())[0], ['vote:w1:m1', 'ok']); await cast(A, '小樽運河', 'ok'); await A.synced(); assert.equal((await votes()).length, 1); assert.deepEqual(await on(A, '小樽運河'), []);
});
test('兩個人同時投：都算到；以前投的票還在，算想去', async () => { await Promise.all([cast(A, '流冰館', 'yes'), cast(G, '流冰館', 'yes')]); await A.synced(); await G.synced(); await A.sync(); await G.sync(); for (const p of [A, G]) assert.match(await card(p, '流冰館'), /大家都想去[^]*想去 3：阿明、小美、大華/); });
test('統計：依票數排名，寫出我還有幾個沒投；投票時卡片不會跑位置', async () => {
  const order = () => A.p.$$eval('.wish h3', a => a.map(e => e.textContent)), rank = () => A.p.$$eval('#tally .li .g', a => a.map(e => e.childNodes[0].textContent)); assert.deepEqual(await order(), ['小樽運河', '流冰館']); assert.deepEqual(await rank(), ['流冰館', '小樽運河']); assert.match(await A.p.$eval('#tally', e => e.innerText), /2 個地方，你還有 1 個沒投/);
  await A.shot('170投票'); await cast(A, '小樽運河', 'no'); await cast(G, '小樽運河', 'ok'); await A.synced(); await G.synced(); await A.sync(); assert.match(await A.p.$eval('#tally', e => e.innerText), /2 個地方，你都投完了/); assert.match(await card(A, '小樽運河'), /都可以 1：小美[^]*不想去 1：阿明[^]*還沒投 1：大華/); assert.deepEqual(await order(), ['小樽運河', '流冰館']); assert.ok(await over(A) <= 1); await A.shot('171投票二');
});
test('提醒還沒投的人：傳出去的文字有名字和地方；大家都投完就沒有這個按鈕', async () => {
  await A.p.evaluate(() => { navigator.share = async d => { window.sh = d.text; }; }); await A.tap('提醒還沒投的人'); const t = await A.p.evaluate(() => window.sh); assert.match(t, /大華：小樽運河/); assert.match(t, /join=VOTE77/); await doc('vote:w1:m3', 'vote', { w: 'w1', by: 'm3' }); await A.sync(); assert.equal(await A.p.$('[data-a=voteAsk]'), null);
});
const says = (p, n) => p.p.evaluate(n => [...[...document.querySelectorAll('.wish')].find(x => x.querySelector('h3').textContent === n).querySelectorAll('.says p')].map(e => e.innerText.replace(/\s+/g, ' ').trim()), n), sayBtn = (p, n) => p.p.evaluate(n => { const b = [...document.querySelectorAll('.wish')].find(x => x.querySelector('h3').textContent === n).querySelector('[data-a=voteSay]'); if (b) b.click(); return b?.innerText.trim() || ''; }, n);
test('投完可以寫一句意見：沒投的時候沒有這個按鈕；旅伴看得到是誰寫的、投什麼', async () => {
  await cast(A, '流冰館', 'yes'); await A.synced(); assert.equal(await sayBtn(A, '流冰館'), '', '取消投票後沒有票，不能寫'); await cast(A, '流冰館', 'yes'); await A.synced();
  assert.match(await sayBtn(A, '小樽運河'), /說說為什麼/); await A.fill('say', '冬天太冷了，<b>下次</b>再去'); await A.shot('172寫意見'); await A.ok('已儲存'); await A.synced(); await G.sync(); assert.deepEqual(await says(G, '小樽運河'), ['阿明（不想去）冬天太冷了，<b>下次</b>再去']); assert.deepEqual(await says(G, '流冰館'), []); await sayBtn(G, '小樽運河'); await G.fill('say', '時間夠就去'); await G.ok('已儲存'); await G.synced(); await A.sync(); assert.equal((await says(A, '小樽運河')).length, 2); assert.ok(await over(A) <= 1); await A.shot('173意見');
});
test('改票不會弄丟意見；改成空白就拿掉；取消投票時意見一起收回，按復原會回來', async () => {
  await cast(A, '小樽運河', 'ok'); await A.synced(); assert.equal((await says(A, '小樽運河'))[0], '阿明（都可以）冬天太冷了，<b>下次</b>再去'); await cast(A, '小樽運河', 'ok'); await A.see('你寫的意見也一起收回'); assert.equal((await says(A, '小樽運河')).length, 1); await A.tap('復原'); await A.synced(); assert.equal((await says(A, '小樽運河')).length, 2);
  assert.match(await sayBtn(A, '小樽運河'), /修改/); await A.fill('say', ' '); await A.ok('已儲存'); await A.synced(); assert.deepEqual(await says(A, '小樽運河'), ['小美（都可以）時間夠就去']); await cast(A, '小樽運河', 'no'); await A.synced(); await G.sync();
});
// 有人提了新地方，旅伴不用自己去翻清單就要發現
const bar = p => p.p.$eval('#app .votebar[href="#wish"]', e => e.innerText.replace(/\s+/g, ' ')).catch(() => null), cnt = p => p.p.$eval('#nav .cnt', e => e.textContent).catch(() => null), addWish = async (p, n) => { await p.go('wish'); await p.tap('＋ 新增想去'); await p.fill('t', n); await p.ok('已儲存'); await p.synced(); };
test('有人提了想去的地方：旅伴停在首頁，不用重開就看到是誰提的，「更多」也有數字；提的人自己不會被提醒', async () => {
  await G.go('today'); assert.equal(await bar(G), null); assert.equal(await cnt(G), null); await addWish(A, '野付半島'); await G.see('野付半島', 20000); /* 沒有即時通知時，每 15 秒也會自己更新 */ assert.match(await bar(G), /阿明.*野付半島.*投票/); assert.equal(await cnt(G), '1'); await G.shot('172首頁投票'); assert.ok(await over(G) <= 1);
  await A.go('today'); await wait(300); assert.equal(await bar(A), null); assert.equal(await cnt(A), null);
});
test('兩個以上寫總數；別的頁面也看得到數字；清單那一列也寫幾個等你投', async () => { await addWish(A, '<b>怪名字</b>'); await G.sync(); await G.go('today'); await wait(300); assert.match(await bar(G), /2 個地方等你投票/); await G.go('money'); assert.equal(await cnt(G), '2'); await G.go('more'); await G.see('2 個等你投票'); await G.shot('173更多'); });
test('點首頁的提醒直接到投票的地方；投完就消失；取消投票會再出現', async () => { await G.go('today'); await G.sel('#app .votebar[href="#wish"]'); await G.see('投票統計'); await cast(G, '野付半島', 'no'); await cast(G, '<b>怪名字</b>', 'ok'); await G.synced(); assert.equal(await cnt(G), null); await G.go('today'); await wait(300); assert.equal(await bar(G), null); await G.go('wish'); await cast(G, '野付半島', 'no'); await G.synced(); assert.equal(await cnt(G), '1'); });
test('提出後可以馬上傳給旅伴；修改舊的不會再問', async () => {
  await A.p.evaluate(() => { navigator.share = async d => { window.sh = d.text; }; }); await addWish(A, '神之子池'); await A.tap('傳給旅伴'); const t = await A.p.evaluate(() => window.sh); assert.match(t, /阿明.*神之子池/); assert.match(t, /join=VOTE77/);
  await A.p.evaluate(() => [...document.querySelectorAll('.wish')].find(x => x.querySelector('h3').textContent === '神之子池').querySelector('[data-a=wish]').click()); await wait(400); await A.fill('note', '夏天才開'); await A.ok('已儲存'); assert.doesNotMatch(await A.text(), /傳給旅伴/);
  for (const n of ['野付半島', '<b>怪名字</b>', '神之子池']) await S.db.query(`update trip_docs set deleted=true, updated_at=now() where trip_id='t1' and (data->>'t'=$1 or data->>'w' in (select id from trip_docs where data->>'t'=$1))`, [n]); await A.sync(); await G.sync();
});
test('決定要去：排進行程後，從清單拿掉，票也一起清掉；別的地方不受影響', async () => { await A.p.evaluate(() => [...document.querySelectorAll('.wish')].find(x => x.querySelector('h3').textContent === '流冰館').querySelector('[data-a=wishPlan]').click()); await A.ok('行程已儲存'); await A.synced(); const [{ data: pl }] = (await S.db.query(`select data from trip_docs where kind='poll' and not deleted`)).rows; assert.equal(pl.t, '流冰館'); assert.ok(pl.v.length, '投票的結果要留下來'); await A.go('memoir'); await A.p.$$eval('.fold', a => a.forEach(d => { d.open = true; })); assert.match(await A.app(), /決定去流冰館/); await A.go('wish'); assert.equal(await card(A, '流冰館'), undefined); assert.deepEqual((await votes()).map(v => v[0]), ['vote:w1:m1', 'vote:w1:m2', 'vote:w1:m3']); });
test('封存的旅程：看得到結果，不能投', async () => { await S.db.query(`update trips set archived=true where id='t1'`); await A.sync(); assert.equal(await A.p.$('[data-a=vote],[data-a=wishPlan],[data-a=voteAsk],[data-a=voteSay]'), null); assert.deepEqual(await says(A, '小樽運河'), ['小美（都可以）時間夠就去']); assert.match(await card(A, '小樽運河'), /不想去 1：阿明/); });
test('整段測試沒有程式錯誤', () => assert.deepEqual(errs, []));
