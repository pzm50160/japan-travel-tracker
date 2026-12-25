// 跟 Supabase 溝通的部分。每個函式都要回報真正的結果，不能把失敗當成功。
import { URL_, KEY } from './config.js'; import { mergeDoc } from './core.js';
export const sb = window.supabase.createClient(URL_, KEY);
// 登入資料跟舊版放在同一個位置，所以在舊版登入過就不必再登入一次
const AUTH_KEY = `sb-${new URL(URL_).hostname.split('.')[0]}-auth-token`;
export function savedUser() { try { return JSON.parse(localStorage.getItem(AUTH_KEY))?.user || null; } catch { return null; } }
const BUCKET = 'travel-images';
export const photoUrl = path => `${URL_}/storage/v1/object/public/${BUCKET}/${path}`;

/* ── 手機裡的儲存空間（IndexedDB） ── */
export function makeStore(uid) {
  const pre = uid + '/';
  const db = new Promise((ok, no) => { try { const r = indexedDB.open('trip-app', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); } catch (e) { no(e); } });
  const run = async (mode, f) => { const d = await db; return new Promise((ok, no) => { const t = d.transaction('kv', mode), r = f(t.objectStore('kv')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error || new Error('手機儲存空間寫入失敗')); }); };
  return {
    get: k => run('readonly', s => s.get(pre + k)), put: (k, v) => run('readwrite', s => s.put(v, pre + k)), del: k => run('readwrite', s => s.delete(pre + k)),
    keys: async () => (await run('readonly', s => s.getAllKeys())).filter(k => k.startsWith(pre)).map(k => k.slice(pre.length)),
    clear: () => run('readwrite', s => s.delete(IDBKeyRange.bound(pre, pre + '\uffff')))
  };
}

/* ── 錯誤分類：net＝之後會自動重試；err＝要告訴使用者 ── */
const ZH = [[/row-level security|permission denied/i, '沒有權限（可能已經不是這趟旅程的成員）'], [/duplicate key/i, '資料重複'], [/payload too large|exceeded/i, '檔案太大']];
export const zh = m => ZH.find(([r]) => r.test(m))?.[1] || m;
const setup = e => ['42703', 'PGRST205', 'PGRST204', '42P01'].includes(e.code);
function sort(error, status) {
  if (setup(error)) return { net: true, setup: true };
  if (!status || status >= 500 || status === 429 || status === 408 || status === 401 || /fetch|network|load failed|JWT/i.test(error.message || '')) return { net: true };
  return { err: zh(error.message || '未知錯誤') };
}
export const flags = { setup: false };
const TCOLS = 'id,name,start_date,end_date,budget,rate,invite_code,archived,cover_photos,currency,memoir_text';
const TB = { exp: 'expenses', mem: 'members' };
// 一次最多回 1000 列，超過要分批拿
async function all(q) { const out = []; for (let i = 0; ; i += 1000) { const r = await q().range(i, i + 999); if (r.error) throw Object.assign(new Error(r.error.message), sort(r.error, r.status)); out.push(...r.data); if (r.data.length < 1000) return out; } }
const one = r => { if (r.error) throw Object.assign(new Error(r.error.message), sort(r.error, r.status)); return r.data; };
const alive = async () => { try { return !!(await sb.auth.getSession()).data.session; } catch { return false; } };

// 存一項資料：拿最新的內容，只換掉自己改的欄位。寫入前又被別人改過（updated_at 不同）就重新拿一次再合併
async function saveDoc(op) {
  const row = () => sb.from('trip_docs').select('data,deleted,updated_at').eq('trip_id', op.trip).eq('id', op.id);
  for (let i = 0; op.was && i < 5; i++) {
    const g = await row(), cur = g.data?.[0]; if (g.error) return g; if (!cur || cur.deleted) break;
    const r = await sb.from('trip_docs').update({ data: mergeDoc(cur.data, op) }).eq('trip_id', op.trip).eq('id', op.id).eq('updated_at', cur.updated_at).select('id'); if (r.error || r.data.length) return r;
    if (i === 4) return { error: { message: '旅伴也正在改同一筆，請再試一次' }, status: 409 };
  }
  return sb.from('trip_docs').upsert({ owner: null, ...op.row, trip_id: op.trip, id: op.id, deleted: false });
}

