// 舊版有、新版要補齊的：回憶錄與匯出、收據一次指定幾個、首頁人數、搜尋總筆數、建立時選主要貨幣
import { test, before, after } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'fs'; import os from 'os'; import path from 'path';
import { P, launch, wait, errs } from './phone.mjs'; import { start } from './server.mjs'; import * as C from '../v2/core.js';
const PORT = 5599, URL_ = `http://localhost:${PORT}/v2/`; let S, B, A, jpg; const rows = async (q, a) => (await S.db.query(q, a)).rows, today = C.local(new Date());
// 攔下載：把檔名和內容記下來
const grab = P => P.p.evaluate(() => { window.got = []; HTMLAnchorElement.prototype.click = function () { if (this.download) window.got.push(fetch(this.href).then(async r => { const b = await r.blob(); return { name: this.download, type: b.type, size: b.size, text: /image/.test(b.type) ? '' : await b.text() }; })); }; window.print = () => { window.printed = true; }; window.open = u => { window.opened = u; }; });
const got = async P => { await P.p.waitForFunction(() => window.got.length, { timeout: 8000 }); return P.p.evaluate(async () => (await Promise.all(window.got.splice(0))).at(-1)); };
before(async () => { S = await start(PORT); B = await launch(); A = await P.open('甲', B, URL_); jpg = path.join(os.tmpdir(), 'trip-memoir.jpg'); fs.writeFileSync(jpg, await A.p.screenshot({ type: 'jpeg' })); await A.login('a@test.test'); });
after(async () => { await B?.close(); S?.close(); fs.existsSync(jpg) && fs.unlinkSync(jpg); });
const rec = async (amt, name, more) => { await A.tap('記帳', 'nav button'); await A.fill('amt', amt); await A.fill('name', name); await more?.(); await A.ok('已儲存'); };

