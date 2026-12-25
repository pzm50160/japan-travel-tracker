// 首頁：日落倒數、明天預告
import { test, before, after } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'fs'; import os from 'os'; import path from 'path';
import { P, launch, wait, errs, over } from './phone.mjs'; import { start } from './server.mjs'; import * as C from '../v2/core.js'; import * as SC from '../v2/scene.js';
const PORT = 6114, today = C.local(new Date()), day = n => C.addDay(today, n), plan = path.join(os.tmpdir(), 'trip-eve.json'), LL = [44.02, 144.27]; let S, B, A;
const set = +SC.sunTimes(today, ...LL).set, hm = ms => new Date(ms + 9 * 3600e3).toISOString().slice(11, 16), txt = s => A.p.$eval(s, e => e.innerText.replace(/\s+/g, ' ')), none = async s => assert.equal(await A.p.$(s), null, s);
const clock = async ms => { await A.p.evaluate(ms => { const D = window.RealDate ||= Date, off = ms - D.now(); window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + off); } static now() { return D.now() + off; } }; }, ms); await A.go('money'); await A.go('today'); await wait(200); }, at = t => clock(+new Date(`${today}T${t}:00`));
before(async () => {
  S = await start(PORT); const days = [0, 1, 2].map(day); S.ext.wx = () => ({ utc_offset_seconds: 32400, current: { weather_code: 3, temperature_2m: -4, apparent_temperature: -8, snow_depth: .2 }, daily: { time: days, weather_code: [3, 75, 0], temperature_2m_max: [-2, -1, -7], temperature_2m_min: [-11, -13, -18], precipitation_probability_max: [10, 80, 0], snowfall_sum: [0, 14.7, 0] } });
  const D = (n, data) => ({ id: 'day:' + day(n), kind: 'day', data }), I = (n, o, t, txt, x) => ({ id: `i:${n}${o}`, kind: 'item', data: { d: day(n), o, t, txt, ...x } });
  fs.writeFileSync(plan, JSON.stringify({ v: 1, name: '道東之旅', start: today, end: day(2), currency: 'JPY', docs: [
    D(0, { title: '破冰船', area: '網走' }), D(1, { title: '知床 → 川湯', area: '網走', move: '自駕 約 90 km', fuel: { route: 'a → b', sum: '約 90 km・純開車約 1 小時 8 分', list: [], note: '' }, risks: [{ road: '野上峠', risk: '結冰', plan: '繞路' }] }), D(2, { title: '返台', area: '網走' }),
    { id: 'spot:a', kind: 'spot', data: { name: '破冰船碼頭', ll: LL.join(',') } }, { id: 'spot:h1', kind: 'spot', data: { name: '網走飯店' } }, { id: 'spot:h2', kind: 'spot', data: { name: '川湯溫泉旅館' } }, { id: 'spot:b', kind: 'spot', data: { name: '道の駅', mc: '305 678 310' } },
    { id: 'hotel:1', kind: 'hotel', data: { spot: 'h1', from: today, n: 1, o: 1 } }, { id: 'hotel:2', kind: 'hotel', data: { spot: 'h2', from: day(1), n: 1, o: 2 } }, { id: 'wx:1', kind: 'wx', data: { area: '網走', n: '網走', lat: LL[0], lon: LL[1] } },
    I(0, 1, '10:00', '搭破冰船', { spot: 'a', tr: ['計程車'] }), I(0, 2, '20:00', '晚餐'), I(1, 1, '09:30', '退房出發', { spot: 'b', tr: ['自駕'] }), I(1, 2, '11:45', '川湯午餐')] }));
  B = await launch(); A = await P.open('甲', B, `http://localhost:${PORT}/v2/`); await A.login('a@test.test'); await A.tap('建立新旅程'); await A.tap('用行程檔'); await A.file('[data-file=trip]', plan); await A.see('已選'); await A.fill('me', '阿明'); await A.ok('旅程已建立'); await A.synced(); await A.go('today'); await wait(800);
});
after(async () => { await B?.close(); S?.close(); });
test('白天：看得到當地幾點日落、還有多久；這時候不急著預告明天', async () => { await clock(set - 80 * 6e4 - 5000); const s = await txt('.sunset'); assert.ok(s.includes(hm(set) + ' 日落'), s); assert.match(s, /還有 1 小時 2[01] 分/); assert.ok(!await A.p.$('.sunset.soon')); await none('.eve'); assert.ok(await over(A) <= 1); await A.shot('140日落'); });
test('日落前一小時變色提醒；天黑後就收起來', async () => { await clock(set - 40 * 6e4 - 5000); assert.match(await txt('.sunset.soon'), /快天黑了.*4[01] 分/); await clock(set + 10 * 6e4); await none('.sunset'); });
test('晚上六點後：明天的天氣、車程、退房、明晚住哪、大雪提醒；今天還有行程就兩張都在', async () => {
  await at('18:30'); const s = await txt('.eve'); for (const x of ['明天', '知床 → 川湯', '大雪', '−1°', '−13°', '新雪 15 公分', '1 小時 8 分', '退房', '川湯溫泉旅館', '09:30', '退房出發', '路況']) assert.ok(s.includes(x), x + '｜' + s); assert.match(await txt('.next'), /下一站.*晚餐/); assert.ok(await over(A) <= 1); await A.shot('141明天預告');
});
test('今天都結束：明天第一站併進預告，導航、MapCode、記帳三個按鈕都還在，不會重複兩張', async () => { await at('21:00'); assert.equal((await A.p.$$('.next')).length, 1); const s = await txt('.eve'); for (const x of ['明天第一站', '退房出發', '導航', '複製 MapCode', '在這裡記帳']) assert.ok(s.includes(x), x + '｜' + s); assert.equal(s.split('退房出發').length, 2, '第一站只寫一次'); await A.shot('142今天結束'); });
test('按「看明天行程」會打開明天那一頁，也看得到那天的日出日落', async () => { await A.tap('看明天行程'); await A.see('川湯午餐'); assert.match(await A.app(), /日出 \d\d:\d\d・日落 1[56]:\d\d/); });
test('窄螢幕、深色模式都不會超出畫面', async () => { await A.p.setViewport({ width: 320, height: 640, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true }); await at('18:30'); assert.ok(await over(A) <= 1); await A.shot('143窄'); await clock(set - 80 * 6e4); assert.ok(await over(A) <= 1); });
test('整段測試沒有程式錯誤', () => assert.deepEqual(errs, []));
