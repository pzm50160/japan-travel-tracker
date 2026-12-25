// 舊版有的功能新版都要有：頭像、出發前的花費、主要貨幣、拖放收據
import { test, before, after } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'fs'; import os from 'os'; import path from 'path';
import { P, launch, wait, errs } from './phone.mjs'; import { start } from './server.mjs'; import * as C from '../v2/core.js';
const PORT = 5499, URL_ = `http://localhost:${PORT}/v2/`; let S, B, A, G, jpg; const rows = async (q, a) => (await S.db.query(q, a)).rows, today = C.local(new Date());
const avatar = async name => (await rows(`select avatar_url from members where name=$1`, [name]))[0]?.avatar_url, stored = u => S.files.has(u.split('/public/')[1]);
before(async () => { S = await start(PORT); B = await launch(); A = await P.open('甲', B, URL_); jpg = path.join(os.tmpdir(), 'trip-parity.jpg'); fs.writeFileSync(jpg, await A.p.screenshot({ type: 'jpeg' })); await A.login('a@test.test'); });
after(async () => { await B?.close(); S?.close(); fs.existsSync(jpg) && fs.unlinkSync(jpg); });

test('建立旅程時就能用照片當頭像；取消裁切不會弄丟填好的資料', async () => {
  await A.tap('建立新旅程'); await A.fill('name', '東京'); await A.fill('start', C.addDay(today, 10)); await A.fill('end', C.addDay(today, 12)); await A.fill('me', '阿明'); await A.fill('rate', 0.2);
  assert.ok(await A.p.$('[data-file=mem][capture=user]'), '要有拍照的選項'); await A.file('[data-file=mem]', jpg); await A.see('調整頭像'); await A.sel('[data-a=close]'); await A.see('建立新旅程'); assert.equal(await A.p.$eval('[data-f=name]', e => e.value), '東京');
  await A.file('[data-file=mem]', jpg); await A.see('調整頭像'); await A.ok('建立新旅程'); assert.ok(await A.p.$('dialog .av.xl img')); await A.shot('30建立頭像'); await A.ok('旅程已建立'); await A.synced();
  const u = await avatar('阿明'); assert.match(u, /avatars\//); assert.ok(stored(u), '照片要真的上傳');
});
test('點首頁的頭像就能換頭像', async () => {
  const old = await avatar('阿明'); await A.go('today'); await A.sel('.faces button'); await A.shot('31旅伴'); await A.tap('換頭像'); await A.file('[data-file=mem]', jpg); await A.see('調整頭像'); await A.ok('修改旅伴'); await A.ok('已儲存'); await A.synced();
  const u = await avatar('阿明'); assert.notEqual(u, old); assert.ok(stored(u)); await A.go('info'); await A.shot('32成員'); await A.tap('換頭像'); await A.see('修改旅伴'); await A.sel('[data-a=close]');
});
test('頭像照片可以放大也可以縮小：整張放得進圓框，留白的地方有底色，按鈕和滑桿都能調', async () => {
  const at = (x, y) => A.p.evaluate((x, y) => [...document.querySelector('#cv').getContext('2d').getImageData(x, y, 1, 1).data], x, y), z = () => A.p.$eval('#zoom', e => +e.value);
  await A.go('info'); await A.tap('換頭像'); await A.file('[data-file=mem]', jpg); await A.see('調整頭像'); assert.equal(await z(), 1);
  await A.tap('整張放進來'); assert.ok(await z() < .6, '直的照片要縮小才放得進去'); const c = await at(6, 240); assert.equal(c[3], 255, '留白的地方要有底色，不能透明變黑'); assert.ok(c[0] > 240); await A.shot('128頭像縮小');
  const w = await z(); await A.sel('[aria-label="放大一點"]'); assert.ok(await z() > w); await A.sel('[aria-label="縮小一點"]'); assert.ok(Math.abs(await z() - w) < .02); await A.tap('填滿'); assert.equal(await z(), 1);
  const min = await A.p.$eval('#zoom', e => +e.min); for (let i = 0; i < 40; i++) await A.p.$eval('[aria-label="縮小一點"]', e => e.click()); assert.ok(Math.abs(await z() - min) < .02, '縮到最小就停，不會不見'); for (let i = 0; i < 60; i++) await A.p.$eval('[aria-label="放大一點"]', e => e.click()); assert.ok(await z() >= 5);
  await A.tap('整張放進來'); await A.ok('修改旅伴'); await A.tap('調整大小'); await A.see('調整頭像'); assert.ok(Math.abs(await z() - w) < .02, '再打開要停在剛才的大小'); await A.tap('填滿'); await A.ok('修改旅伴'); await A.ok('已儲存'); await A.synced(); assert.ok(stored(await avatar('阿明')));
});
test('調整頭像可以用兩指放大', async () => {
  await A.go('info'); await A.tap('換頭像'); await A.file('[data-file=mem]', jpg); await A.see('調整頭像');
  const z = await A.p.evaluate(() => { const c = document.querySelector('#cv'), b = c.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2, f = (t, id, dx) => c.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: id, clientX: x + dx, clientY: y })); f('pointerdown', 1, -20); f('pointerdown', 2, 20); f('pointermove', 1, -40); f('pointermove', 2, 40); f('pointerup', 1, -40); f('pointerup', 2, 40); return +document.querySelector('#zoom').value; });
  assert.ok(z > 1.8 && z < 2.2, '距離變兩倍就放大兩倍，實際 ' + z); await A.shot('33裁切'); await A.sel('[data-a=close]'); await A.see('修改旅伴'); await A.sel('[data-a=close]');
});
test('用邀請碼加入：看得到旅伴的照片，自己也能放照片', async () => {
  const [{ invite_code }] = await rows('select invite_code from trips'); G = await P.open('乙', B, URL_); await G.see('免註冊'); await G.tap('免註冊，用邀請碼加入'); await G.see('邀請碼'); await wait(300); await G.fill('code', invite_code); await G.ok('你是哪一位');
  assert.ok(await G.p.$('[data-k=pick] img'), '選人時要看到照片'); await G.tap('都不是，新增我'); await G.fill('name', '小美'); await G.file('[data-file=mem]', jpg); await G.see('調整頭像'); await G.ok('你是哪一位'); await G.shot('34加入頭像'); await G.ok('已加入'); await G.synced();
  const u = await avatar('小美'); assert.match(u, /avatars\//); assert.ok(stored(u));
});
test('出發前先記的帳，首頁看得到今天的花費', async () => {
  await A.go('today'); assert.doesNotMatch(await A.app(), /今天的花費/); await A.tap('記帳', 'nav button'); await A.fill('amt', 5000); await A.fill('name', '機票訂金'); await A.ok('已儲存'); await A.synced(); await A.go('today'); const t = await A.app(); assert.match(t, /今天的花費/); assert.match(t, /機票訂金/); await A.shot('35出發前花費');
});
test('主要貨幣選日圓，統計和分攤也用日圓顯示並附台幣；選台幣就只有台幣', async () => {
  await A.go('money'); await A.tap('統計'); assert.doesNotMatch(await A.p.$eval('.bar', e => e.innerText), /¥/);
  await A.go('info'); await A.tap('日圓', '[data-k=main]'); await A.go('money'); for (const e of await A.p.$$eval('.bar', a => a.map(x => x.innerText))) assert.match(e, /¥5,000・NT\$1,000/); await A.shot('36統計日圓'); await A.tap('分攤'); assert.match(await A.app(), /你先付了 ¥5,000・NT\$1,000/);
});
test('電腦上可以把收據拖進記帳視窗掃描', async () => {
  S.receipt = { store_name_zh: '拖放商店', store_name_ja: 'x', date: today, time: '09:30', category: '超市', payment: '現金', total: 300, tax: 0, tax_included: true, items: [{ name_zh: '茶', name_ja: 'お茶', price: 300, quantity: 1 }] };
  await A.tap('紀錄'); await A.tap('記帳', 'nav button'); const b64 = fs.readFileSync(jpg).toString('base64');
  await A.p.evaluate(b => { const d = new DataTransfer(); d.items.add(new File([Uint8Array.from(atob(b), c => c.charCodeAt(0))], 'r.jpg', { type: 'image/jpeg' })); document.querySelector('#form').dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: d })); }, b64);
  await A.see('每一項算誰的'); await A.sel('[data-a=close]');
});
test('整個過程沒有程式錯誤，也沒有橫向捲動', async () => { assert.deepEqual(errs, []); assert.equal(await A.p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false); });
