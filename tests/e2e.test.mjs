// 用真的瀏覽器走一遍主要流程。後端是 server.mjs（本機資料庫＋真正的權限規則）。
import { test, before, after } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'fs'; import os from 'os'; import path from 'path';
import { P, launch, wait, errs } from './phone.mjs'; import { start } from './server.mjs'; import * as C from '../v2/core.js';
const PORT = 5299, URL_ = `http://localhost:${PORT}/v2/`;
let S, B, A, G; const today = C.local(new Date()), day = n => C.addDay(today, n);
const rows = async (q, a) => (await S.db.query(q, a)).rows;

let jpg;
before(async () => {
  S = await start(PORT); B = await launch();
  // 舊版留下來的旅程：沒有新欄位的值、牌局在 game_data
  const gd = { sessions: [{ id: 's1', name: '第一晚', date: day(-1), players: [{ id: 'p1', ref_id: 'm1', name: '小安' }, { id: 'p2', name: '路人' }], rounds: [{ id: 'r1', date: day(-1), scores: { p1: 30, p2: -30 } }, { id: 'r2', date: day(-1), scores: { p1: -10, p2: 10 } }] }] };
  await S.db.query(`insert into trips (id,name,start_date,end_date,budget,rate,invite_code,game_data) values ('old1','大阪舊旅程',$1,$2,100000,0.21,'OLD123',$3)`, [day(-1), day(3), JSON.stringify(gd)]);
  await S.db.exec(`insert into members (id,trip_id,name,emoji) values ('m1','old1','小安','😊'),('m2','old1','小波','😎'),('m3','old1','阿成','🧔')`);
  await S.db.query(`insert into user_trips (user_id,trip_id,member_id,role) values ($1,'old1','m1','owner')`, [S.a.id]);
  const e = (id, name, amt, d, by, split, parts, o) => S.db.query(`insert into expenses (id,trip_id,name,amount,amount_original,currency,date,cat,pay,store,payer_id,split_mode,participants,created_by,sort_order,created_at) values ($1,'old1',$2,$3,$3,'JPY',$4,'餐飲','現金','',$5,$6,$7,$5,$8,now())`, [id, name, amt, d, by, split, JSON.stringify(parts), o]);
  await e('e1', '章魚燒', 1000, today, 'm1', 'equal', { m1: true, m2: true }, 600); await e('e2', '地鐵票', 500, today, 'm2', 'payer', {}, 700); await e('e3', '晚餐', 9000, day(-1), 'm3', 'equal', { m1: true, m2: true, m3: true }, 1100); await e('e4', '咖啡', 450, today, 'm1', 'payer', {}, 800);
  A = await P.open('甲', B, URL_); jpg = path.join(os.tmpdir(), 'trip-e2e.jpg'); fs.writeFileSync(jpg, await A.p.screenshot({ type: 'jpeg' }));
});
after(async () => { await B?.close(); S?.close(); fs.existsSync(jpg) && fs.unlinkSync(jpg); });

