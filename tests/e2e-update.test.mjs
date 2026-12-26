// 從舊版換到新版：一定要讓人知道有新版本，按了就換好；沒有新版時不能亂提醒
import { test, before, after } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'fs'; import { P, launch, wait, errs, over } from './phone.mjs'; import { start } from './server.mjs'; import * as C from '../v2/core.js';
const PORT = 6123, URL_ = `http://localhost:${PORT}/v2/`, today = C.local(new Date()), src = f => fs.readFileSync(new URL('../v2/' + f, import.meta.url), 'utf8'); let S, B;
// 舊版：more 是舊版才有的字樣；sw 表示負責更新的檔案也是舊的
const old = sw => { S.override['app.js'] = src('app.js') + '\nwindow.oldVer = true;'; if (sw) S.override['sw.js'] = src('sw.js') + '\n// 舊版'; };
const phone = async n => { const p = await P.open(n, B, URL_); await p.login('a@test.test'); await p.tap('道東之旅'); await p.p.evaluate(async () => { await navigator.serviceWorker.ready; while (!navigator.serviceWorker.controller) await new Promise(r => setTimeout(r, 50)); }); await wait(500); return p; };
const said = p => p.p.evaluate(() => document.body.innerText.includes('有新版本')), isOld = p => p.p.evaluate(() => !!window.oldVer), bar = p => p.p.$eval('#offBar', e => e.innerText);
before(async () => { S = await start(PORT); B = await launch(); await S.db.query(`insert into trips (id,name,start_date,end_date,budget,rate,currency,invite_code) values ('t1','道東之旅',$1,$1,50000,0.2,'JPY','UPDT22')`, [today]); await S.db.exec(`insert into members (id,trip_id,name,emoji) values ('m1','t1','阿明','😎')`); await S.db.query(`insert into user_trips (user_id,trip_id,member_id,role) values ($1,'t1','m1','owner')`, [S.a.id]); });
after(async () => { await B?.close(); S?.close(); });
for (const [n, sw] of [['連負責更新的檔案也改了', true], ['只改了畫面程式', false]]) test(`${n}：打開舊版會提醒，提示一直留著，按更新就是新版`, async () => {
  old(sw); const p = await phone(n); assert.equal(await isOld(p), true); assert.equal(await said(p), false, '還沒有新版時不提醒'); S.override = {}; await p.p.goto(URL_); assert.equal(await isOld(p), true, '先用手機裡的舊版打開');
  await p.see('有新版本', 9000); await wait(8000); assert.match(await bar(p), /有新版本/, '短訊息消失後，提示還在'); await p.go('more'); assert.match(await bar(p), /有新版本/, '換頁也還在'); assert.ok(await over(p) <= 1); await p.shot('330新版提示' + sw);
  await p.sel('#offBar button'); await wait(1500); assert.equal(await isOld(p), false); await wait(4500); assert.equal(await said(p), false, '換好後不再提醒');
});
test('第一次打開、或沒有新版時，不會跳提醒', async () => { S.override = {}; const p = await phone('新手機'); await wait(4500); assert.equal(await said(p), false); await p.p.goto(URL_); await wait(4500); assert.equal(await said(p), false); });
const card = async p => { await p.go('more'); await p.p.waitForFunction(() => /代號/.test(document.querySelector('#ver')?.innerText), { timeout: 8000 }); return p.p.$eval('#ver', e => e.innerText.replace(/\s+/g, ' ')); }, code = t => t.match(/代號 (\w{4})/)?.[1];
test('「更多」最下面看得到版本日期和代號；兩支手機同一版，代號就一樣', async () => {
  S.override = {}; S.at = '2026-12-26T14:59:31Z'; const p = await phone('版本甲'), q = await phone('版本乙'), a = await card(p), b = await card(q), at = new Date(S.at); assert.ok(a.includes(`${at.getFullYear()}/${at.getMonth() + 1}/${at.getDate()}`), a); assert.ok(code(a), a); assert.equal(code(a), code(b));
  assert.equal(await p.p.evaluate(() => document.querySelector('#ver').getBoundingClientRect().top > document.querySelector('#app .li[href="#look"]').getBoundingClientRect().top), true); await p.p.evaluate(() => scrollTo(0, 1e6)); await wait(200); await p.shot('410版本'); assert.ok(await over(p) <= 1);
});
test('按檢查更新：已經最新、連不上、有新版，三種都會說清楚；換好後代號跟著變', async () => {
  old(false); const p = await phone('檢查'), a = code(await card(p)); await p.tap('檢查更新'); await p.see('已經是最新版'); S.down = true; await p.tap('檢查更新'); await p.see('檢查不到'); S.down = false; assert.equal(await isOld(p), true);
  S.override = {}; await p.tap('檢查更新'); await p.see('有新版本'); await p.p.waitForFunction(() => /有新版本/.test(document.querySelector('#ver').innerText)); assert.doesNotMatch(await p.p.$eval('#ver', e => e.innerText), /代號/, '畫面還是舊的，不能寫成新版的代號'); await p.p.evaluate(() => scrollTo(0, 1e6)); await wait(200); await p.shot('411有新版'); await p.sel('#ver button'); await wait(1500); assert.equal(await isOld(p), false); assert.notEqual(code(await card(p)), a);
});
test('整段測試沒有程式錯誤', () => assert.deepEqual(errs, []));
