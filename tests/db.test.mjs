// 資料庫權限測試：驗「誰可以做什麼」，不是驗 SQL 怎麼寫。
import test from 'node:test'; import assert from 'node:assert/strict';
import { openDb, as, sqlFile } from './db.mjs';
const U = n => ({ id: `00000000-0000-0000-0000-00000000000${n}` });
const owner = U(1), mate = U(2), thief = U(3), guest = { ...U(4), anon: true };
async function seed(db) {
  await db.exec(`insert into trips(id,name,rate,invite_code) values ('t1','旅程',0.2,'ABC123'),('t0','無主旅程',0.2,'ZZZ');
    insert into members(id,trip_id,name) values ('m1','t1','甲'),('m2','t1','乙'),('m4','t1','丙'),('m0','t0','舊人');
    insert into user_trips(user_id,trip_id,member_id) values ('${owner.id}','t1','m1'),('${mate.id}','t1','m2'),('${guest.id}','t1','m4');`);
}
const q = (db, u, s, p) => as(db, u, tx => tx.query(s, p));
const sneakIn = db => q(db, thief, `insert into user_trips(user_id,trip_id,member_id) values ($1,'t1','m1')`, [thief.id]);

test('更新前確實有漏洞：外人知道旅程代號就能加入（證明測試抓得到）', async () => {
  const db = await openDb({ v2: false }); await seed(db); await sneakIn(db);
  assert.equal((await q(db, thief, `select * from trips where id='t1'`)).rows.length, 1);
});

const db = await openDb(); await seed(db);
test('外人不能把自己加進已經有人的旅程，也不能認領無主的舊旅程', async () => {
  await assert.rejects(sneakIn(db), /row-level security/);
  await assert.rejects(q(db, thief, `insert into user_trips(user_id,trip_id,member_id) values ($1,'t0','m0')`, [thief.id]), /row-level security/);
});
test('外人不能把自己的旅程紀錄改成別人的旅程', async () => {
  await q(db, thief, `insert into trips(id,name) values ('t9','自己的')`);
  await q(db, thief, `insert into user_trips(user_id,trip_id,member_id) values ($1,'t9','m9')`, [thief.id]);
  await assert.rejects(q(db, thief, `update user_trips set trip_id='t1'`), /row-level security/);
});
test('正常建立旅程、改自己的身分仍然可以', async () => {
  await q(db, thief, `insert into members(id,trip_id,name) values ('m9','t9','丁')`);
  assert.equal((await q(db, owner, `update user_trips set member_id='m2' where trip_id='t1' returning 1`)).rows.length, 1);
  await q(db, owner, `update user_trips set member_id='m1' where trip_id='t1'`);
});
test('行程資料只有旅伴能讀寫；行李勾選只有本人看得到', async () => {
  await q(db, guest, `insert into trip_docs(trip_id,id,kind) values ('t1','i1','item')`);
  await q(db, owner, `insert into trip_docs(trip_id,id,kind,owner) values ('t1','p1','pack',$1)`, [owner.id]);
  assert.deepEqual((await q(db, mate, `select id from trip_docs`)).rows, [{ id: 'i1' }]);
  assert.equal((await q(db, thief, `select id from trip_docs`)).rows.length, 0);
  await assert.rejects(q(db, thief, `insert into trip_docs(trip_id,id,kind) values ('t1','x','item')`), /row-level security/);
  await assert.rejects(q(db, null, `select id from trip_docs`), /permission denied/);
});
test('舊帳補上的台幣跟原本畫面相同，之後改匯率不再變動', async () => {
  const o = await openDb({ v2: false }); await seed(o);
  await o.exec(`insert into expenses(id,trip_id,amount,currency) values ('e1','t1',1560,'JPY'),('e2','t1',300,'TWD'); insert into expenses(id,trip_id,amount,currency,amount_twd) values ('e3','t1',1000,'JPY',999);`);
  await o.exec(sqlFile('supabase_v2.sql')); await o.exec(sqlFile('supabase_v2.sql'));
  await o.exec(`update trips set rate=0.5; update expenses set name='改名'`);
  assert.deepEqual((await o.query(`select id, amount_twd::float v from expenses order by id`)).rows, [{ id: 'e1', v: 312 }, { id: 'e2', v: 300 }, { id: 'e3', v: 999 }]);
});
test('移除成員後，那個帳號看不到旅程；操作的人自己不會被鎖在外面', async () => {
  await q(db, owner, `delete from members where id in ('m1','m2')`);
  assert.equal((await q(db, mate, `select * from trips where id='t1'`)).rows.length, 0);
  assert.equal((await q(db, owner, `select * from trips where id='t1'`)).rows.length, 1);
});
test('免註冊的人仍不能改旅程設定、移除成員、建立旅程', async () => {
  assert.equal((await q(db, guest, `update trips set name='x' where id='t1' returning 1`)).rows.length, 0);
  assert.equal((await q(db, guest, `delete from members where trip_id='t1' returning 1`)).rows.length, 0);
  await assert.rejects(q(db, guest, `insert into trips(id) values ('tg')`), /row-level security/);
});
test('刪除旅程時，行程資料一起清掉', async () => {
  await db.exec(`delete from trips where id='t1'`);
  assert.equal((await db.query(`select count(*)::int n from trip_docs where trip_id='t1'`)).rows[0].n, 0);
});
