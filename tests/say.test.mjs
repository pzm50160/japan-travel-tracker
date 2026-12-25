// 說一句話記帳：把口語變成一筆或好幾筆帳
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { zhNum, say } from '../v2/say.js';
const X = { members: [{ id: 'a', n: '阿明' }, { id: 'b', n: '小美' }, { id: 'c', n: 'Ken' }], me: 'a', cur: 'JPY', today: '2027-02-14', fund: true };   // 2027-02-14 是星期日
const one = (s, x) => { const r = say(s, { ...X, ...x }); assert.equal(r.length, 1, `「${s}」應該是一筆，結果 ${JSON.stringify(r)}`); return r[0]; };

test('中文數字：口語省略的位數要補對', () => {
  for (const [s, n] of [['三千二', 3200], ['三千二百', 3200], ['兩百五', 250], ['一萬二', 12000], ['一千零五十', 1050], ['一千零五', 1005], ['十五', 15], ['二十', 20], ['九十九', 99], ['一萬兩千三', 12300], ['3千2', 3200], ['1.5萬', 15000], ['1萬2千', 12000], ['十萬', 100000], ['一百', 100], ['兩萬五千六百', 25600], ['5', 5], ['3,200', 3200], ['一二〇〇', 1200], ['半', null], ['好吃', null]]) assert.equal(zhNum(s), n, s);
});
test('最常見的一句：品項、金額、日期、誰付的都填好', () => {
  const e = one('昨天晚餐拉麵三千二，小美付'); assert.equal(e.amt, 3200); assert.equal(e.date, '2027-02-13'); assert.equal(e.by, 'b'); assert.equal(e.name, '晚餐拉麵'); assert.equal(e.cat, '餐飲'); assert.equal(e.cur, 'JPY'); assert.equal(e.mode, 'equal'); assert.deepEqual(e.parts, ['a', 'b', 'c']);
});
test('沒說的就用預設：今天、我付、大家平分、現金', () => { const e = one('門票 1500'); assert.deepEqual([e.date, e.by, e.mode, e.pay, e.cat, e.name], ['2027-02-14', 'a', 'equal', '現金', '門票', '門票']); });
test('日期的各種說法', () => {
  for (const [s, d] of [['前天早餐500', '2027-02-12'], ['大前天早餐500', '2027-02-11'], ['2月11日早餐500', '2027-02-11'], ['2/11 早餐 500', '2027-02-11'], ['二月十一號早餐500', '2027-02-11'], ['十二月三十號早餐500', '2026-12-30'], ['星期五早餐500', '2027-02-12'], ['禮拜六早餐五百', '2027-02-13'], ['週日早餐500', '2027-02-14'], ['今天早餐500', '2027-02-14']]) { const e = one(s); assert.equal(e.date, d, s); assert.equal(e.amt, 500, s); assert.equal(e.name, '早餐', s); }
});
test('幣別：說台幣就是台幣，說日幣、円、塊就是當地的錢', () => {
  assert.equal(one('高鐵票台幣一千四百九').cur, 'TWD'); assert.equal(one('高鐵票台幣一千四百九').amt, 1490); assert.equal(one('NT$350 機場捷運').cur, 'TWD'); assert.equal(one('機場捷運150台幣').name, '機場捷運');
  for (const s of ['咖啡 480円', '咖啡日幣480', '咖啡480塊', '咖啡四百八十日圓', '咖啡¥480', '咖啡480元']) { const e = one(s); assert.deepEqual([e.cur, e.amt, e.name], ['JPY', 480, '咖啡'], s); }
  assert.equal(one('咖啡5000韓元', { cur: 'KRW' }).cur, 'KRW'); assert.equal(one('午餐200元', { cur: 'TWD' }).cur, 'TWD'); assert.deepEqual([one('咖啡 US$4.5', { cur: 'USD' }).amt, one('咖啡4.5美金', { cur: 'USD' }).amt], [4.5, 4.5]);
});
test('不是金額的數字不能當成金額：人數、數量、時間', () => {
  assert.equal(one('三個人吃燒肉一萬二').amt, 12000); assert.equal(one('晚上七點半燒肉8800').amt, 8800); assert.equal(one('買兩張票3000').amt, 3000); assert.equal(one('2個人門票1800円').amt, 1800); assert.equal(one('19:30 居酒屋 6400').amt, 6400); assert.equal(one('5杯啤酒2500').amt, 2500);
  assert.equal(one('晚上七點半燒肉8800').time, '19:30'); assert.equal(one('19:30 居酒屋 6400').time, '19:30'); assert.equal(one('下午3點咖啡480').time, '15:00'); assert.equal(one('中午12點拉麵900').time, '12:00');
});
test('怎麼分：幫誰付、我跟誰、請客、只算自己、大家', () => {
  let e = one('幫小美買藥妝2300'); assert.deepEqual([e.by, e.mode, e.parts, e.name], ['a', 'own', ['b'], '藥妝']);
  e = one('我跟小美吃冰1200'); assert.deepEqual([e.mode, e.parts, e.name], ['equal', ['a', 'b'], '冰']);
  e = one('小美和Ken計程車1800，Ken出的'); assert.deepEqual([e.by, e.mode, e.parts], ['c', 'equal', ['b', 'c']]); assert.equal(e.cat, '交通');
  e = one('阿明請客燒肉一萬'); assert.deepEqual([e.by, e.mode, e.parts, e.name], ['a', 'own', ['a'], '燒肉']);
  e = one('我自己的扭蛋400'); assert.deepEqual([e.by, e.mode, e.parts, e.name], ['a', 'own', ['a'], '扭蛋']);
  e = one('大家平分晚餐9000刷卡'); assert.deepEqual([e.mode, e.parts.length, e.pay, e.name], ['equal', 3, '信用卡', '晚餐']);
  e = one('便當1000我付的'); assert.deepEqual([e.by, e.name], ['a', '便當']);
});
test('公費：這趟有收公費才認得，沒有就當成一般的字', () => { assert.equal(one('公費付停車費500').by, 'fund'); assert.equal(one('公費付停車費500', { fund: false }).by, 'a'); });
test('付款方式', () => { for (const [s, p] of [['咖啡480刷卡', '信用卡'], ['咖啡480用PayPay', 'PayPay'], ['咖啡480西瓜卡', 'Suica'], ['咖啡480 suica', 'Suica'], ['咖啡480付現', '現金'], ['咖啡480信用卡付', '信用卡']]) { const e = one(s); assert.equal(e.pay, p, s); assert.equal(e.name, '咖啡', s); } });
test('在哪裡買的，會放進店家', () => { let e = one('在全家買飯糰160'); assert.deepEqual([e.store, e.name, e.cat], ['全家', '飯糰', '餐飲']); e = one('在和商市場吃海鮮丼2400'); assert.deepEqual([e.store, e.name], ['和商市場', '海鮮丼']); });
test('一次說好幾筆：各自成一筆，日期會沿用，補充的話歸給前一筆', () => {
  const r = say('昨天早餐五百，門票兩千，小美付，還有計程車1800刷卡', X); assert.deepEqual(r.map(e => [e.name, e.amt, e.date, e.by, e.pay]), [['早餐', 500, '2027-02-13', 'a', '現金'], ['門票', 2000, '2027-02-13', 'b', '現金'], ['計程車', 1800, '2027-02-13', 'a', '信用卡']]);
  assert.deepEqual(say('早餐500午餐1200晚餐三千', X).map(e => [e.name, e.amt]), [['早餐', 500], ['午餐', 1200], ['晚餐', 3000]]);
  assert.deepEqual(say('昨天，拉麵900', X).map(e => [e.name, e.date]), [['拉麵', '2027-02-13']]);
  assert.deepEqual(say('拉麵900\n今天藥妝3000', X).map(e => e.name), ['拉麵', '藥妝']);
});
test('退款是負數', () => { const e = one('退款泡麵300'); assert.equal(e.amt, -300); assert.equal(e.name, '泡麵'); });
test('沒有金額就沒有結果；只有金額時用分類當名稱，不會是空白', () => { assert.deepEqual(say('今天好累', X), []); assert.deepEqual(say('', X), []); const e = one('480'); assert.equal(e.name, '其他'); assert.equal(one('我付了三千').name, '其他'); });
test('分類猜得合理', () => { for (const [s, c] of [['便利商店零食500', '超市'], ['超市5000', '超市'], ['JR車票700', '交通'], ['加油4000', '交通'], ['住宿費12000', '住宿'], ['感冒藥1200', '藥品'], ['伴手禮3000', '購物'], ['纜車2100', '交通'], ['水族館2400', '門票'], ['啤酒600', '餐飲'], ['神秘東西100', '其他']]) assert.equal(one(s).cat, c, s); });
test('旅伴名字剛好是品項的一部分時，不能把字吃掉', () => { const e = one('明太子飯糰200', { members: [{ id: 'a', n: '明' }, { id: 'b', n: '小美' }] }); assert.equal(e.name, '明太子飯糰'); assert.equal(e.mode, 'equal'); assert.equal(e.by, 'a'); });
test('只有自己一個人的旅程，就算自己的', () => { const e = one('拉麵900', { members: [{ id: 'a', n: '阿明' }] }); assert.deepEqual([e.mode, e.parts], ['own', ['a']]); });
test('英文名字緊跟在金額後面，也要分成兩筆', () => { assert.deepEqual(say('早餐500小美付午餐1200Ken付', X).map(e => [e.name, e.amt, e.by]), [['早餐', 500, 'b'], ['午餐', 1200, 'c']]); });
test('說單價要乘起來：三個每個八百是 2400、每人八百要乘人數', () => {
  let e = one('買了三個御守每個八百'); assert.deepEqual([e.amt, e.name], [2400, '三個御守']); assert.equal(one('兩張票一張1500').amt, 3000); assert.equal(one('纜車每人2100').amt, 6300); e = one('我跟小美看表演每人六千'); assert.deepEqual([e.amt, e.parts], [12000, ['a', 'b']]); assert.equal(one('纜車一個人2100').amt, 6300); assert.equal(one('四個人纜車每人2100').amt, 8400, '有說人數就用說的人數'); assert.equal(one('買了三個御守一共八百').amt, 800);
});
test('最後補一句「都是我付的／都刷卡」，前面每一筆都算', () => { const r = say('拉麵九百五，煎餃四百，都是小美付的', X); assert.deepEqual(r.map(e => [e.by, e.note]), [['b', ''], ['b', '']]); assert.deepEqual(say('拉麵950，煎餃400，全部刷卡', X).map(e => e.pay), ['信用卡', '信用卡']); });
test('誰欠誰：錢算在欠的人頭上', () => { let e = one('小美欠我500'); assert.deepEqual([e.by, e.mode, e.parts], ['a', 'own', ['b']]); e = one('我欠Ken計程車800'); assert.deepEqual([e.by, e.parts, e.name], ['c', ['a'], '計程車']); });
test('店名說在「買」前面；開頭的「晚上、我們」不留在名稱裡', () => {
  let e = one('7-11買咖啡跟飯糰一共三百六十八塊'); assert.deepEqual([e.store, e.name, e.amt], ['7-11', '咖啡跟飯糰', 368]); e = one('100円商店買杯子330'); assert.deepEqual([e.store, e.name, e.amt], ['100円商店', '杯子', 330]);
  for (const [s, n] of [['晚上吃燒肉花了一萬二', '燒肉'], ['我們三個人吃火鍋一共九千六', '火鍋'], ['下午茶1200', '下午茶'], ['我們買票1500', '票'], ['退稅三千', '退稅']]) assert.equal(one(s).name, n, s);
});
test('品項和金額分開說，也接得起來', () => { assert.deepEqual(say('拉麵，九百', X).map(e => [e.name, e.amt]), [['拉麵', 900]]); assert.deepEqual(say('早餐500，拉麵，900', X).map(e => [e.name, e.amt]), [['早餐', 500], ['拉麵', 900]]); });
