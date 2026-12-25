// 說一句話記帳的畫面：打字、麥克風、預覽、修改、一次存好幾筆
import { test, before, after } from 'node:test'; import assert from 'node:assert/strict';
import { P, launch, wait, errs, over, trip } from './phone.mjs'; import { start } from './server.mjs'; import * as C from '../v2/core.js';
const PORT = 6101, today = C.local(new Date()); let S, B, A; const rows = async (q, a) => (await S.db.query(q, a)).rows, exps = () => rows('select * from expenses order by created_at, sort_order');
const open = async () => { await A.go('today'); await A.tap('記帳', 'nav button'); await A.tap('用說的'); await A.see('說一句話就記帳'); };
// 假的語音辨識：真的麥克風只能在手機上試，這裡確認程式有照規格接
const fakeMic = () => A.p.evaluate(() => { window.webkitSpeechRecognition = window.SpeechRecognition = class { start() { window.mic = this; window.micOn = true; } stop() { window.micOn = false; this.onend?.(); } abort() { this.stop(); } }; window.hear = (list) => window.mic.onresult({ resultIndex: 0, results: list.map(([t, f]) => Object.assign([{ transcript: t }], { isFinal: f })) }); });
before(async () => { S = await start(PORT); B = await launch(); A = await P.open('甲', B, `http://localhost:${PORT}/v2/`); await A.login('a@test.test'); await trip(A, '說話之旅', '日圓'); await A.go('info'); await A.sel('[data-a=mem]:not([data-id])'); await A.fill('n', '小美'); await A.ok('已儲存'); await A.synced(); });
after(async () => { await B?.close(); S?.close(); });

test('打一句話：馬上看到聽成什麼，按儲存就記好', async () => {
  await open(); await A.fill('txt', '晚餐拉麵三千二，小美付'); await A.see('¥3,200'); assert.equal(await A.p.$eval('[data-f="s0.name"]', e => e.value), '晚餐拉麵'); await A.shot('90用說的'); assert.ok(await over(A) <= 1); await A.ok('已記好 1 筆'); await A.synced();
  const [e] = await exps(), m = await rows(`select id from members where name='小美'`); assert.equal(+e.amount, 3200); assert.equal(e.payer_id, m[0].id); assert.equal(e.name, '晚餐拉麵'); assert.equal(e.cat, '餐飲'); assert.equal(e.date.toLocaleDateString ? C.local(e.date) : e.date, today); assert.ok(+e.amount_twd > 0, '台幣金額要固定下來'); assert.equal(e.split_mode, 'equal'); assert.equal(Object.keys(e.participants).length, 2);
});
test('一次說三筆：可以改名稱、金額、分給誰，也可以拿掉一筆；復原會一起消失', async () => {
  const n = (await exps()).length; await open(); await A.fill('txt', '早餐500，門票兩千刷卡，計程車1800'); await A.see('聽到 3 筆'); await A.fill('s0.amt', '550'); await A.fill('s0.name', '飯店早餐'); await A.p.select('[data-f="s1.split"]', (await rows(`select id from members where name='小美'`))[0].id); await A.p.$$eval('[data-a=sayDel]', l => l[2].click()); await wait(150); await A.see('聽到 2 筆'); await A.see('¥2,550'); await A.ok('已記好 2 筆'); await A.synced();
  const a = await exps(); assert.equal(a.length, n + 2); const x = a.find(e => e.name === '飯店早餐'), y = a.find(e => e.name === '門票'); assert.equal(+x.amount, 550); assert.equal(y.pay, '信用卡'); assert.equal(Object.keys(y.participants).length, 1);
  await A.tap('復原', '#toast button'); await wait(300); await A.synced(); assert.equal((await exps()).length, n);
});
test('聽不出金額時：不能存，會說要怎麼講', async () => { await open(); await A.fill('txt', '今天好累'); await A.see('還沒聽到金額'); await A.ok(); assert.match(await A.text(), /［視窗］/); await A.sel('[data-a=close]'); });
test('講到一半關掉：內容留著，可以打開繼續', async () => { await open(); await A.fill('txt', '宵夜800'); await A.sel('[data-a=close]'); await A.see('還沒儲存'); await A.tap('打開', '#toast button'); await A.see('¥800'); assert.equal(await A.p.$eval('[data-f=txt]', e => e.value), '宵夜800'); await A.fill('txt', ''); await A.sel('[data-a=close]'); });
test('一樣金額的帳旅伴已經記過：先提醒，再按一次才存', async () => {
  const m = await rows(`select id from members where name='小美'`), t = await rows('select id from trips'); await S.db.query(`insert into expenses(id,trip_id,name,amount,amount_twd,currency,date,payer_id,split_mode,participants,created_by,cat,pay) values('twin1',$1,'溫泉',1234,259,'JPY',$2,$3,'payer','{}',$3,'門票','現金')`, [t[0].id, today, m[0].id]); await A.sync();
  await open(); await A.fill('txt', '泡湯1234'); await A.ok('已經記了一筆一樣金額'); await A.ok('已記好 1 筆'); await A.synced(); assert.equal((await rows('select 1 from expenses where amount=1234')).length, 2);
});
test('麥克風：按下開始聽、邊說邊出現文字、停頓不會切壞、再按就停', async () => {
  await fakeMic(); await open(); await A.sel('[data-a=mic]'); assert.equal(await A.p.evaluate(() => window.micOn && window.mic.lang), 'zh-TW'); await A.see('正在聽'); await A.p.evaluate(() => hear([['早餐五', false]])); await A.p.evaluate(() => hear([['早餐五百', true], ['計程車一千八', true]])); await A.see('聽到 2 筆'); await A.sel('[data-a=mic]'); assert.equal(await A.p.evaluate(() => window.micOn), false); await A.see('按一下開始說');
  await A.sel('[data-a=mic]'); await A.p.evaluate(() => hear([['咖啡四百八', true]])); await A.see('聽到 3 筆'); await A.shot('91麥克風'); await A.ok('已記好 3 筆'); await A.synced(); assert.equal(await A.p.evaluate(() => window.micOn), false, '存完要關掉麥克風'); assert.equal((await rows(`select 1 from expenses where name='咖啡' and amount=480`)).length, 1);
});
test('麥克風出錯要用中文說明，關掉視窗要停止聽', async () => {
  await open(); for (const [k, t] of [['not-allowed', '沒有麥克風的權限'], ['network', '語音辨識需要網路'], ['no-speech', '沒有聽到聲音']]) { await A.sel('[data-a=mic]'); await A.p.evaluate(k => { window.mic.onerror({ error: k }); window.mic.onend(); }, k); await A.see(t); }
  await A.sel('[data-a=mic]'); await A.sel('[data-a=close]'); assert.equal(await A.p.evaluate(() => window.micOn), false);
});
test('手機不支援語音時，沒有麥克風按鈕，教他用鍵盤的麥克風', async () => { await A.p.evaluate(() => { window.webkitSpeechRecognition = window.SpeechRecognition = undefined; }); await open(); assert.equal(await A.p.$('[data-a=mic]'), null); await A.see('鍵盤上的麥克風'); await A.sel('[data-a=close]'); });
test('封存的旅程不能用說的記帳', async () => { await A.go('info'); await A.tap('封存旅程'); await A.ok('旅程已封存'); await A.synced(); await A.tap('記帳', 'nav button'); await A.see('不能新增花費'); await A.go('info'); await A.tap('解除封存'); await A.synced(); });
test('整段測試沒有程式錯誤', () => assert.deepEqual(errs, []));
