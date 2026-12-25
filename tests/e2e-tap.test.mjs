// 每一頁、每個視窗的按鈕都用手指真的點一次：點得到、沒被擋住、不會出錯
import { test, before, after } from 'node:test'; import assert from 'node:assert/strict';
import { P, PAGES, launch, wait, errs } from './phone.mjs'; import { start } from './server.mjs'; import * as C from '../v2/core.js';
const PORT = 6118, today = C.local(new Date()), day = n => C.addDay(today, n); let S, B, A; const doc = (id, kind, data) => S.db.query(`insert into trip_docs(trip_id,id,kind,data) values('t1',$1,$2,$3)`, [id, kind, JSON.stringify(data)]);
const OUT = ['logout', 'leave', 'reload', 'tkDel'];   // 按了會離開這趟旅程或重開網頁，別的測試已經測過
const list = sel => A.p.evaluate(sel => { const n = {}; return [...document.querySelectorAll(sel)].filter(b => b.checkVisibility() && !b.disabled).map(b => { const k = (b.dataset.a || b.tagName) + (b.dataset.k ? ':' + b.dataset.k : ''); n[k] = (n[k] || 0) + 1; return { k, i: n[k] - 1, a: b.dataset.a || '', t: (b.getAttribute('aria-label') || b.innerText).trim().slice(0, 16) }; }).filter(x => x.i < 2); }, sel);
// 捲到看得見的地方，看手指點下去會不會點到別的東西
const spot = (sel, x) => A.p.evaluate((sel, x) => { document.querySelector('#toast').hidden = true; let n = -1; const b = [...document.querySelectorAll(sel)].filter(b => b.checkVisibility() && !b.disabled).find(b => (b.dataset.a || b.tagName) + (b.dataset.k ? ':' + b.dataset.k : '') === x.k && ++n === x.i); if (!b) return null; b.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }); const r = b.getClientRects()[0], p = [r.x + r.width / 2, r.y + r.height / 2], h = document.elementFromPoint(...p); return { p, ok: !!h && (b.contains(h) || h.contains(b)), h: h ? h.tagName + ' ' + (h.id || h.className?.baseVal || h.className || '') : '畫面外' }; }, sel, x);
const PG = '#app button[data-a],#app [role=button][data-a]', DL = 'dialog[open] button';
before(async () => {
  S = await start(PORT); B = await launch(); await S.db.query(`insert into trips (id,name,start_date,end_date,budget,rate,currency,invite_code) values ('t1','按按看',$1,$2,100000,0.2,'JPY','TAP118')`, [day(-1), day(3)]); await S.db.exec(`insert into members (id,trip_id,name,emoji) values ('m1','t1','阿明','😎'),('m2','t1','小美','👩'),('m3','t1','還沒加入','🧔')`);
  for (const [u, m, r] of [[S.a.id, 'm1', 'owner'], [S.b.id, 'm2', 'member']]) await S.db.query(`insert into user_trips (user_id,trip_id,member_id,role) values ($1,'t1',$2,$3)`, [u, m, r]);
  await S.db.query(`insert into expenses (id,trip_id,name,amount,amount_original,currency,date,cat,pay,store,payer_id,split_mode,participants,created_by,sort_order,created_at) values ('e1','t1','火鍋',900,900,'TWD',$1,'餐飲','現金','','m2','equal','{"m1":true,"m2":true}','m1',600,now())`, [today]);
  for (const [i, k, d] of [['spot:a', 'spot', { name: '監獄', ll: '43.99,144.23' }], ['spot:b', 'spot', { name: '還沒有位置' }], ['spot:h', 'spot', { name: '飯店', ll: '44.01,144.26' }], ['i:1', 'item', { d: today, o: 1, t: '23:58', txt: '看監獄', spot: 'a', tr: ['步行'] }], ['i:2', 'item', { d: today, o: 2, t: '23:59', txt: '吃飯', spot: 'b' }], ['hotel:1', 'hotel', { from: today, n: 2, spot: 'h' }], ['f1', 'flight', { d: today, no: 'CI1', from: '桃園', to: '新千歲', dep: '23:50', arr: '23:55' }], ['w1', 'wish', { t: '小樽運河', by: 'm1', o: 1 }], ['vote:w1:m1', 'vote', { w: 'w1', by: 'm1' }], ['dy1', 'diary', { d: today, by: 'm1', txt: '好冷' }]]) await doc(i, k, d);
  A = await P.open('甲', B, `http://localhost:${PORT}/v2/`); await A.login('a@test.test'); await A.tap('按按看'); await wait(500); await A.p.evaluate(() => { navigator.share = async () => {}; window.print = () => {}; });
});
after(async () => { await B?.close(); S?.close(); });
test('邀請旅伴：傳出去的文字有旅程名稱和邀請連結', async () => { await A.go('today'); await A.p.evaluate(() => { navigator.share = async d => { window.sh = [d.text, d.url].join(' '); }; }); await A.sel('[data-a=invite]'); const t = await A.p.evaluate(() => window.sh); assert.match(t, /按按看/); assert.match(t, /join=TAP118/); });
test('修改住宿：改晚數存得進去', async () => { await A.go('plan'); await A.tap('航班與住宿'); await A.sel('[data-a=hotel][data-id="hotel:1"]'); await A.fill('n', 3); await A.ok('住宿已儲存'); await A.synced(); assert.equal((await S.db.query(`select data->>'n' n from trip_docs where id='hotel:1'`)).rows[0].n, '3'); await A.tap('每日行程'); });
test('離線存起來：存到一半可以停，不會再顯示進度', async () => {
  await A.p.evaluate(() => { const f = window.fetch; window.fetch = async (u, o) => { if (String(u).includes('/ext/tile/')) await new Promise(r => setTimeout(r, 400)); return f(u, o); }; }); await A.go('save'); await A.tap('開始存起來'); await A.see('存好 '); await A.tap('停止'); await A.see('已停止'); await wait(900); assert.equal(await A.p.$('#preBar'), null); await A.see('開始存起來');
});
test('每一頁的每個按鈕：手指點得到，點了不出錯；打開的視窗裡面的按鈕也點得到', async () => {
  const bad = []; let n = 0, m = 0;
  for (const v of [...PAGES, 'map', 'stamp', 'film', 'save']) {
    await A.go(v); await wait(300); const seen = errs.length;
    for (const x of await list(PG)) {
      if (OUT.includes(x.a)) continue; if (await A.p.evaluate(() => location.hash.slice(1)) !== v) await A.go(v); const s = await spot(PG, x); if (!s) continue; n++;   // 上一個按鈕按完畫面換了，這個不在了
      if (!s.ok) { bad.push(`${v}「${x.t}」${x.k} 被擋住：${s.h}`); continue; } await A.p.touchscreen.tap(...s.p); await wait(130);
      if (await A.p.$('dialog[open]')) {
        await wait(320); for (const y of await list(DL)) { const z = await spot(DL, y); if (z) { m++; if (!z.ok) bad.push(`${v} 視窗〔${await A.p.$eval('dialog h2', e => e.innerText)}〕「${y.t}」被擋住：${z.h}`); } }
        await A.p.evaluate(() => { const c = document.querySelector('dialog[open] [data-a=close]'); c?.click(); }); await wait(60); await A.p.evaluate(() => { document.querySelector('dialog[open]')?.close(); });
      }
      if (!await A.p.$('nav a')) throw new Error(`${v}「${x.t}」${x.k} 按了以後離開旅程`);
    }
    for (const e of errs.slice(seen)) bad.push(`${v} 出錯：${e}`);
  }
  console.log(`頁面按鈕 ${n} 個、視窗按鈕 ${m} 個`); assert.deepEqual(bad, []); assert.ok(n > 60, '按到的太少，可能畫面沒打開');
});
test('整段測試沒有程式錯誤', () => assert.deepEqual(errs, []));
