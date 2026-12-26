-- ============================================================
--  手機通知需要的資料庫更新
--
--  執行位置：Supabase 後台 → SQL Editor → 整份貼上 → Run
--  可重複執行。只新增東西，不改現有的旅程、帳目和權限。
--
--  內容：
--    1. 三張新資料表：哪些手機要收通知、已經通知過什麼、通知用的金鑰
--    2. 手機開啟／關閉通知用的兩個函式
--    3. 每分鐘叫一次發送程式（supabase/functions/push）
-- ============================================================

-- ── 1. 資料表 ───────────────────────────────────────────
-- 三張表 App 都不能直接讀寫：手機只能透過下面的函式存自己的，金鑰只有發送程式讀得到
create table if not exists public.push_subs (
  endpoint   text primary key,                      -- 這支手機的收件地址
  user_id    uuid not null,
  p256dh     text not null,                         -- 加密用，只有那支手機解得開
  auth       text not null,
  tz         text not null,                         -- 手機的時區，用來算當地幾點
  prefs      jsonb not null default '{}'::jsonb,    -- 關掉的種類，例如 {"vote": false}
  places     jsonb not null default '[]'::jsonb,    -- 哪一天在哪個市町村，查警報用
  created_at timestamptz not null default now()
);
create table if not exists public.push_log (         -- 通知過的不再通知
  endpoint text not null references public.push_subs on delete cascade,
  key      text not null,
  at       timestamptz not null default now(),
  primary key (endpoint, key)
);
create table if not exists public.push_secret (
  id    int primary key default 1 check (id = 1),
  cron  text not null default gen_random_uuid()::text || gen_random_uuid()::text,   -- 排程的通關碼
  vapid jsonb                                                                        -- 發送程式第一次使用時自己產生
);
insert into public.push_secret (id) values (1) on conflict do nothing;

alter table public.push_subs   enable row level security;
alter table public.push_log    enable row level security;
alter table public.push_secret enable row level security;
revoke all on public.push_subs, public.push_log, public.push_secret from public, anon, authenticated;
grant all on public.push_subs, public.push_log, public.push_secret to service_role;

-- ── 2. 手機用的函式 ─────────────────────────────────────
-- 同一支手機換人登入，通知就改送給新登入的人。每人最多十支，超過就拿掉最舊的
create or replace function public.save_push(p_endpoint text, p_p256dh text, p_auth text, p_tz text, p_prefs jsonb, p_places jsonb)
returns void language plpgsql security definer set search_path = public as
$fn$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if length(p_endpoint) > 2000 or length(p_p256dh) > 200 or length(p_auth) > 100 or length(p_tz) > 60
     or length(p_prefs::text) > 1000 or length(p_places::text) > 20000 then raise exception 'too long'; end if;
  delete from push_subs where endpoint = p_endpoint and user_id <> auth.uid();
  insert into push_subs (endpoint, user_id, p256dh, auth, tz, prefs, places)
    values (p_endpoint, auth.uid(), p_p256dh, p_auth, p_tz, p_prefs, p_places)
    on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, tz = excluded.tz, prefs = excluded.prefs, places = excluded.places;
  delete from push_subs where user_id = auth.uid() and endpoint <> p_endpoint and endpoint not in
    (select endpoint from push_subs where user_id = auth.uid() and endpoint <> p_endpoint order by created_at desc, endpoint limit 9);
end;
$fn$;
create or replace function public.drop_push(p_endpoint text)
returns void language sql security definer set search_path = public as
$fn$ delete from push_subs where endpoint = p_endpoint and user_id = auth.uid(); $fn$;
revoke all on function public.save_push(text, text, text, text, jsonb, jsonb) from public, anon;
revoke all on function public.drop_push(text) from public, anon;
grant execute on function public.save_push(text, text, text, text, jsonb, jsonb) to authenticated;
grant execute on function public.drop_push(text) to authenticated;

-- ── 3. 排程 ─────────────────────────────────────────────
-- 每分鐘叫一次發送程式；沒有人開通知時不會叫，不浪費額度
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('trip-push', '* * * * *', $job$
  select net.http_post(
    url     := 'https://lkojnzprqqdmqhzzlqtb.supabase.co/functions/v1/push',
    headers := jsonb_build_object('content-type', 'application/json', 'x-cron', (select cron from public.push_secret)),
    body    := '{"a":"tick"}'::jsonb,
    timeout_milliseconds := 20000)
  where exists (select 1 from public.push_subs);
$job$);
-- 每天清掉通知自己的舊紀錄，資料庫才不會越長越大；別的排程的紀錄不動
select cron.schedule('trip-push-clean', '17 19 * * *', $job$
  delete from cron.job_run_details where end_time < now() - interval '3 days' and jobid in (select jobid from cron.job where jobname like 'trip-push%');
  delete from public.push_log where at < now() - interval '180 days';
$job$);

-- 看到兩列（trip-push、trip-push-clean）就是成功了
select jobname as 排程, schedule as 時間, active as 啟用 from cron.job where jobname like 'trip-push%';

-- 想停用通知時，執行下面這行就會停止發送（把前面的 -- 拿掉）：
-- select cron.unschedule('trip-push');
