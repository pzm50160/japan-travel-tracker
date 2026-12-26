// 旅途中的首頁：現在幾度、體感、積雪；點封面要有感
import { test, before, after } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'fs'; import os from 'os'; import path from 'path';
import { P, launch, wait, errs, over } from './phone.mjs'; import { start } from './server.mjs'; import * as C from '../v2/core.js'; import { MISSIONS } from '../v2/data.js';
const PORT = 6113, today = C.local(new Date()), days = [0, 1, 2].map(i => C.addDay(today, i)), plan = path.join(os.tmpdir(), 'trip-wxnow.json');
let S, B, A, cm = 15, fall = 2.73, hi = [-2, -.5, -7], lo = [-11.9, -13, -18], now = { weather_code: 73, temperature_2m: -4.3, apparent_temperature: -8.3, snow_depth: .24, time: today + 'T20:15' };
const jma = () => S.log.filter(x => /^EXT jma(\?|$)/.test(x)).length, card = () => A.p.$eval('.wxnow', e => e.innerText.replace(/\s+/g, ' '));
// 把這支手機存的天氣改成很久以前查的再打開，等於隔了很久才開 App
const again = async () => {
  await A.p.evaluate(async () => {
    const ask = q => new Promise(r => { q.onsuccess = () => r(q.result); }), d = await ask(indexedDB.open('trip-app'));
    for (const s of d.objectStoreNames) { const o = d.transaction(s, 'readwrite').objectStore(s); for (const k of await ask(o.getAllKeys())) if (/\/wx:/.test(k)) await ask(o.put({ ...await ask(o.get(k)), at: 0, try: 0 }, k)); }
    d.close();
  });
  await A.p.reload(); await A.synced(); await A.go('today'); await wait(700);
};
before(async () => {
  S = await start(PORT); S.ext.wx = () => ({ current: now, daily: { time: days, weather_code: [75, 86, 1], temperature_2m_max: hi, temperature_2m_min: lo, precipitation_probability_max: [80, 80, 10], snowfall_sum: [fall, 14.7, 0] } });
  S.ext.jma = (q, p) => { if (p.endsWith('amedastable.json')) return { 17341: { elems: '11111111', lat: [44, 1], lon: [144, 16.7] } }; if (cm == null) return {}; const t = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 13).replace(/\D/g, '') + '0000'; return { [t]: { snow: [cm, 0] } }; };
  B = await launch(); A = await P.open('甲', B, `http://localhost:${PORT}/v2/`);
  fs.writeFileSync(plan, JSON.stringify({ v: 1, name: '雪國之旅', start: today, end: days[2], currency: 'JPY', docs: [{ id: 'day:' + today, kind: 'day', data: { title: '破冰船', area: '網走' } }, { id: 'day:' + days[1], kind: 'day', data: { title: '看天鵝', area: '網走' } }, { id: 'wx:1', kind: 'wx', data: { area: '網走', n: '網走', lat: 44.02, lon: 144.27 } }] }));
  await A.login('a@test.test'); await A.tap('建立新旅程'); await A.tap('用行程檔'); await A.file('[data-file=trip]', plan); await A.see('已選'); await A.fill('me', '阿明'); await A.ok('旅程已建立'); await A.synced(); await A.go('today');
});
after(async () => { await B?.close(); S?.close(); });
test('今天：看得到現在幾度、體感、最高最低、實測積雪、新雪；不會超出畫面', async () => {
  await A.see('積雪 15 公分'); const s = await card(); for (const x of ['−4°', '下雪', '網走', '體感 −8°', '最高 −2°', '最低 −12°', '今天新雪 3 公分', '降水 80%']) assert.ok(s.includes(x), x + '｜' + s); assert.ok(!s.includes('約'), s); assert.ok(await over(A) <= 1); await A.shot('130現在天氣');
});
test('今天的實際天氣會存進旅程，回憶錄看得到；沒有變就不會一直重存', async () => {
  const sky = async () => (await S.db.query(`select data, updated_at from trip_docs where kind='sky'`)).rows; await A.synced(); const [r, ...x] = await sky(); assert.equal(x.length, 0); assert.equal(r.data.d, today); assert.equal(r.data.cm, 15, '用實測的積雪'); assert.equal(r.data.hi, -2); await A.go('memoir'); await A.p.$$eval('.fold', a => a.forEach(d => { d.open = true; })); assert.match(await A.app(), /大雪.*−2°.*積雪 15 公分/s); await A.p.reload(); await A.synced(); await wait(500); assert.deepEqual((await sky())[0].updated_at, r.updated_at); await A.go('today');
});
test('祕密任務：當地有積雪就抽得到雪地的題目，不管自己的行李選了什麼氣溫', async () => {
  await A.go('more'); await A.tap('行李清單'); await A.tap('炎熱'); await A.synced(); await A.p.evaluate(() => { window.rnd = Math.random; Math.random = () => .9999; }); await A.go('quest'); await A.tap('抽一張'); await A.p.waitForSelector('.mcard h3'); await A.synced(); const t = await A.p.$eval('.mcard h3', e => e.textContent), k = MISSIONS.find(m => m[0] === t); assert.equal(k?.[1], 'cold', t); await A.p.evaluate(() => { Math.random = window.rnd; }); await S.db.query(`update trip_docs set deleted=true where kind='quest'`); await A.go('today');
});
test('明天：只有預報，不會寫成「現在」', async () => { await A.go('plan'); await A.p.evaluate(d => document.querySelector(`#app [data-v="${d}"]`).click(), days[1]); await A.see('看天鵝'); await wait(200); assert.equal(await A.p.$('.wxnow'), null); assert.match(await A.app(), /大雪.*−13°/s); });
test('測站查不到：改用推估，標上「約」，天氣照常顯示', async () => { cm = null; await again(); await A.see('積雪約 24 公分'); assert.ok((await card()).includes('−4°')); });
test('服務沒給現在的溫度：退回原本的一行預報，不會空白或寫 NaN', async () => { const old = now; now = { weather_code: 73 }; await again(); await A.see('降水 80%'); assert.equal(await A.p.$('.wxnow'), null); assert.doesNotMatch(await A.app(), /NaN|undefined/); now = old; });
test('點封面：喊話、噴雪花、風景衝快，結束後自己收乾淨；連點不會越疊越多', async () => {
  await A.p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);   // 自己指定，不要跟著這台電腦的 Windows 動畫設定變
  const rate = () => A.p.evaluate(() => document.querySelector('.scene .roll').getAnimations()[0].playbackRate); assert.equal(await rate(), 1); await A.sel('[data-a=honk]'); assert.ok(await A.p.$('.scene.honk .cheer')); assert.ok(await rate() > 3); const a = await A.p.$eval('.cheer text', e => e.textContent); await wait(150); await A.shot('131點封面');
  await A.sel('[data-a=honk]'); assert.notEqual(await A.p.$eval('.cheer text', e => e.textContent), a, '連點會換話'); await A.sel('[data-a=honk]'); assert.equal((await A.p.$$('.cheer')).length, 1); await wait(2300); assert.equal(await A.p.$('.cheer'), null); assert.equal(await A.p.$('.scene.honk'), null); assert.equal(await rate(), 1);
});
test('手機設定減少動態效果：不衝、不跳，但還是看得到喊話', async () => { await A.p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); await A.sel('[data-a=honk]'); assert.ok(await A.p.$('.cheer text')); assert.equal(await A.p.evaluate(() => document.querySelector('.scene').getAnimations({ subtree: true }).length), 0); await A.p.emulateMediaFeatures([]); });
test('沒有雪的地方：不寫積雪，也不去查測站', async () => {
  cm = 15; fall = 0; hi = [21, 21, 21]; lo = [14, 14, 14]; now = { weather_code: 61, temperature_2m: 18.2, apparent_temperature: 17, snow_depth: 0, time: today + 'T10:00' }; const n = jma(); await again(); await A.see('18°'); const s = await card(); assert.ok(s.includes('下雨') && !s.includes('雪'), s); assert.equal(jma(), n);
});
test('祕密任務：當地沒有雪就不會抽到雪地的題目，就算行李選了冬天', async () => {
  await A.go('more'); await A.tap('行李清單'); await A.tap('冬天'); await A.synced(); await A.p.evaluate(() => { window.rnd = Math.random; Math.random = () => .9999; }); await A.go('quest'); await A.tap('抽一張'); await A.p.waitForSelector('.mcard h3'); await A.synced(); const t = await A.p.$eval('.mcard h3', e => e.textContent), k = MISSIONS.find(m => m[0] === t); assert.equal(k?.[1], undefined, t); await A.p.evaluate(() => { Math.random = window.rnd; }); await S.db.query(`update trip_docs set deleted=true where kind='quest'`); await A.go('today');
});
test('整段測試沒有程式錯誤', () => assert.deepEqual(errs, []));