export const makeApi = (store, user) => ({
  async run(op) {
    if (!navigator.onLine || !await alive()) return { net: true };   // 沒登入就送會被當成「沒權限」，先留著
    let r;
    try {
      if (op.t === 'photo') {
        const blob = await store.get('p:' + op.id); if (!blob) return { ok: true };
        const { error } = await sb.storage.from(BUCKET).upload(op.id, blob, { contentType: 'image/jpeg' });
        if (error && !/exist|duplicate/i.test(error.message)) return sort(error, +(error.statusCode || error.status || 0));
        try { await (await caches.open('trip-v2-photo')).put(photoUrl(op.id), new Response(blob, { headers: { 'content-type': 'image/jpeg' } })); } catch { /* 存不進快取就等下次從網路載入 */ }   // 名稱跟 sw.js 的 PHOTO 一致
        await store.del('p:' + op.id); return { ok: true };
      }
      if (op.t === 'upack') r = await sb.from('user_pack').upsert({ user_id: user.id, data: op.row, updated_at: new Date().toISOString() });
      else if (op.t === 'doc') r = op.a === 'del' ? await sb.from('trip_docs').update({ deleted: true }).eq('trip_id', op.trip).eq('id', op.id) : await saveDoc(op);
      else if (op.t === 'trip') { r = await sb.from('trips').update(op.row).eq('id', op.trip).select('id'); if (!r.error && !r.data.length) return { err: '沒有權限修改旅程設定' }; }
      else {
        const q = sb.from(TB[op.t]);
        if (op.a === 'ins') r = await q.upsert({ ...op.row, id: op.id, trip_id: op.trip });
        else if (op.a === 'del') r = await q.delete().eq('id', op.id).eq('trip_id', op.trip);
        else { r = await q.update(op.row).eq('id', op.id).eq('trip_id', op.trip).select('id'); if (!r.error && !r.data.length) return { gone: true }; }
      }
    } catch (e) { return { net: true }; }
    if (!r.error) return { ok: true };
    const s = sort(r.error, r.status); if (s.setup) flags.setup = true; return s;
  },
  // 帳目與行程只拿有變動的，省流量
  async pull(id, base) {
    if (!navigator.onLine || !await alive()) return { net: true };
    try {
      const since = base?.cursor ? new Date(Date.parse(base.cursor) - 10000).toISOString() : null;   // 往回多拿 10 秒，避免漏掉同時寫入的
      const [t, ut, mem, ex, docs] = await Promise.all([
        sb.from('trips').select(TCOLS).eq('id', id).then(one), sb.from('user_trips').select('member_id').eq('trip_id', id).eq('user_id', user.id).order('id').then(one),
        all(() => sb.from('members').select('*').eq('trip_id', id).order('id')),
        all(() => sb.from('expenses').select(base ? 'id,updated_at' : '*').eq('trip_id', id).order('id')),
        all(() => { let q = sb.from('trip_docs').select('id,kind,data,owner,deleted,updated_at').eq('trip_id', id).order('id'); return since ? q.gte('updated_at', since) : q; })]);
      flags.setup = false; if (!t.length || !ut.length) return { bundle: null };
      const by = a => Object.fromEntries(a.map(x => [x.id, x])); let exp = by(ex);
      if (base) {
        const old = base.exp, need = ex.filter(e => old[e.id]?.updated_at !== e.updated_at).map(e => e.id), got = {};
        for (let i = 0; i < need.length; i += 100) Object.assign(got, by(one(await sb.from('expenses').select('*').in('id', need.slice(i, i + 100)))));
        exp = Object.fromEntries(ex.map(e => [e.id, got[e.id] || old[e.id]]).filter(x => x[1]));
      }
      const doc = { ...(since ? base.doc : {}), ...by(docs) }, cursor = docs.reduce((a, d) => !a || Date.parse(d.updated_at) > Date.parse(a) ? d.updated_at : a, base?.cursor || null);
      return { bundle: { trip: t[0], me: ut[0].member_id, mem: by(mem), exp, doc, cursor } };
    } catch (e) { if (e.setup) flags.setup = true; else if (!e.net) console.error(e); return { net: true }; }
  },
  async list() {
    const ut = one(await sb.from('user_trips').select('trip_id,member_id').eq('user_id', user.id).order('id'));
    if (!ut.length) return [];
    const ts = one(await sb.from('trips').select(TCOLS).in('id', ut.map(u => u.trip_id)));
    return ts.map(trip => ({ trip, me: ut.find(u => u.trip_id === trip.id).member_id })).sort((a, b) => (b.trip.start_date || '').localeCompare(a.trip.start_date || ''));
  },
  async create({ trip, me, others = [], docs = [], exps = [] }) {
    one(await sb.from('trips').insert(trip));
    one(await sb.from('user_trips').insert({ user_id: user.id, trip_id: trip.id, member_id: me.id, role: 'owner' }));   // 先認領，才有權限寫成員
    one(await sb.from('members').insert([me, ...others].map(m => ({ ...m, trip_id: trip.id }))));
    for (let i = 0; i < docs.length; i += 200) one(await sb.from('trip_docs').upsert(docs.slice(i, i + 200).map(d => ({ ...d, trip_id: trip.id }))));
    for (let i = 0; i < exps.length; i += 200) one(await sb.from('expenses').insert(exps.slice(i, i + 200).map(e => ({ ...e, trip_id: trip.id }))));
  },
  preview: async code => one(await sb.rpc('preview_trip_by_code', { p_code: code })),
  join: async (code, member) => one(await sb.rpc('join_trip_by_code', { p_code: code, p_member_id: member })),
  addMember: async (trip, m) => one(await sb.from('members').insert({ ...m, trip_id: trip })),
  async setMe(trip, member) { if (!one(await sb.from('user_trips').update({ member_id: member }).eq('trip_id', trip).eq('user_id', user.id).select('id')).length) throw new Error('沒有切換成功'); },
  leave: async trip => one(await sb.from('user_trips').delete().eq('trip_id', trip).eq('user_id', user.id)),
  oldGame: async trip => one(await sb.from('trips').select('game_data').eq('id', trip))[0]?.game_data,
  userPack: async () => one(await sb.from('user_pack').select('data').eq('user_id', user.id))[0]?.data || null,
  async scan(blob) {
    const image = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = () => no(new Error('照片讀取失敗')); r.readAsDataURL(blob); });
    const { data, error } = await sb.functions.invoke('scan-receipt', { body: { image, media_type: 'image/jpeg' } });
    if (error) { let m = error.message; try { m = (await error.context.json()).error || m; } catch { /* 沒有細節就用原訊息 */ } throw new Error(/fetch|send a request/i.test(m) ? '連不上網路' : m); }
    if (data?.error) throw new Error(data.error); return data.receipt;
  },
  watch(id, cb) { const c = sb.channel('v2_' + id + '_' + Date.now()); for (const table of ['expenses', 'members', 'trip_docs']) c.on('postgres_changes', { event: '*', schema: 'public', table, filter: `trip_id=eq.${id}` }, cb); c.subscribe(); return () => sb.removeChannel(c); }
});