test('登入、打開舊版旅程，金額與舊版算法一致', async () => {
  await A.see('旅遊記帳'); await A.p.type('#a-email', 'a@test.test'); await A.p.type('#a-pw', '錯的密碼'); await A.sel('#authForm .main'); await A.see('信箱或密碼不對'); await A.shot('01登入');
  await A.p.evaluate(() => { document.querySelector('#a-pw').value = ''; document.querySelector('#a-email').value = ''; }); await A.login('a@test.test');
  await A.see('大阪舊旅程'); await A.shot('02旅程清單'); await A.tap('大阪舊旅程', '.tr'); await A.see('今天花費'); const t = await A.app();
  assert.match(t, /第 2 天，共 5 天/); assert.match(t, /NT\$410/); assert.match(t, /預算剩下/); await A.shot('03今天'); await A.synced();
});
test('記帳：平分、自訂分攤（沒填的自動平分）、幫別人付、台幣；存完資料庫真的有', async () => {
  await A.tap('記帳'); await A.shot('04記帳'); await A.ok('請填金額'); await A.fill('amt', 3000); await A.fill('name', '燒肉'); await A.tap('小安付款', 'summary'); await A.tap('自訂金額'); await A.fill('custom.m1', 1500); await A.see('沒填的 2 人平分剩下的 ¥1,500'); await A.shot('05自訂分攤'); await A.fill('custom.m2', 1600); await A.ok('要等於'); await A.fill('custom.m2', ''); await A.ok('已儲存'); await A.synced();
  let [r] = await rows(`select * from expenses where name='燒肉'`); assert.deepEqual(r.participants, { m1: 1500, m2: 750, m3: 750 }); assert.equal(+r.amount_twd, 630); assert.equal(r.created_by, 'm1');
  await A.tap('記帳'); await A.sel('[data-a=curSwap]'); await A.fill('amt', 200); await A.fill('name', '機場接送'); await A.tap('交通'); await A.tap('小安付款', 'summary'); await A.tap('只算一個人'); await A.tap('小波', '[data-k=parts]'); await A.fill('time', ''); await A.ok('已儲存'); await A.synced();
  [r] = await rows(`select * from expenses where name='機場接送'`); assert.equal(r.currency, 'TWD'); assert.deepEqual(r.participants, { m2: true }); assert.equal(r.time_min, null); assert.equal(+r.amount_twd, 200);
});
test('修改、刪除後復原；別人記的只能看', async () => {
  await A.go('money'); await A.tap('章魚燒', '.exp'); await A.fill('amt', 1200); await A.ok('已儲存'); await A.synced(); assert.equal(+(await rows(`select amount from expenses where id='e1'`))[0].amount, 1200);
  await A.tap('咖啡', '.exp'); await A.tap('刪除'); await A.see('已刪除'); await A.synced(); assert.equal((await rows(`select 1 from expenses where id='e4'`)).length, 0); await A.sel('#toast [data-a=undo]'); await A.see('已復原'); await A.synced(); assert.equal((await rows(`select 1 from expenses where id='e4'`)).length, 1);
  await A.tap('地鐵票', '.exp'); await A.see('只有記的人能修改'); assert.equal(await A.p.$eval('[data-f=amt]', e => e.matches(':disabled')), true); await A.sel('[data-a=close]');
});
test('紀錄頁：搜尋、依分類、依付款人、日期收合', async () => {
  await A.go('money'); await A.shot('06紀錄'); assert.doesNotMatch(await A.app(), /晚餐/); await A.p.type('#q', '晚餐'); await A.see('符合 1 筆'); assert.match(await A.app(), /晚餐/); await A.p.evaluate(() => { const q = document.querySelector('#q'); q.value = ''; q.dispatchEvent(new Event('input', { bubbles: true })); });
  await A.tap('依分類'); await A.see('交通'); await A.shot('07分類'); await A.tap('依付款人'); await A.see('晚餐'); await A.tap('依日期');
});
test('拖曳排序：放開才換位置，標示手動，資料庫有存', async () => {
  await A.tap('調整順序'); const h = await A.p.$$('.sorting'), names = await A.p.$$eval('.sorting', a => a.map(e => e.dataset.id)); await A.p.evaluate(e => scrollBy(0, e.getBoundingClientRect().top - 200), h[0]);   /* 放手的位置要避開螢幕底部的自動捲動區 */ const b0 = await h[0].boundingBox(), b2 = await h[2].boundingBox(), m = A.p.mouse;
  await m.move(b0.x + 90, b0.y + 20); await m.down(); await m.move(b0.x + 90, b0.y + 60, { steps: 4 }); await m.move(b0.x + 90, Math.min(b2.y + b2.height / 2 + 10, 720), { steps: 8 }); await A.shot('08拖曳'); await m.up(); await A.see('順序已調整');
  const n2 = await A.p.$$eval('.sorting', a => a.map(e => e.dataset.id)); assert.deepEqual(n2, [names[1], names[2], names[0], ...names.slice(3)]); await A.see('手動'); await A.synced(); assert.equal((await rows(`select sort_manual from expenses where id=$1`, [names[0]]))[0].sort_manual, true); await A.tap('完成排序');
});
test('分攤頁的還款建議跟核心算法一致，記還款後會變', async () => {
  await A.tap('分攤'); await A.see('怎麼還最簡單'); await A.shot('09分攤'); const T = C.build({ trip: (await rows(`select * from trips where id='old1'`))[0], mem: Object.fromEntries((await rows(`select * from members where trip_id='old1'`)).map(x => [x.id, x])), exp: Object.fromEntries((await rows(`select * from expenses where trip_id='old1'`)).map(x => [x.id, { ...x, created_at: '' }])), doc: {} });
  const p = C.plan(C.nets(T)), t = await A.app(); p.forEach(x => assert.ok(t.includes(C.fmt(x.amt, 'TWD')), JSON.stringify(x) + t)); assert.ok(p.length); await A.tap('已還款'); await A.see('已記下還款'); await A.synced(); assert.equal((await rows(`select 1 from trip_docs where kind='settle' and not deleted`)).length, 1);
  await A.tap('統計'); await A.see('花最多的 10 筆'); await A.shot('10統計'); await A.tap('紀錄');
});
test('照片：記帳附照片會上傳，頭像可裁切', async () => {
  await A.tap('記帳'); await A.fill('amt', 100); await A.fill('name', '有照片'); await A.file('[data-file=exp]', jpg); await A.see('拿掉照片'); await A.ok('已儲存'); await A.synced(); const [r] = await rows(`select photo_url from expenses where name='有照片'`); assert.ok(S.files.has(r.photo_url.split('/public/')[1]), r.photo_url);
  await A.go('info'); await A.p.$eval('[aria-label$="修改 小安"]', e => e.click()); await wait(200); await A.file('[data-file=mem]', jpg); await A.see('調整頭像'); await A.shot('11頭像'); await A.ok(); await A.see('修改旅伴'); await A.ok('已儲存'); await A.synced(); assert.match((await rows(`select avatar_url from members where id='m1'`))[0].avatar_url, /avatars\//);
  await A.go('today'); await A.file('#coverFile', jpg); await A.see('封面已更新'); await A.synced(); assert.match((await rows(`select cover_photos from trips where id='old1'`))[0].cover_photos[0], /covers\//);
});
test('掃描收據：依品項拆帳、已給錢、失敗可改手動', async () => {
  S.receipt = { store_name_zh: '7-11', store_name_ja: 'セブン', date: today, time: '09:30', category: '超市', payment: 'Suica', total: 1000, tax: 74, tax_included: true, items: [{ name_zh: '飯糰', name_ja: 'おにぎり', price: 200, quantity: 2 }, { name_zh: '便當', name_ja: '弁当', price: 600, quantity: 1 }] };
  await A.tap('記帳'); await A.file('[data-file=scan]', jpg); await A.see('每一項算誰的'); await A.shot('12收據'); await A.tap('拆出 1 個');
  const pick = (i, v) => A.p.evaluate((i, v) => { const s = document.querySelector(`[data-own="${i}"]`); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); }, i, v); await pick(1, 'm2'); await wait(100); await pick(2, 'ALL'); await wait(100); await A.p.$eval('[data-paid="1"]', e => e.click()); await A.ok('已分成 3 筆'); await A.synced();
  const r = await rows(`select amount,payer_id,split_mode,participants,store,time_min,pay from expenses where name='7-11' order by amount`); assert.deepEqual(r.map(x => [+x.amount, x.payer_id, x.split_mode, Object.keys(x.participants).length]).sort(), [[200, 'm1', 'payer', 0], [200, 'm2', 'payer', 0], [600, 'm1', 'equal', 3]].sort()); assert.equal(r[0].time_min, 570); assert.equal(r[0].store, '7-11');
  S.receipt = null; await A.tap('記帳'); await A.file('[data-file=scan]', jpg); await A.see('辨識失敗'); await A.tap('改成手動記帳'); await A.see('拿掉照片'); await A.sel('[data-a=close]');
});
test('牌局：帶入舊版牌局不重複，記一局自動算贏家', async () => {
  await A.go('game'); await A.see('舊版有 1 場牌局（2 局）'); await A.tap('帶入舊版牌局'); await A.see('第一晚'); await A.synced(); await A.go('today'); await A.go('game'); assert.doesNotMatch(await A.app(), /還沒帶過來/); await A.see('紀錄之最');
  await A.tap('記一局'); await A.tap('贏家'); const o = await A.p.$$eval('.gr input', a => a.map(e => [e.dataset.f, e.readOnly])); await A.fill(o.find(x => !x[1])[0], -25); await A.see('加起來剛好是 0'); await A.shot('13記一局'); await A.ok('已記錄這一局'); await A.synced(); assert.equal((await rows(`select 1 from trip_docs where kind='round' and not deleted`)).length, 3); await A.see('+45'); await A.shot('14牌局');
});
test('行李：勾選只有自己、舊版自訂項目共用', async () => {
  await S.db.query(`insert into user_pack (user_id,data) values ($1,$2)`, [S.a.id, JSON.stringify({ customItems: [{ emoji: '🎮', name: '掌機', cat: '自訂' }], hiddenItems: ['護照'] })]); await A.p.reload(); await wait(800); await A.go('pack'); await A.see('掌機'); await A.shot('15行李'); await A.p.$eval('[data-pk="掌機"]', e => e.click()); await wait(200); await A.synced();
  const [d] = await rows(`select * from trip_docs where kind='pack'`); assert.equal(d.owner, S.a.id); assert.equal(d.data.st['掌機'], 'check'); await A.tap('編輯清單'); await A.tap('＋ 新增項目'); await A.fill('name', '望遠鏡'); await A.ok('已新增'); await wait(400); assert.equal((await rows(`select data from user_pack`))[0].data.customItems.length, 2);
});
test('斷網：重新打開仍看得到、可記帳，連上線自動補送且不重複', async () => {
  await A.p.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration())?.active); await A.p.reload(); await wait(800); await A.synced(); await A.p.setOfflineMode(true); S.down = true; await A.p.reload(); await wait(1000); await A.go('money'); await A.see('沒有網路'); await A.tap('記帳'); await A.fill('amt', 777); await A.fill('name', '離線記的'); await A.ok('已存在手機'); await A.see('等待上傳'); await A.shot('16離線'); assert.equal((await rows(`select 1 from expenses where name='離線記的'`)).length, 0);
  await A.p.reload(); await wait(800); await A.go('money'); await A.see('離線記的'); S.down = false; await A.p.setOfflineMode(false); await A.p.evaluate(() => dispatchEvent(new Event('online'))); await A.synced(); assert.equal((await rows(`select 1 from expenses where name='離線記的'`)).length, 1);
});
test('用行程檔建立旅程：行程、地點、清單、封面都帶進來', async () => {
  const f = path.join(os.tmpdir(), 'trip-e2e.json'); const j = { v: 1, name: '測試行程', start: '2027-02-10', end: '2027-02-12', currency: 'JPY', docs: [{ id: 'spot:h', kind: 'spot', data: { name: '測試飯店', tel: '012-345', mc: '1 2 3', addr: '測試地址 1' } }, { id: 'day:2027-02-11', kind: 'day', data: { title: '到網走', area: '網走', tips: ['提醒一'] } }, { id: 'i:1', kind: 'item', data: { d: '2027-02-11', o: 1, t: '09:00', txt: '搭船', must: true, tr: ['破冰船'], spot: 'h' } }, { id: 'h:0', kind: 'hotel', data: { spot: 'h', from: '2027-02-11', n: 1 } }, { id: 'g:1', kind: 'todog', data: { title: '機票', o: 1 } }, { id: 't:1', kind: 'todo', data: { g: 'g:1', o: 1, t: '訂機票' } }, { id: 'f:0', kind: 'flight', data: { no: 'IT234', from: '桃園', to: '新千歲', date: '2027-02-11', ft: '06:20', tt: '11:05' } }, { id: 'l:0', kind: 'local', data: { title: '必吃', items: [['網走', '海鮮']] } }, { id: 'p:1', kind: 'packx', data: { title: '衣物', items: [['雪褲', '']] } }] };
  const real = new URL('../行程檔/北海道道東冬季自駕.json', import.meta.url), use = fs.existsSync(real); fs.writeFileSync(f, use ? fs.readFileSync(real) : JSON.stringify(j)); const n = (use ? JSON.parse(fs.readFileSync(real)) : j).docs.length;
  await A.go('trips'); await A.tap('建立新旅程'); await A.tap('用行程檔'); await A.file('[data-file=trip]', f); fs.unlinkSync(f); await A.see('已選'); await A.shot('17建立旅程'); await A.ok('旅程已建立'); await A.synced(); const [t] = await rows(`select * from trips where id<>'old1'`); assert.equal(t.currency, 'JPY'); assert.equal((await rows(`select 1 from trip_docs where trip_id=$1`, [t.id])).length, n); assert.equal((await rows(`select role from user_trips where trip_id=$1`, [t.id]))[0].role, 'owner');
  await A.sel('.days button:nth-child(2)'); await A.shot('18行程'); await A.tap('航班與住宿'); await A.shot('19航班'); await A.tap('每日行程'); await A.go('today'); await A.see('距離出發'); await wait(300); await A.shot('20出發前'); for (const [h, k] of [['todo', '21待辦'], ['phrases', '22會話'], ['sos', '23緊急'], ['local', '24當地'], ['more', '25更多'], ['info', '26設定']]) { await A.go(h); await A.shot(k); }
});
test('行程：新增、改時間會重排、刪除、修改旅程日期不弄丟行程', async () => {
  await A.go('plan'); await A.sel('.days button:nth-child(3)'); await A.tap('＋ 新增行程'); await A.fill('t', '07:05'); await A.fill('txt', '早起看海'); await A.ok('行程已儲存'); const first = () => A.p.$eval('.tl h3', e => e.innerText); assert.equal(await first(), '早起看海'); await A.p.$eval('[aria-label$="修改 早起看海"]', e => e.click()); await wait(150); await A.fill('t', '23:50'); await A.ok('行程已儲存'); assert.equal(await A.p.$$eval('.tl h3', a => a.at(-1).innerText), '早起看海');
  await A.p.$eval('[aria-label$="修改 早起看海"]', e => e.click()); await wait(150); await A.tap('刪除'); await A.see('已刪除'); assert.doesNotMatch(await A.app(), /早起看海/); await A.go('info'); await A.tap('修改旅程'); await A.fill('end', '2027-02-10'); await A.ok('還有行程'); await A.sel('[data-a=close]');
});
test('旅伴用邀請碼免註冊加入：可記帳、即時同步，不能改旅程設定', async () => {
  G = await P.open('乙', B, URL_); await G.see('免註冊'); await G.tap('免註冊，用邀請碼加入'); await G.p.waitForSelector('dialog[open] [data-f=code]'); await wait(300); await G.fill('code', 'xxxxxx'); await G.ok('找不到這個邀請碼'); await G.fill('code', 'old123'); await G.ok('你是哪一位'); await G.shot('27加入'); await G.tap('小波'); await G.ok('已加入'); assert.match(await G.text(), /大阪舊旅程|今天花費/);
  await G.tap('記帳'); await G.fill('amt', 640); await G.fill('name', '小波買的'); await G.ok('已儲存'); await G.synced(); assert.equal((await rows(`select created_by from expenses where name='小波買的'`))[0].created_by, 'm2'); await G.go('info'); assert.doesNotMatch(await G.app(), /修改旅程|封存旅程/); await G.go('trips'); assert.doesNotMatch(await G.app(), /建立新旅程/);
  await A.go('trips'); await A.tap('大阪舊旅程', '.tr'); await A.go('money'); await A.see('小波買的');
});
test('兩個人同時改不同筆不會互相蓋掉；改到已被刪除的會說明', async () => {
  S.down = true; await A.tap('章魚燒', '.exp'); await A.fill('name', '章魚燒改'); await A.ok(); S.down = false; await S.db.exec(`update expenses set amount=555, amount_twd=117 where id='e4'`); await A.sync(); const r = await rows(`select id,name,amount from expenses where id in ('e1','e4') order by id`); assert.equal(r[0].name, '章魚燒改'); assert.equal(+r[1].amount, 555); await A.see('¥555');
  await A.tap('咖啡', '.exp'); await A.fill('name', '咖啡改'); await S.db.exec(`delete from expenses where id='e4'`); await A.ok(); await A.see('1 筆沒存進去'); await A.sel('#net'); await A.see('已經被其他人刪除'); await A.shot('28沒存進去'); await A.tap('放棄這些修改'); await A.synced();
});
test('主要貨幣、封存唯讀、解除封存', async () => {
  await A.go('info'); await A.tap('日圓'); await A.go('money'); assert.match(await A.p.$eval('#tot', e => e.innerText), /^¥/); await A.go('info'); await A.tap('台幣'); await A.tap('封存旅程'); await A.ok('旅程已封存'); await A.synced(); await A.go('money'); await A.tap('記帳', 'nav button'); await A.see('不能新增花費'); await A.tap('章魚燒改', '.exp'); await A.see('只能查看'); await A.sel('[data-a=close]'); await A.go('info'); await A.tap('解除封存'); await A.see('已解除封存'); await A.synced(); assert.equal((await rows(`select archived from trips where id='old1'`))[0].archived, false);
});
test('有新版本會提示更新', async () => {
  S.override['core.js'] = fs.readFileSync(new URL('../v2/core.js', import.meta.url), 'utf8') + '\n// 新版'; await A.p.evaluate(async () => (await navigator.serviceWorker.ready).active.postMessage('check')); await A.see('有新版本'); S.override = {};
});
test('登出會清掉手機裡的資料，換人登入看不到前一個人的旅程', async () => {
  await A.go('trips'); await A.tap('登出'); await A.see('離線資料會清除'); await A.ok(); await A.see('註冊'); const left = await A.p.evaluate(() => new Promise(r => { const q = indexedDB.open('trip-app', 1); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').getAllKeys(); g.onsuccess = () => r(g.result.length); }; })); assert.equal(left, 0); await A.login('b@test.test'); await A.see('還沒有旅程'); assert.doesNotMatch(await A.app(), /大阪/);
});
test('整個過程沒有程式錯誤，也沒有橫向捲動', async () => { assert.deepEqual(errs, []); assert.equal(await A.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true); });
test('資料庫還沒更新時，會清楚說明而不是壞掉', async () => {
  const s = await start(PORT + 1, { v2: false }); try { await s.db.query(`insert into trips (id,name,start_date,end_date,budget,rate,invite_code) values ('z','甲',$1,$1,1,0.2,'ZZZ')`, [today]); await s.db.query(`insert into user_trips (user_id,trip_id,member_id) values ($1,'z','m')`, [s.a.id]); const c = await B.createBrowserContext(), p = await c.newPage(); await p.goto(`http://localhost:${PORT + 1}/v2/`); await wait(500); await p.type('#a-email', 'a@test.test'); await p.type('#a-pw', 'test1234'); await p.click('#authForm .main'); await wait(1200); assert.match(await p.evaluate(() => document.body.innerText), /資料庫還沒更新/); } finally { s.close(); }
});
