// 入境卡範本和四家退稅教學：帶入的資料要對，教學裡的期限不能和提醒用的期限不一樣
import { test } from 'node:test'; import assert from 'node:assert/strict'; import * as G from '../v2/guide.js'; import * as R from '../v2/refund.js'; import * as C from '../v2/core.js';
const doc = (id, kind, data) => ({ id, kind, data }), by = a => Object.fromEntries(a.map(x => [x.id, x]));
const FLY = [doc('f1', 'flight', { no: 'IT234', from: '桃園', to: '新千歲', date: '2027-02-11', ft: '06:20', o: 1 }), doc('f2', 'flight', { no: 'JL2719', from: '新千歲', to: '女滿別', date: '2027-02-11', ft: '16:50', o: 2 }), doc('f4', 'flight', { no: 'IT235', from: '新千歲', to: '桃園', date: '2027-02-24', ft: '11:55', o: 4 })];
const STAY = [doc('spot:h1', 'spot', { name: '東横INN 網走駅前', addr: '北海道網走市新町1-3-3', tel: '0152-45-1043' }), doc('spot:h2', 'spot', { name: '釧路プリンスホテル', addr: '釧路市幸町7-1', tel: '0154-31-1111' }), doc('h1', 'hotel', { spot: 'h1', from: '2027-02-11', n: 3, o: 1 }), doc('h2', 'hotel', { spot: 'h2', from: '2027-02-14', n: 10, o: 2 })];
const T = (docs = [...FLY, ...STAY], trip = {}) => C.build({ me: 'a', trip: { id: 't', name: '道東', start_date: '2027-02-10', end_date: '2027-02-24', currency: 'JPY', rate: .2, ...trip }, mem: by([{ id: 'a', name: '甲' }]), exp: {}, doc: by(docs) });

test('入境卡帶入：飛進日本那一班、那天晚上住的飯店、從入境到離境共幾天（頭尾都算）', () => {
  const a = G.arrive(T()); assert.deepEqual([a.no, a.from, a.date, a.days], ['IT234', '桃園', '2027-02-11', 14], '2/10 還在台灣，不能算進停留天數'); assert.deepEqual(a.hotel, { name: '東横INN 網走駅前', addr: '北海道網走市新町1-3-3', tel: '0152-45-1043' });
});
test('資料不齊也要能用：沒有航班就用旅程日期，沒有住宿就留空白讓人自己填', () => {
  const a = G.arrive(T([])); assert.deepEqual([a.no, a.from, a.date, a.days, a.hotel], ['', '', '2027-02-10', 15, null]); assert.equal(G.arrive(T(FLY.slice(0, 1))).days, 14, '只填了去程，離境日用旅程最後一天');
  const late = G.arrive(T([...FLY, STAY[1], STAY[3]])); assert.equal(late.hotel.name, '釧路プリンスホテル', '第一晚沒填，用後面最早的一間'); assert.equal(G.arrive(T([...FLY, doc('h9', 'hotel', { spot: '不見了', from: '2027-02-11', n: 1 })])).hotel, null);
});
test('入境卡的題目：前三題答否；2027 年起新增的第四題問願不願意守法，要答是', () => {
  assert.deepEqual(G.asks('2027-02-11').map(q => q.yes), [false, false, false, true]); assert.match(G.asks('2027-02-11')[3].t, /遵守/); assert.equal(G.asks('2026-12-30').length, 3, '改制以前沒有這一題');
});
test('海關申報單：帶肉類水果的那一題要寫清楚哪些算；一般人全部答否', () => { assert.equal(G.CUSTOMS.length, 8); const meat = G.CUSTOMS.find(q => /肉/.test(q.t)); assert.match(meat.tip, /肉鬆/); assert.match(meat.tip, /水果/); });
test('前一天和入境當天在首頁提醒；去韓國、已經入境以後都不出現', () => {
  const n = (d, t = T()) => G.soon(t, d); assert.equal(n('2027-02-09'), false); assert.equal(n('2027-02-10'), true); assert.equal(n('2027-02-11'), true); assert.equal(n('2027-02-12'), false); assert.equal(n('2027-02-11', T(undefined, { currency: 'KRW' })), false);
});
test('四家退稅都有完整教學：出發前、在店裡、買完、拿錢，還有官方網站', () => {
  for (const f of R.FIRMS.filter(f => f.id !== 'etc')) { const h = G.HOW[f.id]; assert.ok(h, f.n); assert.deepEqual(h.steps.map(s => s[0]), ['出發前', '在店裡', '買完之後', '拿錢'], f.n); assert.ok(h.steps.every(s => s[1].length), f.n); assert.match(h.url, /^https:\/\//); } assert.equal(G.HOW.etc, undefined);
});
test('教學寫的期限直接用提醒的那一份，改一個地方兩邊都會變', () => {
  assert.match(G.limit(R.firm('jtr')), new RegExp(`${R.firm('jtr').days} 天`)); assert.match(G.limit(R.firm('gb')), /離開日本.*21 天/); assert.match(G.limit(R.firm('pie')), /當天.*離開/); assert.doesNotMatch(JSON.stringify(G.HOW), /180 天|199 天|200 天|21 天/, '期限不要在教學裡再寫一次');
});
test('回程日期填錯、比去程還早時，不能寫出負的天數，要留給人自己填', () => { const bad = [FLY[0], doc('f9', 'flight', { no: 'IT235', date: '2027-01-09', o: 9 })]; assert.equal(G.arrive(T(bad)).days, 0); });
test('最後一段航班從哪裡飛，就寫哪個機場怎麼退稅；不認識的機場給一般說明，不能寫成新千歲', () => {
  const t = from => G.airport({ flights: [{ from: '桃園' }, { from }] }); assert.match(t('新千歲').n, /新千歲/); assert.match(t('CTS').n, /新千歲/); assert.match(JSON.stringify(t('新千歲').steps), /6 點/); assert.doesNotMatch(JSON.stringify(t('福岡')), /新千歲/); assert.doesNotMatch(JSON.stringify(G.airport({ flights: [] })), /新千歲/); assert.doesNotMatch(JSON.stringify(G.airport({ flights: [{ from: '新千歲' }, { from: '廣島' }] }).steps), /Visit Japan Web/, '沒有手機辦理的機場不能叫人用');
});
test('退稅說明要講到最容易出錯的：入境貼紙、整張收據、吃掉用掉、自己寄回去', () => { const s = JSON.stringify(G.TAX); for (const k of [/貼紙/, /整張/, /吃/, /寄/, /90 天/, /分開結帳/]) assert.match(s, k); for (const [zh, jp] of G.SAY) { assert.ok(zh && /[ぁ-んァ-ン]/.test(jp), zh); } });