test('建立旅程時就能選主要顯示的貨幣；首頁看得到人數', async () => {
  await A.tap('建立新旅程'); await A.fill('name', '流冰之旅'); await A.fill('start', today); await A.fill('end', C.addDay(today, 2)); await A.fill('me', '阿明'); await A.fill('rate', 0.2); await A.tap('日圓', '[data-k=main]'); await A.ok('旅程已建立'); await A.synced();
  await A.go('info'); assert.equal(await A.p.$eval('[data-k=main][aria-pressed=true]', e => e.innerText), '日圓'); await A.tap('＋ 新增'); await A.fill('n', '小美'); await A.ok('已儲存'); await A.go('today'); await A.see('2 人');
});
test('收據品項可以一次指定拆出幾個', async () => {
  S.receipt = { store_name_zh: '藥妝店', date: today, time: '09:30', category: '購物', payment: '現金', total: 1500, tax: 0, tax_included: true, items: [{ name_zh: '面膜', name_ja: 'マスク', price: 300, quantity: 5 }] };
  await A.tap('記帳', 'nav button'); await A.file('[data-file=scan]', jpg); await A.see('每一項算誰的'); await A.p.select('[data-cut="0"]', '3'); await wait(150); const t = await A.text(); assert.match(t, /× 3/); assert.match(t, /× 2/); await A.tap('全部平分'); await A.ok('已儲存'); await A.synced();
  const e = await rows('select amount from expenses'); assert.equal(e.reduce((a, x) => a + +x.amount, 0), 1500);
});
test('搜尋結果寫出總共幾筆；分攤明細看得到店名；點付款人頭像看得到旅伴資料', async () => {
  await rec(5000, '看流冰船票'); await A.go('money'); await A.p.type('#q', '流冰'); await A.see('共 2 筆中'); await A.go('money'); await A.p.$eval('#q', e => { e.value = ''; e.dispatchEvent(new Event('input', { bubbles: true })); });
  await A.sel('.exp .avb'); await A.see('先付了'); await A.sel('[data-a=close]'); await A.tap('分攤'); await A.p.$$eval('details', a => a.forEach(d => { d.open = true; })); assert.match(await A.app(), /藥妝店/); await A.tap('紀錄');
});
test('回憶錄：四格數字、照片牆、牌局戰績都看得到', async () => {
  await rec(900, '拍立得', () => A.file('[data-file=exp]', jpg)); await A.synced(); await A.go('game'); await A.tap('建立第一個場次'); await A.ok('已建立'); await A.sel('[data-a=gPl]'); await A.tap('阿明'); await A.tap('小美'); await A.ok('已加入'); await A.tap('記一局'); await A.sel('[data-a=gWin]'); const f = await A.p.$$eval('[data-f^="s."]:not([readonly])', a => a.map(e => e.dataset.f)); await A.fill(f[0], -30); await A.ok('已記錄');
  await A.go('memoir'); const t = await A.app(); assert.match(t, /3 天/); assert.match(t, /3 筆/); assert.match(t, /NT\$1,480/); assert.match(t, /阿明/); assert.match(t, /第 1 名/); assert.ok(await A.p.$('.wall img')); await A.shot('40回憶錄');
});
test('旅途日記：文字和照片存得進去，旅伴看得到，照片也真的上傳', async () => {
  await A.tap('寫日記'); await A.fill('txt', '流冰好壯觀\n<b>冷</b>'); await A.file('[data-file=diary]', jpg); await A.ok('已儲存'); await A.synced(); const d = await rows(`select data from trip_docs where kind='diary'`); assert.equal(d.length, 1); assert.equal(d[0].data.ph.length, 1); assert.ok(S.files.has(d[0].data.ph[0].split('/public/')[1])); await A.see('<b>冷</b>');
});
test('回憶文字：貼上存好後，存在舊版也讀得到的同一個欄位', async () => {
  await A.tap('回憶文字'); await A.fill('txt', '## 旅程序章\n這是**難忘**的旅行'); await A.ok('已儲存'); await A.synced(); assert.equal((await rows('select memoir_text from trips'))[0].memoir_text, '## 旅程序章\n這是**難忘**的旅行'); assert.equal(await A.p.$eval('#app .rich strong', e => e.innerText), '難忘');
});
test('匯出：網頁檔、AI 素材、海報、Email、PDF 都真的產生內容', async () => {
  await grab(A); await A.tap('網頁檔'); let f = await got(A); assert.match(f.name, /流冰之旅.*\.html$/); assert.match(f.text, /&lt;b&gt;冷/); assert.match(f.text, /難忘/); assert.match(f.text, /每天的紀錄[^]*看流冰船票/); assert.equal(f.text.split('流冰好壯觀').length, 2, '日記不重複出現');
  await A.tap('AI 素材'); await A.tap('下載'); f = await got(A); assert.match(f.name, /\.txt$/); assert.match(f.text, /看流冰船票/); await A.sel('[data-a=close]');
  await A.tap('海報'); await A.see('旅程海報'); await A.p.waitForSelector('dialog img.full', { timeout: 8000 }); await A.shot('41海報'); const sz = await A.p.$eval('dialog img.full', async e => { await e.decode(); return [e.naturalWidth, e.naturalHeight]; }); assert.deepEqual(sz, [1080, 1620]); await A.tap('下載'); f = await got(A); assert.match(f.name, /\.png$/); assert.ok(f.size > 20000); await A.sel('[data-a=close]');
  await A.tap('寄 Email'); await A.fill('to', 'x'); await A.ok(); await A.see('信箱'); await A.fill('to', 'a@test.test, b@test.test'); await A.fill('from', '阿明'); await A.ok(); const u = decodeURIComponent(await A.p.evaluate(() => window.opened)); assert.match(u, /^mailto:a@test\.test,b@test\.test\?subject=📖 流冰之旅/); assert.match(u, /總花費：NT\$1,480/);
  await A.tap('PDF'); await A.p.waitForFunction(() => window.printed, { timeout: 9000 }); await A.p.emulateMediaType('print'); assert.equal(await A.p.$eval('#print', e => getComputedStyle(e).display), 'block'); assert.equal(await A.p.$eval('#app', e => getComputedStyle(e).display), 'none'); assert.match(await A.p.$eval('#print', e => e.shadowRoot.textContent), /難忘/); if (process.env.SHOT) await A.p.pdf({ path: path.join(process.env.SHOT, '42回憶錄.pdf'), format: 'A4' }); await A.p.emulateMediaType('screen');
});
test('封存後回憶錄還能看、能匯出，但不能改；整個過程沒有程式錯誤、沒有橫向捲動', async () => {
  await A.go('info'); await A.tap('封存旅程'); await A.ok('旅程已封存'); await A.go('memoir'); const t = await A.app(); assert.doesNotMatch(t, /寫日記/); assert.match(t, /海報/); assert.equal(await A.p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false); assert.deepEqual(errs, []);
});
