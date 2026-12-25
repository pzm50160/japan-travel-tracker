// 參考其他旅遊 App 加的功能：算式、匯率、公費、天氣、行事曆、想去清單、票券夾、搜尋、深色
import { test, before, after } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'fs'; import os from 'os'; import path from 'path';
import { P, launch, wait, errs, trip } from './phone.mjs'; import { start } from './server.mjs'; import * as C from '../v2/core.js';
const PORT = 5699, URL_ = `http://localhost:${PORT}/v2/`; let S, B, A, G, jpg; const rows = async (q, a) => (await S.db.query(q, a)).rows, today = C.local(new Date()), docs = async k => (await rows('select data from trip_docs where kind=$1 and not coalesce(deleted,false)', [k])).map(r => r.data);
const last = async () => (await rows('select * from expenses order by created_at desc limit 1'))[0];
const grab = P => P.p.evaluate(() => { window.got = []; HTMLAnchorElement.prototype.click = function () { if (this.download) window.got.push(fetch(this.href).then(async r => ({ name: this.download, text: await r.text() }))); }; Object.defineProperty(navigator, 'share', { configurable: true, value: async x => { window.shared = x.text; } }); });
const got = async P => { await P.p.waitForFunction(() => window.got.length, { timeout: 5000 }); return P.p.evaluate(async () => (await Promise.all(window.got.splice(0))).at(-1)); };
const exp = async (p, amt, name, more) => { await p.tap('記帳', 'nav button'); await p.fill('amt', amt); await p.fill('name', name); await more?.(); await p.ok('已儲存'); await p.synced(); };
before(async () => {
  S = await start(PORT); B = await launch(); A = await P.open('甲', B, URL_); jpg = path.join(os.tmpdir(), 'trip-plus.jpg'); fs.writeFileSync(jpg, await A.p.screenshot({ type: 'jpeg' })); await A.login('a@test.test');
  await A.tap('建立新旅程'); await A.fill('name', '網走'); await A.fill('start', today); await A.fill('end', C.addDay(today, 3)); await A.fill('me', '阿明'); await A.fill('rate', 0.2); await A.fill('budget', 100000); await A.ok('旅程已建立'); await A.synced();
  const [{ invite_code }] = await rows('select invite_code from trips'); G = await P.open('乙', B, URL_); await G.tap('免註冊，用邀請碼加入'); await G.see('邀請碼'); await wait(300); await G.fill('code', invite_code); await G.ok('你是哪一位'); await G.tap('都不是，新增我'); await G.fill('name', '小美'); await G.ok('已加入'); await G.synced(); await A.sync();
});
after(async () => { await B?.close(); S?.close(); fs.existsSync(jpg) && fs.unlinkSync(jpg); });

