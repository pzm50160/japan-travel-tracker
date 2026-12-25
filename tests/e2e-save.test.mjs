// 出發前一鍵離線預載：把整趟的地圖圖磚和照片先存進手機。
// 注意：測試後端的圖磚網址是 /ext/tile/（不是真的 tile.openstreetmap.org），
// 所以 Service Worker 的離線圖磚攔截只在真機成立；這裡驗證到「確實存進快取、離線地圖頁打得開」。
import { test, before, after } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { fileURLToPath } from 'url';
import { P, launch, wait, errs } from './phone.mjs'; import { start } from './server.mjs'; import * as C from '../v2/core.js';
const PORT = 6112, today = C.local(new Date()), d2 = C.addDay(today, 1); let S, B, A, plan;
const icon = fileURLToPath(new URL('../v2/icon-192.png', import.meta.url));
const cached = name => A.p.evaluate(async n => (await (await caches.open(n)).keys()).map(r => r.url), name);
before(async () => {
  S = await start(PORT); B = await launch(); A = await P.open('甲', B, `http://localhost:${PORT}/v2/`); plan = path.join(os.tmpdir(), 'trip-save.json');
  const sp = (k, name, ll) => ({ id: 'spot:' + k, kind: 'spot', data: { name, ...(ll ? { ll } : {}) } }), i = (n, d, t, txt, s) => ({ id: 'i:' + n, kind: 'item', data: { d, o: n, t, txt, spot: s } });
  fs.writeFileSync(plan, JSON.stringify({ v: 1, name: '存起來之旅', start: today, end: d2, currency: 'JPY', docs: [sp('a', '監獄博物館', '43.9967,144.2296'), sp('b', '流冰館', '44.0000,144.2394'), i(1, today, '09:00', '看監獄', 'a'), i(2, d2, '10:00', '摸流冰', 'b')] }));
  await A.login('a@test.test'); await A.tap('建立新旅程'); await A.tap('用行程檔'); await A.file('[data-file=trip]', plan); await A.see('已選'); await A.fill('me', '阿明'); await A.ok('旅程已建立'); await A.synced();
  await A.go('today'); await A.tap('換封面'); await A.file('#coverFile', icon); await A.see('封面已更新'); await A.synced();
});
after(async () => { await B?.close(); S?.close(); plan && fs.unlinkSync(plan); });

test('「更多」的準備區有「離線存起來」入口', async () => { await A.go('more'); await A.see('離線存起來'); });
test('預載頁會先說明，並估出大約幾張照片、幾塊地圖', async () => {
  await A.go('save'); await A.see('存進這支手機'); const t = await A.app();
  assert.match(t, /1 張照片/, '一張封面照片'); assert.match(t, /\d+ 塊地圖/);
});
test('按開始：地圖圖磚和封面照片都真的存進快取，完成顯示結果', async () => {
  await A.tap('開始存起來'); await A.see('存好了', 20000);
  const tiles = await cached('trip-v2-tile'), photos = await cached('trip-v2-photo');
  assert.ok(tiles.length > 0, '地圖圖磚要存進 trip-v2-tile 快取');
  assert.ok(tiles.some(u => /\/ext\/tile\/\d+\/\d+\/\d+\.png/.test(u)), '存的是正確的圖磚網址（真機會是 tile.openstreetmap.org）');
  assert.ok(photos.some(u => u.includes('/storage/')), '封面照片要存進 trip-v2-photo 快取');
  assert.match(await A.app(), /照片 1 張、地圖 \d+ 塊/);
});
test('存好之後斷網，地圖頁照樣打得開、每一站都在', async () => {
  await A.go('today'); await A.p.setOfflineMode(true); await A.go('map'); await A.p.waitForSelector('.pin', { timeout: 6000 });
  assert.ok(await A.p.$$eval('.pin', l => l.length) >= 2, '離線也看得到各站'); await A.p.setOfflineMode(false); await wait(300);
});
test('沒有東西可存時給清楚說明（空旅程）', async () => {
  await A.go('trips'); await A.tap('建立新旅程'); await A.fill('name', '空的'); await A.fill('me', '阿明'); await A.ok('旅程已建立'); await A.synced();
  await A.go('save'); await A.see('還沒有東西需要先存');
});
test('整段測試沒有程式錯誤', () => assert.deepEqual(errs, []));
