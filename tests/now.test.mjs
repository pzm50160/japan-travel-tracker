// 當地現況：直播網址怎麼認、氣象廳測站實測怎麼讀、什麼天氣要提醒開車的人
import { test } from 'node:test'; import assert from 'node:assert/strict'; import * as X from '../v2/tools.js';
const V = 'q33SxxRqHbQ', CH = 'UCYbNdButXB_r2I9dmiLYHxQ';
test('直播網址：YouTube 各種網址都認得；其他網站只能開連結；不安全或看不懂的不收', () => {
  for (const u of [`https://www.youtube.com/watch?v=${V}`, `https://m.youtube.com/watch?app=desktop&v=${V}&t=3`, `https://youtu.be/${V}?si=abc`, `https://www.youtube.com/live/${V}?feature=share`, `https://www.youtube.com/embed/${V}`, `  youtube.com/watch?v=${V} `]) assert.deepEqual(X.camOf(u), { v: V }, u);
  assert.deepEqual(X.camOf(`https://www.youtube.com/channel/${CH}/live`), { c: CH }); assert.deepEqual(X.camOf('https://mashuko-iozan.jp/live'), { url: 'https://mashuko-iozan.jp/live' });
  for (const u of ['', '網走', 'javascript:alert(1)', 'http://a.jp/cam', 'https://www.youtube.com/results?search_query=x', 'https://youtube.com.evil.test/watch?v=' + V + '"><script>']) { const r = X.camOf(u); assert.ok(r === null || r.url && !r.v && !/["<>]/.test(r.url), u); }
  assert.equal(X.camOf('javascript:alert(1)'), null); assert.equal(X.camOf('http://a.jp/cam'), null, '不加密的網頁手機會擋'); assert.equal(X.camOf('https://www.youtube.com/results?search_query=x'), null, '搜尋結果不是直播');
});
test('風向：角度和氣象廳的 1–16 都換成十六方位；0 度和 360 度都是北', () => { assert.deepEqual([0, 360, 90, 180, 270, 45, 22, 349].map(X.windDir), ['北', '北', '東', '南', '西', '東北', '北北東', '北']); assert.equal(X.windDir(null), ''); });
const TB = { 17351: { elems: '11112110', lat: [44, 4], lon: [144, 59], kjName: '宇登呂' }, 17341: { elems: '11111111', lat: [44, 1], lon: [144, 16.7], kjName: '網走' }, 1: { elems: '01000000', lat: [44, 4.2], lon: [144, 59.4], kjName: '只有雨量' } };
test('測站：找最近、有量氣溫的；只量雨的不算；太遠就沒有', () => { const s = X.obsSites(TB); assert.equal(X.nearSite(s, [44.07, 144.99]), '17351'); assert.equal(s.find(x => x[0] === '17351')[3], '宇登呂'); assert.equal(X.nearSite(s, [43.05, 141.35]), null); });
test('測站資料：拿最新一筆；品質不正常或沒有的項目當作沒有，不會變成 0', () => {
  const r = X.obsOf({ '20261226001000': { temp: [-9, 0] }, '20261226002000': { temp: [-2.8, 0], humidity: [96, 0], wind: [3, 0], windDirection: [16, 0], visibility: [500, 0], snow: [33, 0], snow24h: [21, 1], precipitation1h: [0, 0] } }); assert.deepEqual(r, { at: '00:20', t: -2.8, hum: 96, wind: 3, dir: '北', vis: 500, snow: 33 }); assert.equal(X.obsOf({}), null); assert.equal(X.obsOf(null), null); assert.equal(X.obsOf({ '20261226002000': { humidity: [90, 0] } }), null, '沒有氣溫就不用這一筆');
});
test('積雪每小時才量一次：最新一筆沒有，就用這份資料裡最近的那次', () => { const r = X.obsOf({ '20261226000000': { temp: [-4, 0], snow: [30, 0], snow24h: [12, 0] }, '20261226010000': { temp: [-4, 0], snow: [33, 0], snow24h: [15, 0] }, '20261226012000': { temp: [-3, 0], humidity: [90, 0] } }); assert.deepEqual(r, { at: '01:20', t: -3, hum: 90, snow: 33, snow24: 15 }); });
test('現在實測的能見度就很差：不等預報，馬上提醒；已經提醒過就不重複', () => { assert.match(X.wxWarn({ vis: 530 }, H())[0], /^現在能見度.*500 公尺/); assert.match(X.wxWarn({ vis: 120 }, H())[0], /^現在能見度不到 200 公尺/); assert.equal(X.wxWarn({ vis: 530 }, H({ 4: { vis: 800 } })).length, 1, '現在比較差，只說現在'); assert.match(X.wxWarn({ vis: 900 }, H({ 4: { vis: 150 } }))[0], /04:00/); });
const H = (o = {}) => Array.from({ length: 12 }, (_, i) => ({ h: String(i).padStart(2, '0') + ':00', t: -3, s: 0, vis: 20000, gust: 5, ...(o[i] || {}) }));
test('提醒：能見度、陣風、雪量、體感各有標準，寫出最嚴重的時間；天氣好就不囉嗦', () => {
  assert.deepEqual(X.wxWarn({ feel: -5 }, H()), []); assert.match(X.wxWarn({ feel: -5 }, H({ 3: { vis: 1400 }, 4: { vis: 800 } }))[0], /04:00.*800 公尺/); assert.match(X.wxWarn({}, H({ 5: { vis: 90 } }))[0], /不到 200 公尺.*先停/);
  assert.match(X.wxWarn({}, H({ 2: { gust: 15.4 }, 7: { gust: 25.3 } }))[0], /07:00.*25/); assert.match(X.wxWarn({}, H({ 0: { s: 3 }, 1: { s: 2.4 } }))[0], /5 公分/); assert.equal(X.wxWarn({}, H({ 0: { s: 3 } })).length, 0); assert.match(X.wxWarn({ feel: -15.2 }, H())[0], /−15/); assert.deepEqual(X.wxWarn({}, []), []);
});
test('現場畫面照地區分；沒填地區的放最後，不會消失', () => { const T = { days: [{ area: '網走' }, { area: '知床' }, { area: '網走' }, { area: '' }], cam: [{ id: 'a', n: '甲' }, { id: 'b', n: '乙', area: '知床' }, { id: 'c', n: '丙', area: '舊地區' }] }; assert.deepEqual(X.areasOf(T), ['網走', '知床', '舊地區', '']); assert.deepEqual(X.areasOf({ days: [{ area: '網走' }], cam: [] }), ['網走']); });

/* ── 直播停了，自動找新的 ── */
const li = (v, live, ti, ch = CH) => ({ id: v, snippet: { liveBroadcastContent: live, title: ti, channelId: ch } }), sr = (v, ti, ch = CH) => ({ id: { videoId: v }, snippet: { title: ti, channelId: ch, channelTitle: '某台' } });
test('直播狀態：分得出還在播、停了；被刪掉的影片查不到', () => { const i = X.liveInfo({ items: [li('a', 'live', 'A'), li('b', 'none', 'B')] }); assert.deepEqual(i.a, { live: true, ch: CH, ti: 'A' }); assert.equal(i.b.live, false); assert.equal(i.c, undefined); assert.deepEqual(X.liveInfo({}), {}); });
test('同一個頻道換了新網址：名稱一樣的才自動換；標題裡的日期、符號、全形半形不同也算', () => {
  const l = X.liveHits({ items: [sr('new', '北海道網走市南四条東ライブカメラ'), sr('x', '北海道釧路市大川町釧路川河口ライブカメラ')] }); assert.equal(X.sameLive(l, '北海道網走市南四条東ライブカメラ').v, 'new');
  assert.equal(X.sameLive(X.liveHits({ items: [sr('n', '【LIVE】札幌&amp;小樽　ライブカメラ 2027/02/12')] }), 'live 札幌＆小樽ライブカメラ 2027/02/11').v, 'n');
});
test('同一個頻道有好幾個地方：機場停了不能換成車站的；都不像就不換', () => {
  const st = 'ライブカメラ ＪＲ札幌駅 (ＳＴＶ札幌テレビ放送)  Live Camera Sapporo Station , Hokkaido', ap = 'ライブカメラ 新千歳空港ターミナル(ＳＴＶ札幌テレビ放送)/ Live Camera New Chitose Airport Terminal'; assert.equal(X.sameLive(X.liveHits({ items: [sr('s', st)] }), ap), null); assert.equal(X.sameLive(X.liveHits({ items: [sr('s', st), sr('a', ap)] }), ap).v, 'a');
  const a = '道の駅はなやか 駐車場側 | Hanayaka Roadside Station, Parking Lot Side', b = '道の駅はなやか 海側 | Hanayaka Roadside Station, Sea Side'; assert.equal(X.sameLive(X.liveHits({ items: [sr('b', b)] }), a), null); assert.equal(X.sameLive([], a), null); assert.equal(X.sameLive(X.liveHits({ items: [sr('b', b)] }), ''), null);
});
