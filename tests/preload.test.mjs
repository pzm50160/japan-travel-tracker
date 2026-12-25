// 出發前一鍵預載：把整趟的照片和地圖圖磚先存進手機，沒網路也看得到。
// 這裡測三個純邏輯：蒐集要存的照片網址、算出要抓哪些地圖圖磚、逐一抓取的執行核心。
import { test } from 'node:test'; import assert from 'node:assert/strict';
import * as C from '../v2/core.js'; import * as G from '../v2/geo.js'; import * as M from '../v2/map.js';

const STORE = 'https://lkojnzprqqdmqhzzlqtb.supabase.co/storage/v1/object/public/travel-images/';
const pic = p => STORE + p;

/* ── 蒐集要預載的照片 ── */
test('整趟所有雲端照片都蒐集到：封面、頭像、花費（含收據）、集章、日記、牌局', () => {
  const T = {
    covers: [pic('covers/c1.jpg'), 'https://pzm50160.github.io/japan-travel-tracker/v2/art/hokkaido.svg'],
    members: [{ id: 'm1', a: pic('avatars/m1.jpg') }, { id: 'm2', e: '🦊', a: '' }],
    exps: [{ id: 'e1', photo: pic('receipts/r1.jpg') }, { id: 'e2', photo: pic('photos/p1.jpg') }, { id: 'e3', photo: '' }],
    stamp: [{ id: 's1', ph: pic('stamps/s1.jpg') }, { id: 's2', ph: '' }],
    diary: [{ d: '2027-02-11', ph: [pic('diary/d1.jpg'), pic('diary/d2.jpg')] }, { d: 'x', ph: [] }, { d: 'y' }],
    games: [{ players: [{ a: pic('avatars/g1.jpg') }, { a: '' }] }],
  };
  const out = C.tripPhotos(T);
  assert.ok(out.includes(pic('receipts/r1.jpg')), '收據照片也要預載（離線時花費詳情要看得到）');
  assert.ok(out.includes(pic('covers/c1.jpg')) && out.includes(pic('avatars/m1.jpg')) && out.includes(pic('stamps/s1.jpg')) && out.includes(pic('diary/d2.jpg')) && out.includes(pic('avatars/g1.jpg')));
  assert.equal(out.length, 8, '八張不重複的雲端照片');
});
test('內建插畫封面（art/*.svg）不是雲端照片，不預載；空值、缺欄位都不會出錯', () => {
  assert.ok(!C.tripPhotos({ covers: ['https://host/v2/art/live.svg'] }).length, '內建插畫已經在程式快取裡，不必再抓');
  assert.deepEqual(C.tripPhotos({}), [], '沒有任何欄位也不會炸');
});
test('同一張照片被多處用到，只算一次', () => {
  const u = pic('photos/same.jpg');
  assert.deepEqual(C.tripPhotos({ covers: [u], exps: [{ photo: u }], diary: [{ ph: [u] }] }), [u]);
});

/* ── 算出要預抓的地圖圖磚 ── */
const inRange = t => Number.isInteger(t.x) && Number.isInteger(t.y) && t.x >= 0 && t.x < 2 ** t.z && t.y >= 0 && t.y < 2 ** t.z;
const key = t => t.z + '/' + t.x + '/' + t.y;
test('沒有座標就沒有圖磚', () => { assert.deepEqual(G.tiles([]), []); });
test('單一地點：涵蓋該點周邊九宮格，座標都在合法範圍、不重複', () => {
  const out = G.tiles([[43.33, 144.0]]);
  assert.equal(out.length, 9, '細節級 3×3 周邊，概覽級中心那張與它重疊去重後剩九張');
  assert.ok(out.every(t => t.z === 14), '單點時概覽級會一路到細節級');
  assert.ok(out.every(inRange));
  assert.equal(new Set(out.map(key)).size, 9, '不重複');
});
test('相距較遠的多站：同時有概覽級（看整體）和細節級（看各站附近），全部合法且不重複', () => {
  const sapporo = [43.06, 141.35], abashiri = [44.02, 144.27], hakodate = [41.77, 140.73];
  const out = G.tiles([sapporo, abashiri, hakodate]);
  const zs = new Set(out.map(t => t.z));
  assert.ok([...zs].some(z => z < 14), '要有低縮放的概覽圖磚，離線才看得到整趟範圍');
  assert.ok(zs.has(14), '要有細節級圖磚，看各站附近');
  for (const p of [sapporo, abashiri, hakodate]) { const [px, py] = G.proj(p, 14).map(v => Math.floor(v / 256)); assert.ok(out.some(t => t.z === 14 && t.x === px && t.y === py), '每一站的細節中心圖磚都在'); }
  assert.ok(out.every(inRange));
  assert.equal(new Set(out.map(key)).size, out.length, '不重複');
});
test('圖磚數量有上限，不會無限膨脹', () => {
  const many = Array.from({ length: 40 }, (_, i) => [43 + i * 0.1, 141 + i * 0.1]);
  assert.ok(G.tiles(many, { cap: 120 }).length <= 120);
});

/* ── 逐一抓取存進快取的執行核心（save 可注入，方便測試） ── */
test('每個網址都抓成功時，成功數等於總數，進度回報到最後一筆', async () => {
  const urls = ['a', 'b', 'c', 'd', 'e']; const got = []; let last = null;
  const ok = await M.preload(urls, { save: async u => { got.push(u); return true; }, onProgress: (d, n) => { last = [d, n]; } });
  assert.equal(ok, 5); assert.equal(got.length, 5); assert.deepEqual(last, [5, 5]);
});
test('某一張抓不到就跳過、不中斷其他張；已經在快取裡（回 false）不算新增', async () => {
  let done = 0;
  const ok = await M.preload(['good', 'bad', 'had'], { save: async u => { if (u === 'bad') throw new Error('抓不到'); return u === 'good'; }, onProgress: d => { done = d; } });
  assert.equal(ok, 1, '只有 good 是新存的；bad 失敗、had 已存在'); assert.equal(done, 3, '三張都處理過');
});
test('已取消（signal 已中止）就完全不抓', async () => {
  let called = 0;
  const ok = await M.preload(['a', 'b'], { save: async () => { called++; return true; }, signal: { aborted: true } });
  assert.equal(called, 0); assert.equal(ok, 0);
});
