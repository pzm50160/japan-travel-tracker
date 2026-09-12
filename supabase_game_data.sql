-- ============================================================
--  牌局計分：讓免註冊（匿名登入）的成員也能儲存
--
--  起因：牌局資料放在 trips.game_data，但 supabase_guest.sql 為了不讓免註冊者
--  改旅程設定，把 trips 的 UPDATE 整個鎖起來，牌局被連坐。被 RLS 擋掉的 update
--  回的是「成功、0 列」不是錯誤，所以登記的人自己看不出來，別人就是看不到。
--
--  解法：跟邀請碼一樣開一個 SECURITY DEFINER 函式，只允許改 game_data 這一欄，
--  條件仍然是「必須是該旅程成員」。旅程設定照舊鎖著。
--
--  可重複執行。
-- ============================================================

create or replace function public.save_game_data(p_trip_id text, p_data jsonb)
returns void language plpgsql security definer set search_path = public as
$fn$
begin
  if auth.uid() is null then
    raise exception '請先登入';
  end if;
  if not public.is_trip_member(p_trip_id) then
    raise exception '你不是這個旅程的成員';
  end if;
  update public.trips set game_data = p_data where id = p_trip_id;
end;
$fn$;

-- 確認用：看到一列 save_game_data 就是成功
select proname as 函式, prosecdef as security_definer
from pg_proc where proname = 'save_game_data';