test('金額可以打算式，存進去的是算好的數字；算式不完整會擋下來', async () => {
  await A.tap('記帳', 'nav button'); await A.fill('amt', '1200'); await A.tap('＋', '[data-a=op]'); await A.fill('amt', '1200+'); await A.fill('name', '早餐'); await A.ok(); await A.see('算式不完整'); await A.fill('amt', '1200+350*2'); await A.see('＝ ¥1,900'); await A.shot('50算式'); await A.ok('已儲存'); await A.synced(); const e = await last(); assert.equal(+e.amount, 1900); assert.equal(+e.amount_twd, 380);
});
test('退款：按一下變成負數，分攤會退回去', async () => {
  await exp(A, 900, '退稅', () => A.tap('退款')); assert.equal(+(await last()).amount, -900); await A.go('money'); await A.see('退款'); await A.see('−¥900');
});
test('沒存就關掉記帳，內容會留著；可以清空重填', async () => {
  await A.tap('記帳', 'nav button'); await A.fill('amt', 777); await A.fill('name', '寫到一半'); await A.sel('[data-a=close]'); await A.see('先幫你留著'); await A.tap('記帳', 'nav button'); assert.equal(await A.p.$eval('#f-amt', e => e.value), '777'); await A.tap('清空重填'); assert.equal(await A.p.$eval('#f-amt', e => e.value), ''); await A.sel('[data-a=close]'); await A.tap('記帳', 'nav button'); assert.equal(await A.p.$eval('#f-amt', e => e.value), ''); await A.sel('[data-a=close]');
});
test('常記的項目一按就帶入；可以照舊的再記一筆；旅伴記過一樣的會先提醒', async () => {
  await A.tap('記帳', 'nav button'); await A.tap('早餐', '[data-a=often]'); assert.equal(await A.p.$eval('[data-f=name]', e => e.value), '早餐'); await A.fill('amt', 500); await A.ok('已儲存'); await A.synced();
  await A.go('money'); await A.tap('早餐', '.exp'); await A.tap('照這筆再記一筆'); await A.see('記一筆'); await A.fill('amt', 640); await A.ok('已儲存'); await A.synced(); assert.equal((await rows('select id from expenses')).length, 4);
  await G.sync(); await G.tap('記帳', 'nav button'); await G.fill('amt', 640); await G.fill('name', '早飯'); await G.ok(); await G.see('一樣金額'); await G.ok('已儲存'); await G.synced(); assert.equal((await rows('select id from expenses')).length, 5);
});
test('一鍵帶入今天的匯率；連不上時說清楚，不會改掉原本的', async () => {
  await A.go('info'); await A.tap('修改旅程'); await A.tap('今天的匯率'); await A.see('查不到'); assert.equal(await A.p.$eval('[data-f=rate]', e => e.value), '0.2'); S.ext.fx = { result: 'success', rates: { TWD: 0.204384 } }; await A.tap('今天的匯率'); await A.p.waitForFunction(() => document.querySelector('[data-f=rate]').value === '0.2044'); await A.sel('[data-a=close]'); assert.ok(S.log.some(x => x.startsWith('EXT fx')));
});
test('匯率換算：兩邊都能打，也能打算式', async () => {
  await A.go('conv'); await A.p.type('#cA', '1000+500'); assert.equal(await A.p.$eval('#cB', e => e.value), '300'); await A.p.$eval('#cB', e => { e.value = '100'; e.dispatchEvent(new Event('input', { bubbles: true })); }); assert.equal(await A.p.$eval('#cA', e => e.value), '500'); await A.shot('51換算');
});
test('公費：每人先繳，記帳選公費付，餘額正確，結算文字傳得出去', async () => {
  await A.go('money'); await A.tap('分攤'); await A.tap('＋ 收公費'); await A.fill('amt', 1000); await A.ok('已記下'); await A.synced(); assert.equal((await docs('settle')).length, 2); await A.see('還剩 NT$2,000');
  await exp(A, 4000, '晚餐', async () => { await A.p.$$eval('dialog details', a => a.forEach(d => { d.open = true; })); await A.tap('公費', '[data-k=by]'); }); assert.equal((await last()).payer_id, 'fund'); await A.see('還剩 NT$1,200'); await A.shot('52公費'); await grab(A); await A.tap('傳給旅伴'); assert.match(await A.p.evaluate(() => window.shared), /公費 → /);
  await A.tap('紀錄'); await A.see('公費付');
});
test('只算我的份：統計用分攤到的金額', async () => {
  await A.tap('統計'); const all = await A.p.$eval('h1', e => e.innerText); await A.tap('只算我的份'); const my = await A.p.$eval('h1', e => e.innerText); assert.notEqual(all, my); const n = s => +s.replace(/[^\d]/g, ''); assert.ok(Math.abs(n(all) - 2 * n(my)) <= 4, all + ' ' + my); await A.tap('全部人'); await grab(A); await A.tap('匯出帳目'); const f = await got(A); assert.match(f.name, /\.csv$/); assert.match(f.text, /晚餐/); await A.tap('紀錄');
});
test('天氣：查地點、選一個、看得到預報；換一天也有', async () => {
  S.ext.geo = [{ display_name: '網走市, 北海道, 日本', lat: '44.02', lon: '144.27' }]; S.ext.wx = q => { const t = []; for (let d = q.get('start_date'); d <= q.get('end_date'); d = C.addDay(d, 1)) t.push(d); return { daily: { time: t, weather_code: t.map(() => 75), temperature_2m_max: t.map(() => -3.4), temperature_2m_min: t.map(() => -11.6), precipitation_probability_max: t.map(() => 80) } }; };
  await A.go('plan'); await A.tap('這天的天氣'); await A.fill('q', '網走'); await A.ok(); await A.see('北海道'); assert.ok(S.log.some(x => x.startsWith('EXT geo') && x.includes('countrycodes=jp%2Ctw')), '頭尾幾天在台灣，也要找得到'); await A.tap('網走市'); await A.ok('大雪'); assert.match(await A.app(), /−3°.*−12°/s); await A.shot('53天氣'); await A.synced(); assert.equal((await docs('wx'))[0].lat, 44.02); await A.go('today'); await A.see('大雪');
});
test('想去清單：每個人投自己的票，不會互相蓋掉；排進行程後就從清單拿掉', async () => {
  await A.go('wish'); await A.tap('＋ 新增想去'); await A.fill('t', '流冰館'); await A.ok('已儲存'); await A.synced(); await G.sync(); await G.go('wish'); await Promise.all([A.sel('[data-a=vote][data-v=yes]'), G.sel('[data-a=vote][data-v=yes]')]); await A.synced(); await G.synced(); assert.equal((await docs('vote')).length, 2); await A.sync(); await A.see('想去 2：'); await A.shot('54想去');
  await A.tap('決定要去'); await A.ok('行程已儲存'); await A.synced(); assert.deepEqual(await docs('wish'), []); assert.equal((await docs('vote')).length, 0); assert.ok((await docs('item')).some(i => i.txt === '流冰館'));
});
test('行事曆檔、整天路線、傳給旅伴', async () => {
  for (const n of ['網走監獄', '天都山']) { await A.go('plan'); await A.tap('＋ 新增行程'); await A.fill('t', '10:00'); await A.fill('txt', n); await A.p.$$eval('dialog details', a => a.forEach(d => { d.open = true; })); await A.fill('sp.name', n); await A.ok('行程已儲存'); }
  await A.synced(); assert.match(await A.p.$$eval('a[href*="maps/dir"]', a => decodeURIComponent(a[0].href)), /網走監獄.*天都山|天都山.*網走監獄/); await grab(A); await A.tap('傳給旅伴'); assert.match(await A.p.evaluate(() => window.shared), /10:00 網走監獄/); await A.tap('航班與住宿'); await A.tap('手機行事曆'); const f = await got(A); assert.match(f.name, /\.ics$/); assert.match(f.text, /SUMMARY:網走監獄/); await A.tap('每日行程');
});
test('待辦可以指定誰負責、什麼時候前要做完，過期會標出來', async () => {
  await A.go('todo'); await A.tap('＋ 新增一個分類'); await A.fill('title', '出發前'); await A.ok('已儲存'); await A.tap('＋ 新增項目'); await A.fill('t', '買網卡'); await A.tap('小美'); await A.fill('due', C.addDay(today, -1)); await A.ok('已儲存'); await A.see('小美負責'); await A.see('已過期'); await A.shot('55待辦');
});
test('搜尋整趟旅程，點結果會到那裡', async () => {
  await A.go('find'); await A.p.type('#fq', '監獄'); await A.see('地點'); await A.shot('56搜尋'); await A.tap('網走監獄', '#fl [data-a=goDay]'); await wait(200); assert.equal(await A.p.evaluate(() => location.hash), '#plan'); await A.go('find'); await A.p.$eval('#fq', e => { e.value = '晚餐'; e.dispatchEvent(new Event('input', { bubbles: true })); }); await A.tap('晚餐', '#fl [data-a=exp]'); await A.see('花費'); await A.sel('[data-a=close]');
});
test('票券夾只存在這支手機，不會上傳；重新打開還在；刪掉可以復原', async () => {
  const n = S.files.size; await A.go('ticket'); await A.file('[data-file=ticket]', jpg); await A.see('trip-plus'); await A.p.reload(); await wait(600); await A.go('ticket'); await A.see('trip-plus'); assert.equal(S.files.size, n); await A.tap('刪除'); await A.see('還沒有票券'); await A.tap('復原'); await A.see('trip-plus');
});
test('深色外觀：換了馬上生效，重開還在；預設是淺色', async () => {
  const bg = () => A.p.evaluate(() => getComputedStyle(document.body).backgroundColor), a = await bg(); await A.go('look'); await A.tap('深色'); const b = await bg(); assert.notEqual(a, b); await A.p.reload(); await wait(500); assert.equal(await bg(), b); for (const [h, n] of [['today', '57深色今天'], ['money', '58深色帳務'], ['plan', '59深色行程'], ['more', '59更多']]) { await A.go(h); await A.shot(n); } await A.go('look'); await A.tap('淺色'); assert.equal(await bg(), a);
});
test('旅伴新增花費會跳出提示', async () => { await A.go('today'); await wait(300); await exp(G, 333, '關東煮'); await A.sel('#net'); await A.tap('現在同步'); await A.see('小美記了「關東煮」'); });
test('改期：行程跟著移，帳目不動', async () => {
  await A.go('info'); await A.tap('修改旅程'); await A.fill('start', C.addDay(today, 5)); await A.p.$eval('[data-mv]', e => e.click()); await A.ok('已更新'); await A.synced(); const t = (await rows('select start_date,end_date from trips'))[0], s = d => C.local(new Date(d)); assert.equal(s(t.start_date), C.addDay(today, 5)); assert.equal(s(t.end_date), C.addDay(today, 8)); assert.ok((await docs('item')).every(i => i.d === C.addDay(today, 5))); assert.ok((await rows('select date from expenses')).every(e => s(e.date) === today));
});
test('連點兩下已還款，只會記一次', async () => {
  await A.go('money'); await A.tap('分攤'); const n = (await docs('settle')).length; await A.p.$eval('[data-a=settle]', e => { e.click(); e.click(); }); await wait(300); await A.synced(); assert.equal((await docs('settle')).length, n + 1);
});
test('兩趟旅程的天氣各看各的，不會互相蓋到；按返回鍵關掉記帳，內容也會留著', async () => {
  const geo = S.ext.wx; S.ext.wx = q => { const r = geo(q); if (q.get('latitude') !== '44.02') r.daily.weather_code = r.daily.weather_code.map(() => 0); return r; }; S.ext.geo = [{ display_name: '釧路市, 北海道', lat: '42.99', lon: '144.38' }];
  await trip(A, '釧路'); await A.go('plan'); await A.tap('這天的天氣'); await A.fill('q', '釧路市'); await A.ok(); await A.see('北海道'); await A.ok('晴'); await A.go('trips'); await A.tap('網走'); await A.go('plan'); await A.see('大雪');
  await A.tap('記帳', 'nav button'); await A.fill('amt', 55); await A.p.keyboard.press('Escape'); await A.see('先幫你留著'); await A.tap('繼續填'); assert.equal(await A.p.$eval('#f-amt', e => e.value), '55'); await A.tap('清空重填'); await A.sel('[data-a=close]');
});
test('整個過程沒有程式錯誤；每一頁都沒有橫向捲動', async () => {
  for (const w of [390, 320]) { await A.p.setViewport({ width: w, height: 800, isMobile: true, hasTouch: true }); for (const h of ['today', 'plan', 'money', 'more', 'todo', 'pack', 'phrases', 'sos', 'local', 'game', 'info', 'trips', 'find', 'wish', 'conv', 'ticket', 'memoir', 'look']) { await A.go(h); const over = await A.p.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(over <= 0, `${w} ${h} 超出 ${over}`); } } assert.deepEqual(errs, []);
});
