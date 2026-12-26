// 手機通知的手機端：能不能收、開啟、關閉、把設定存到雲端。什麼時候通知誰由 supabase/functions/push 決定。
import { sb } from './api.js';
export const KINDS = [['snap', '同一刻到了', '旅程中每天一次'], ['vote', '有地方等你投票', '旅伴新增想去的地方時'], ['warn', '氣象警報', '前一晚提醒明天的，當天有新的馬上提醒（只有日本）'], ['quest', '祕密任務公布', '旅程中晚上九點'], ['end', '拆信和頒獎典禮', '旅程最後一天早上九點']];
// 封路：道路資訊網站不准轉載、也沒有給程式用的資料，所以請大家登記官方的通知信。北海道開發局的固定地址，只管北海道的國道和高速公路
export const ROADMAIL = { to: 'reg@r.hdb.hkd.mlit.go.jp', page: 'https://www.road-info-prvs.mlit.go.jp/announce/as/', covers: p => p.lat > 41.3 && p.lon > 139.3 };
const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { return null; } }, json = (k, or) => { try { return JSON.parse(ls(k)) ?? or; } catch { return or; } };
const can = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window, apple = () => /iP(hone|ad|od)/.test(navigator.userAgent) || /Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1, home = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const reg = () => navigator.serviceWorker.ready, sub = async () => can() ? (await reg()).pushManager.getSubscription() : null, off = () => json('push_off', {});
export const prefOn = k => off()[k] !== false;
// on 開著、off 還沒開、denied 被手機擋住、home 要先加入主畫面（iPhone 規定）、none 這個瀏覽器不支援
export async function state(uid) {
  if (apple() && !home()) return 'home'; if (!can()) return 'none'; if (Notification.permission === 'denied') return 'denied'; return Notification.permission === 'granted' && ls('push_uid') === uid && await sub() ? 'on' : 'off';
}
async function ask(body) {   // 雲端還沒設定好時回 404，跟暫時連不上分開說
  const { data, error } = await sb.functions.invoke('push', { body }); if (error) throw new Error(error.context?.status === 404 ? '通知功能還沒設定好，請旅程管理者先完成後台設定' : navigator.onLine ? '現在連不上通知服務，等一下再試' : '沒有網路，連上後再試'); return data;
}
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), same = (a, b) => !!a && a.byteLength === b.length && new Uint8Array(a).every((x, i) => x === b[i]);
// 有變才存：手機的收件地址、時區、關掉哪幾種、哪天在哪裡。places：{ 旅程: [{ d, n, office, codes }] }
export async function save(uid, places) {
  if (await state(uid) !== 'on') return; const s = (await sub()).toJSON(); if (places) ls('push_places', JSON.stringify({ ...json('push_places', {}), ...places }));
  const today = new Date(Date.now() - 864e5).toISOString().slice(0, 10), p = Object.entries(json('push_places', {})).flatMap(([trip, l]) => l.filter(x => x.d >= today).map(x => ({ trip, ...x }))), row = { p_endpoint: s.endpoint, p_p256dh: s.keys.p256dh, p_auth: s.keys.auth, p_tz: Intl.DateTimeFormat().resolvedOptions().timeZone, p_prefs: off(), p_places: p }, now = JSON.stringify([uid, row]);
  if (ls('push_sent') === now) return; const { error } = await sb.rpc('save_push', row); if (error) throw new Error(/schema cache|does not exist/.test(error.message) ? '通知功能還沒設定好，請旅程管理者先完成後台設定' : '沒有存進去，請再試一次'); ls('push_sent', now);
}
export async function turnOn(uid) {
  if (await Notification.requestPermission() !== 'granted') throw new Error('手機沒有允許通知'); const key = bytes((await ask({ a: 'key' })).key), m = (await reg()).pushManager; let s = await m.getSubscription();
  if (s && !same(s.options?.applicationServerKey, key)) { await s.unsubscribe(); s = null; } if (!s) await m.subscribe({ userVisibleOnly: true, applicationServerKey: key }).catch(() => { throw new Error('手機沒有成功登記，請確認網路後再試一次'); });
  ls('push_uid', uid); ls('push_sent', null); try { await save(uid); } catch (e) { ls('push_uid', null); throw e; }
}
export async function turnOff() { if (!ls('push_uid')) return; const s = await sub(); ls('push_uid', null); ls('push_sent', null); if (s) { try { await sb.rpc('drop_push', { p_endpoint: s.endpoint }); } finally { await s.unsubscribe(); } } }   // 雲端刪不掉也沒關係，手機不收了，下次送的時候雲端會自己清掉
export async function toggle(uid, k) { const o = off(); if (o[k] === false) delete o[k]; else o[k] = false; ls('push_off', JSON.stringify(o)); await save(uid); }
export async function test() { const { result } = await ask({ a: 'test', endpoint: (await sub())?.endpoint }); if (result !== 'ok') throw new Error(result === 'later' ? '通知服務正在忙，等一下再試' : '沒有送出去，請關閉通知再重新開啟'); }
