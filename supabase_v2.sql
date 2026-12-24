-- ============================================================
--  新版（/v2/）需要的資料庫更新
--
--  執行位置：Supabase 後台 → SQL Editor → 整份貼上 → Run
--  可重複執行。只新增欄位與資料表，不改既有欄位的意思，
--  舊版（首頁那個 index.html）執行後照常可用。
--
--  內容：
--    1. expenses 加 rate（這筆帳記下的匯率）、updated_at（同步用）
--    2. trips 加 currency（當地貨幣）
--    3. 新資料表 trip_docs（行程、待辦、還款、牌局…每一項各存一列）
--    4. 補 user_trips 的兩個權限漏洞
-- ============================================================

-- ── 1. 帳目 ─────────────────────────────────────────────
alter table public.expenses add column if not exists rate numeric;
alter table public.expenses add column if not exists updated_at timestamptz not null default now();
comment on column public.expenses.rate is '這筆帳當時的匯率（1 單位原幣＝多少台幣）。null＝舊版記的，看 amount_twd';

alter table public.trips add column if not exists currency text not null default 'JPY';
comment on column public.trips.currency is '當地貨幣代碼。trips.rate 是「1 單位這個貨幣＝多少台幣」，trips.budget 也是這個貨幣';

-- 舊版掃描收據時沒寫 amount_twd，所以改匯率會連舊帳一起變。
-- 這裡補上「用現在的匯率算出來的值」，跟目前畫面上看到的數字完全相同，之後就固定了。
-- 0.206 是舊版程式在旅程沒設匯率時的預設值，要一致數字才不會變。
create or replace function public.expenses_before_write()
returns trigger language plpgsql set search_path = public as
$fn$
begin
  new.updated_at := clock_timestamp();
  if new.amount_twd is null then
    if new.currency = 'TWD' then
      new.amount_twd := new.amount;
    else
      new.amount_twd := round(new.amount * coalesce(new.rate,
        (select nullif(t.rate, 0) from public.trips t where t.id = new.trip_id), 0.206));
    end if;
  end if;
  return new;
end;
$fn$;
drop trigger if exists expenses_before_write on public.expenses;
create trigger expenses_before_write before insert or update on public.expenses
  for each row execute function public.expenses_before_write();

update public.expenses set amount_twd = null where amount_twd is null;   -- 觸發上面的補值

-- ── 2. 旅程的其他資料：一項一列 ─────────────────────────
-- 一項一列是為了兩個人同時改不同東西時不會互蓋（舊版牌局整包覆寫就會）。
-- 刪除是把 deleted 設成 true，離線的手機下次連線才知道要拿掉。
create table if not exists public.trip_docs (
  trip_id    text not null,
  id         text not null,
  kind       text not null,
  data       jsonb not null default '{}'::jsonb,
  owner      uuid,                                  -- 有值＝只有本人看得到（行李勾選）
  deleted    boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (trip_id, id)
);
create index if not exists trip_docs_sync on public.trip_docs (trip_id, updated_at);

create or replace function public.trip_docs_touch()
returns trigger language plpgsql as
$fn$ begin new.updated_at := clock_timestamp(); return new; end; $fn$;
drop trigger if exists trip_docs_touch on public.trip_docs;
create trigger trip_docs_touch before insert or update on public.trip_docs
  for each row execute function public.trip_docs_touch();

alter table public.trip_docs enable row level security;
revoke all on public.trip_docs from anon;
grant select, insert, update on public.trip_docs to authenticated;
drop policy if exists docs_select on public.trip_docs;
drop policy if exists docs_insert on public.trip_docs;
drop policy if exists docs_update on public.trip_docs;
create policy docs_select on public.trip_docs for select to authenticated
  using (public.is_trip_member(trip_id) and (owner is null or owner = auth.uid()));
create policy docs_insert on public.trip_docs for insert to authenticated
  with check (public.is_trip_member(trip_id) and (owner is null or owner = auth.uid()));
create policy docs_update on public.trip_docs for update to authenticated
  using (public.is_trip_member(trip_id) and (owner is null or owner = auth.uid()))
  with check (public.is_trip_member(trip_id) and (owner is null or owner = auth.uid()));

-- 旅程被刪掉時一起清掉（管理工具會刪旅程）
create or replace function public.trips_after_delete()
returns trigger language plpgsql security definer set search_path = public as
$fn$ begin delete from public.trip_docs where trip_id = old.id; return old; end; $fn$;
drop trigger if exists trips_after_delete on public.trips;
create trigger trips_after_delete after delete on public.trips
  for each row execute function public.trips_after_delete();

-- ── 3. 權限漏洞 ─────────────────────────────────────────
-- 漏洞 A：user_trips 的新增規則想擋「已經有人的旅程」，但它查的時候只看得到自己的資料，
--         等於沒擋；知道旅程 ID 的登入者可以把自己加進去。改用看得到全部的函式判斷，
--         而且只有剛建立、還沒有成員也沒有帳目的旅程才能認領。
create or replace function public.trip_claimable(p_trip_id text)
returns boolean language sql stable security definer set search_path = public as
$fn$
  select not exists (select 1 from public.user_trips where trip_id = p_trip_id)
     and not exists (select 1 from public.members    where trip_id = p_trip_id)
     and not exists (select 1 from public.expenses   where trip_id = p_trip_id);
$fn$;
revoke all on function public.trip_claimable(text) from public, anon;
grant execute on function public.trip_claimable(text) to authenticated;

drop policy if exists ut_insert on public.user_trips;
create policy ut_insert on public.user_trips for insert to authenticated
  with check (user_id = auth.uid() and public.trip_claimable(trip_id));

-- 漏洞 B：修改規則沒檢查旅程，可以把自己那列的 trip_id 改成別人的旅程。
drop policy if exists ut_update on public.user_trips;
create policy ut_update on public.user_trips for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.is_trip_member(trip_id));

-- 漏洞 C：移除成員後，那個人的帳號仍然看得到旅程。移除時一起收回
--         （不會收回操作者自己的，避免把自己鎖在外面）。
create or replace function public.members_after_delete()
returns trigger language plpgsql security definer set search_path = public as
$fn$
begin
  delete from public.user_trips
  where trip_id = old.trip_id and member_id = old.id and user_id is distinct from auth.uid();
  return old;
end;
$fn$;
drop trigger if exists members_after_delete on public.members;
create trigger members_after_delete after delete on public.members
  for each row execute function public.members_after_delete();

-- ── 4. 即時同步 ─────────────────────────────────────────
do $$
declare t text;
begin
  foreach t in array array['trip_docs', 'expenses', 'members'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object or undefined_object then null;   -- 已經加過
    end;
  end loop;
end $$;

notify pgrst, 'reload schema';

-- 確認：看到一列、六個都是 true 就是成功
select to_regclass('public.trip_docs') is not null as 行程資料表,
  exists (select 1 from information_schema.columns where table_schema='public' and table_name='expenses' and column_name='rate') as 帳目匯率,
  exists (select 1 from information_schema.columns where table_schema='public' and table_name='trips' and column_name='currency') as 旅程貨幣,
  not exists (select 1 from public.expenses where amount_twd is null and amount is not null) as 舊帳已固定台幣,
  exists (select 1 from pg_proc where proname='trip_claimable') as 認領規則,
  exists (select 1 from pg_trigger where tgname='members_after_delete') as 移除成員收回權限;
