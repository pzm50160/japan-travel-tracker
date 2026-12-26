// 測試用的本機資料庫：依線上實際欄位型別建表，再跑專案裡真正的 SQL 檔。
import { PGlite } from '@electric-sql/pglite';
import fs from 'fs';
const root = new URL('../', import.meta.url);
export const sqlFile = f => fs.readFileSync(new URL(f, root), 'utf8');
export async function openDb({ v2 = true } = {}) {
  const db = new PGlite({ parsers: { 1184: v => v.replace(' ', 'T').replace(/([+-]\d\d)$/, '$1:00') } });   // 時間保留到微秒，跟真的 Supabase 一樣
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls; create schema auth; grant usage on schema auth, public to anon, authenticated;
    create function auth.uid() returns uuid language sql stable as $$ select (nullif(current_setting('request.jwt.claims', true), '')::json->>'sub')::uuid $$;
    create function auth.jwt() returns jsonb language sql stable as $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
    create publication supabase_realtime;
    create table trips (id text primary key, name text, start_date text, end_date text, budget numeric, rate numeric, invite_code text, archived boolean default false, cover_photos jsonb, memoir_text text, game_data jsonb);
    create table members (id text primary key, trip_id text, name text, emoji text, avatar_url text, device_id text);
    create table expenses (id text primary key, trip_id text, name text, amount numeric, amount_twd numeric, amount_original numeric, currency text, date text, cat text, pay text, store text, notes text, payer_id text, split_mode text, participants jsonb, photo_url text, created_by text, created_at timestamptz default now());
    create table user_trips (id bigint generated always as identity primary key, user_id uuid, trip_id text, member_id text, role text, created_at timestamptz default now());
    create table user_pack (user_id uuid primary key, data jsonb, updated_at timestamptz default now());
    alter table user_pack enable row level security;
    create policy own_rows on user_pack for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
    grant all on all tables in schema public to anon, authenticated; grant all on all sequences in schema public to anon, authenticated; grant usage on schema auth, public to service_role; grant all on all tables in schema public to service_role;`);
  for (const f of ['supabase_sort_order.sql', 'supabase_time_field.sql', 'supabase_rls.sql', 'supabase_functions.sql', 'supabase_guest.sql', 'supabase_guest_no_create.sql', 'supabase_game_data.sql']) await db.exec(sqlFile(f));
  if (v2) { await db.exec(sqlFile('supabase_v2.sql')); await db.exec('grant all on trip_docs to service_role'); await db.exec(sqlFile('supabase_push.sql').split('-- ── 3.')[0]); }   // 第 3 段是排程，本機沒有
  return db;
}
// 以某個使用者的身分執行（跟 Supabase 一樣：切換角色＋帶入身分資料）
export const as = (db, user, fn) => db.transaction(async tx => {
  await tx.query(`select set_config('request.jwt.claims', $1, true)`, [user ? JSON.stringify({ sub: user.id, is_anonymous: !!user.anon }) : '']);
  await tx.exec(`set local role ${user?.service ? 'service_role' : user ? 'authenticated' : 'anon'}`);
  return fn(tx);
});
