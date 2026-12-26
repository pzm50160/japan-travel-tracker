// ============================================================
//  push — 手機通知的發送程式
//
//  部署：Supabase 後台 → Edge Functions → Deploy a new function → Via Editor
//        名稱 push，整份貼上 → Deploy，再把「Verify JWT」關掉
//        （排程呼叫時沒有登入身分，所以由這支程式自己檢查：
//          手機來的看登入身分，排程來的看資料庫裡的通關碼）
//  資料庫：要先執行 supabase_push.sql
//  不用設定任何金鑰：第一次使用時自己產生，存在只有這支程式讀得到的表
//
//  三種呼叫：
//    { a: 'key' }              手機要開通知時，拿公開金鑰
//    { a: 'test', endpoint }   傳一則測試通知給自己的手機
//    { a: 'tick' }             排程每分鐘叫一次，算出該通知誰
// ============================================================

const SITE = 'https://pzm50160.github.io/japan-travel-tracker/v2/';   // 通知服務規定要留聯絡網址；換網址時改這裡
const JMA = 'https://www.jma.go.jp/bosai/warning/data/r8/';

/* ── 氣象警報：以下到「警報結束」跟 v2/warn.js 完全一樣（tests/push.test.mjs 會比對），改那邊要一起貼過來 ── */
const W = (() => {
// 日本氣象警報：把氣象廳的公開資料整理成看得懂的清單。代碼和等級照氣象廳警報頁自己用的對照表（2026 年 5 月改制後的新版）
const LV = { 50: ['特別警報', '特別警報'], 40: ['危險警報', '危険警報'], 30: ['警報', '警報'], 20: ['注意報', '注意報'] };
const K = {   // 種類：[中文, 日文, { 代碼: 等級 }]；強風和暴風、風雪和暴風雪在日本是同一種的不同等級，所以另外寫
  rain: ['大雨', '大雨', { 33: 50, 43: 40, '03': 30, 10: 20 }], slide: ['土石', '土砂災害', { 39: 50, 49: 40, '09': 30, 29: 20 }], tide: ['暴潮', '高潮', { 38: 50, 48: 40, '08': 30, 19: 20 }],
  wind: ['暴風', '暴風', { 35: 50, '05': 30 }], gale: ['強風', '強風', { 15: 20 }], blizzard: ['暴風雪', '暴風雪', { 32: 50, '02': 30 }], blow: ['風雪', '風雪', { 13: 20 }], snow: ['大雪', '大雪', { 36: 50, '06': 30, 12: 20 }], wave: ['大浪', '波浪', { 37: 50, '07': 30, 16: 20 }],
  thunder: ['打雷', '雷', { 14: 20 }], melt: ['融雪', '融雪', { 17: 20 }], fog: ['濃霧', '濃霧', { 20: 20 }], dry: ['乾燥', '乾燥', { 21: 20 }], avalanche: ['雪崩', 'なだれ', { 22: 20 }], cold: ['低溫', '低温', { 23: 20 }], frost: ['結霜', '霜', { 24: 20 }], ice: ['結冰', '着氷', { 25: 20 }], cling: ['電線積雪', '着雪', { 26: 20 }] };
const CODE = Object.fromEntries(Object.entries(K).flatMap(([k, [n, jp, c]]) => Object.entries(c).map(([code, lv]) => [code, { k, lv, n: n + LV[lv][0], jp: jp + LV[lv][1] }])));
// 氣象廳的地區表 → { 市町村代碼: [名稱, 負責的氣象台] }
const areas = A => Object.fromEntries(Object.entries(A.class20s).map(([c, v]) => [c, [v.name, A.class10s[A.class15s[v.parent]?.parent]?.parent]]).filter(x => x[1][1]));
// 國土地理院查到的五碼市町村代碼 → 氣象廳的代碼。大的市會分成好幾塊；政令指定都市的區（第三碼是 1）併到那個市
function codesOf(M, muni) {
  if (!muni) return []; const ks = Object.keys(M).sort(), at = m => ks.filter(k => k.slice(0, 5) === m), own = at(muni); if (own.length || muni[2] !== '1') return own;
  const city = ks.findLast(k => k.slice(0, 3) === muni.slice(0, 3) && k.slice(0, 5) < muni); return city ? at(city.slice(0, 5)) : [];
}
function nameOf(M, codes) { const [a = '', ...r] = codes.map(c => M[c][0]); let n = a.length; for (const b of r) while (!b.startsWith(a.slice(0, n))) n--; return a.slice(0, n) || a; }   // 釧路市釧路、釧路市阿寒 → 釧路市
// 現在有效的警報，嚴重的在前。回 null 代表不知道（格式不對、沒有這個市町村、整份一個月沒更新），絕對不能當成沒有警報
function alerts(list, codes, now) {
  if (!Array.isArray(list)) return null; const by = {}, at = r => Date.parse(r.reportDatetime);
  list.forEach((r, i) => { const k = r?.dataTypeCode || i; if (Array.isArray(r?.warning?.class20Items) && at(r) && !(at(by[k] || {}) >= at(r))) by[k] = r; });   // 同一種有兩份就用新的
  const rs = Object.values(by); if (!rs.some(r => now - at(r) < 31 * 864e5)) return null; const seen = new Set(), out = {};
  for (const r of rs) for (const { areaCode: c, kinds } of r.warning.class20Items) if (codes.includes(c)) { seen.add(c); for (const x of kinds || []) if (x.code && x.status !== '解除') { const a = CODE[x.code] || { k: 'other', lv: 30, n: '其他警報，請看原文', jp: '代碼 ' + x.code }, o = out[a.jp] ||= { ...a, c: [] }; if (!o.c.includes(c)) o.c.push(c); } }
  const l = Object.values(out).sort((a, b) => b.lv - a.lv); return l.length || seen.size === codes.length && seen.size ? l : null;
}
// 該怎麼做：只有警報以上才叫人別開車，注意報幾乎每天都有，說重了大家就不看了
function tips(l) {
  const has = (lv, ...k) => l.some(a => a.lv >= lv && k.includes(a.k)), out = [];
  if (l.some(a => a.lv === 50)) out.push('這是最高等級的警報，待在安全的室內，聽飯店和當地廣播的指示');
  if (has(30, 'snow', 'blizzard', 'wind')) out.push('先不要開車上路，先查道路有沒有封閉，等警報解除再走'); if (has(20, 'tide') || has(30, 'wave')) out.push('不要靠近海邊和港口，搭船前先問有沒有開');
  if (has(30, 'rain', 'slide')) out.push('離河邊和山坡遠一點'); if (has(20, 'avalanche')) out.push('不要走到陡坡下面，也不要離開清過雪的路'); return out;
}
const page = code => 'https://www.jma.go.jp/bosai/warning/#area_type=class20s&area_code=' + code;   // 氣象廳原文
const road = p => `https://www.road-info-prvs.mlit.go.jp/roadinfo/content.php?mode=sp&lang=tw&area=00&page=10&table=0&zoom=10&ido=${p.lat}&keido=${p.lon}`;   // 國土交通省的道路管制圖（繁體中文、手機版），直接對準那個地方
return { alerts };
})();
/* ── 警報結束 ── */

/* ── 什麼時候該通知誰（只有計算） ── */
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); h = Math.imul(h ^ h >>> 15, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return (h ^ h >>> 16) >>> 0; };
export const moment = (trip, d) => 600 + hash('snap' + trip + d) % 600;   // 跟 v2/play.js 的 moment 一樣，測試會比對
const SNAP = 20, DAY = 7 * 60, NIGHT = 22 * 60, REVEAL = 21 * 60, OPEN = 9 * 60, EVE = 19 * 60, REST = 2 * 60e3;   // 同一刻二十分鐘內、早上七點到晚上十點、九點公布任務、最後一天早上九點、前一晚七點看警報、新增完等兩分鐘
function local(at, tz) {   // 那支手機現在是幾月幾日、幾點幾分
  try { const [d, t] = new Intl.DateTimeFormat('sv-SE', { timeZone: tz, dateStyle: 'short', timeStyle: 'short' }).format(at).split(' '), [h, m] = t.split(':'); return { d, min: +h * 60 + +m }; } catch { return null; }
}
const addDay = (d, n) => new Date(Date.parse(d + 'T00:00Z') + n * 864e5).toISOString().slice(0, 10), on = (s, k) => s.prefs?.[k] !== false;
const tripsOf = (S, s) => S.ut.filter(u => u.user_id === s.user_id && u.member_id).map(u => [S.trips.find(t => t.id === u.trip_id), u.member_id]).filter(([t]) => t && !t.archived);
const placesOn = (S, s, d) => (s.places || []).filter(p => p.d === d && p.office && tripsOf(S, s).some(([t]) => t.id === p.trip));
// 白天每十分鐘查今天在的地方，前一天晚上七點到十點每半小時查明天要去的地方；回傳要查哪些氣象台
export function offices(S, at) {
  return [...new Set(S.subs.flatMap(s => { const n = local(at, s.tz); if (!n || !on(s, 'warn') || n.min < DAY || n.min >= NIGHT) return [];
    return [...n.min % 10 > 1 ? [] : placesOn(S, s, n.d), ...n.min < EVE || n.min % 30 > 1 ? [] : placesOn(S, s, addDay(n.d, 1)).filter(p => !S.sent.has(`${s.endpoint}|warn:${p.trip}:${p.d}`))].map(p => p.office); }))];
}
export function due(S, at) {
  const out = [];
  for (const s of S.subs) {
    const now = local(at, s.tz); if (!now) continue; const { d, min } = now, calm = min >= DAY && min < NIGHT;
    const put = (keys, ttl, n) => { if (!keys.some(k => S.sent.has(`${s.endpoint}|${k}`))) out.push({ sub: s, keys, ttl: Math.round(ttl), n }); };
    for (const [t, me] of tripsOf(S, s)) {
      const docs = k => S.docs.filter(x => x.trip_id === t.id && x.kind === k), trip = d >= t.start_date && d <= t.end_date, name = id => S.members.find(m => m.id === id)?.name || '旅伴', say = (h, title, body) => ({ title, body, hash: h, trip: t.id }), m = moment(t.id, d);
      if (on(s, 'snap') && trip && min >= m && min < m + SNAP && !docs('snap').some(x => x.d === d && x.by === me)) put([`snap:${t.id}:${d}`], (m + SNAP - min) * 60, say('snap', '就是現在！', '拍一張你正在做的事，二十分鐘內算準時'));
      if (on(s, 'vote') && calm && d <= t.end_date) {
        const l = docs('wish').filter(w => w.by !== me && Date.parse(w.updated_at) > Date.parse(s.created_at) && !docs('vote').some(v => v.w === w.id && v.by === me) && !S.sent.has(`${s.endpoint}|vote:${t.id}:${w.id}`));
        if (l.length && l.every(w => at - Date.parse(w.updated_at) >= REST)) put(l.map(w => `vote:${t.id}:${w.id}`), 12 * 3600, say('wish', l.length > 1 ? `有 ${l.length} 個地方等你投票` : `${name(l[0].by)}想去「${l[0].t}」`, l.length > 1 ? l.slice(0, 3).map(w => w.t).join('、') : '你覺得呢？點開來投票'));
      }
      if (on(s, 'quest') && trip && min >= REVEAL && min < NIGHT && docs('quest').some(q => q.d === d && q.by !== me)) put([`quest:${t.id}:${d}`], 3 * 3600, say('quest', '祕密任務公布了', '看看大家今天偷偷做了什麼'));
      if (on(s, 'end') && d === t.end_date && min >= OPEN && min < NIGHT) { const n = docs('cap').filter(c => !c.to || c.to === me).length; put([`end:${t.id}`], 12 * 3600, say(n ? 'cap' : 'award', '旅程最後一天', [n && `有 ${n} 封信可以拆了`, '頒獎典禮可以開始了'].filter(Boolean).join('，'))); }
    }
    if (on(s, 'warn') && calm) {
      const find = p => (S.warn[p.office] && W.alerts(S.warn[p.office], p.codes || [], at) || []).filter(a => a.lv >= 30), warn = (keys, ttl, title, p, l) => put(keys, ttl, { title, body: l.map(a => a.n).join('、') + (l.some(a => ['snow', 'blizzard', 'wind'].includes(a.k)) ? '。開車前先查有沒有封路' : '。點開看該怎麼做'), hash: 'now', trip: p.trip, area: p.n, tag: keys[0] });
      // 當天：同一種只講一次，變得更嚴重才再講
      for (const p of placesOn(S, s, d)) { const key = (a, lv = a.lv) => `now:${p.trip}:${d}:${a.k}${lv}`, l = find(p).filter(a => ![30, 40, 50].some(lv => lv >= a.lv && S.sent.has(`${s.endpoint}|${key(a, lv)}`))); if (l.length) warn(l.map(a => key(a)), 3 * 3600, `今天所在的${p.n}有警報`, p, l); }
      if (min >= EVE) for (const p of placesOn(S, s, addDay(d, 1))) { const l = find(p); if (l.length) warn([`warn:${p.trip}:${p.d}`], 6 * 3600, `明天要去的${p.n}有警報`, p, l); }
    }
  }
  return out;
}

/* ── 加密與簽章：照 RFC 8291、8188、8292，只用內建的 Web Crypto ── */
const enc = new TextEncoder(), un = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), join = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const EC = { name: 'ECDH', namedCurve: 'P-256' }, DSA = { name: 'ECDSA', namedCurve: 'P-256' };
const jwkOf = (pub, d) => { const p = un(pub); return { kty: 'EC', crv: 'P-256', x: b64(p.slice(1, 33)), y: b64(p.slice(33, 65)), d, ext: true }; }, rawOf = k => b64(join(Uint8Array.of(4), un(k.x), un(k.y)));
const hkdf = async (salt, ikm, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8));
export async function seal(text, p256dh, auth, fix) {   // fix：只有測試用，換成標準文件的固定值
  const ua = un(p256dh), salt = fix ? un(fix.salt) : crypto.getRandomValues(new Uint8Array(16)); let priv, pub;
  if (fix) { pub = un(fix.pub); priv = await crypto.subtle.importKey('jwk', jwkOf(fix.pub, fix.d), EC, false, ['deriveBits']); } else { const k = await crypto.subtle.generateKey(EC, true, ['deriveBits']); priv = k.privateKey; pub = new Uint8Array(await crypto.subtle.exportKey('raw', k.publicKey)); }
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', ua, EC, false, []) }, priv, 256)), ikm = await hkdf(un(auth), secret, join(enc.encode('WebPush: info\0'), ua, pub), 32);
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16), iv = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12), key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  return join(salt, Uint8Array.of(0, 0, 16, 0, 65), pub, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, join(text, Uint8Array.of(2)))));
}
export async function newKey() { const { x, y, d } = await crypto.subtle.exportKey('jwk', (await crypto.subtle.generateKey(DSA, true, ['sign', 'verify'])).privateKey); return { x, y, d }; }
export async function vapid(endpoint, k, at) {
  const part = o => b64(enc.encode(JSON.stringify(o))), body = part({ typ: 'JWT', alg: 'ES256' }) + '.' + part({ aud: new URL(endpoint).origin, exp: Math.floor(at / 1000) + 12 * 3600, sub: SITE });
  const sign = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', ...k, ext: true }, DSA, false, ['sign']), enc.encode(body)); return `vapid t=${body}.${b64(sign)}, k=${rawOf(k)}`;
}
// 只准送到各家瀏覽器的通知服務，不然有心人可以叫這支程式去連別的網址
export const okHost = u => { try { const { protocol, hostname: h } = new URL(u); return protocol === 'https:' && (h === 'fcm.googleapis.com' || /\.(push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/.test(h)); } catch { return false; } };

/* ── 網路與資料庫 ── */
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }, reply = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'content-type': 'application/json' } });
const keyOf = env => env('SUPABASE_SERVICE_ROLE_KEY') || Object.values(JSON.parse(env('SUPABASE_SECRET_KEYS') || '{}'))[0];
function makeDb(env, net) {
  const base = env('SUPABASE_URL'), key = keyOf(env), H = { apikey: key, ...(key.startsWith('eyJ') && { Authorization: 'Bearer ' + key }), 'content-type': 'application/json' };
  const call = async (path, o = {}) => { const r = await net(base + path, { ...o, headers: { ...H, ...o.headers } }); if (!r.ok) throw new Error(`${o.method || 'GET'} ${path.split('?')[0]} ${r.status} ${(await r.text()).slice(0, 200)}`); return r.status === 204 ? null : r.json().catch(() => null); };
  return { call, async all(t, q) { const out = []; for (let i = 0; ; i += 1000) { const r = await call(`/rest/v1/${t}?${new URLSearchParams({ ...q, limit: '1000', offset: String(i) })}`); out.push(...r); if (r.length < 1000) return out; } }, async user(auth) { const r = await net(base + '/auth/v1/user', { headers: { apikey: key, Authorization: auth } }); return r.ok ? (await r.json()).id : null; } };
}
const within = a => `in.(${a.map(x => `"${x}"`).join(',')})`;
async function secret(db) {   // 金鑰第一次用到才產生；兩個人同時按也只會留下一組
  const get = async () => (await db.all('push_secret', { select: 'cron,vapid', order: 'id' }))[0]; let s = await get(); if (!s.vapid) { await db.call('/rest/v1/push_secret?id=eq.1&vapid=is.null', { method: 'PATCH', body: JSON.stringify({ vapid: await newKey() }) }); s = await get(); } return s;
}
async function send(db, net, k, sub, n, ttl, at) {   // 回 ok、gone（那支手機已經不收了）、later（通知服務暫時有狀況）、bad
  if (!okHost(sub.endpoint)) return 'bad';
  const r = await net(sub.endpoint, { method: 'POST', headers: { Authorization: await vapid(sub.endpoint, k, at), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(ttl), Urgency: 'high' }, body: await seal(enc.encode(JSON.stringify(n)), sub.p256dh, sub.auth) }).catch(() => null);
  if (!r) return 'later'; if (r.ok) return 'ok'; if (r.status === 404 || r.status === 410) { await db.call('/rest/v1/push_subs?endpoint=eq.' + encodeURIComponent(sub.endpoint), { method: 'DELETE' }); return 'gone'; } console.error('通知沒送出', r.status, (await r.text()).slice(0, 200)); return r.status >= 500 || r.status === 429 ? 'later' : 'bad';
}
async function tick(db, net, at) {
  const subs = await db.all('push_subs', { select: '*', order: 'endpoint' }); if (!subs.length) return { sent: 0 };
  const ut = await db.all('user_trips', { select: 'user_id,trip_id,member_id', user_id: within([...new Set(subs.map(s => s.user_id))]), order: 'id' }); if (!ut.length) return { sent: 0 };
  const trips = await db.all('trips', { select: 'id,name,start_date,end_date,archived', id: within([...new Set(ut.map(u => u.trip_id))]), end_date: 'gte.' + new Date(at - 864e5).toISOString().slice(0, 10), order: 'id' }); if (!trips.length) return { sent: 0 }; const ids = within(trips.map(t => t.id));
  // 只拿判斷需要的欄位，信的內容和任務題目都不讀
  const cols = 'trip_id,id,kind,updated_at,by:data->>by,d:data->>d', docsOf = (kinds, more = '') => db.all('trip_docs', { select: cols + more, trip_id: ids, kind: within(kinds), deleted: 'eq.false', order: 'trip_id,id' });
  const [members, wish, vote, cap, rest, log] = await Promise.all([db.all('members', { select: 'id,trip_id,name', trip_id: ids, order: 'id' }), docsOf(['wish'], ',t:data->>t'), docsOf(['vote'], ',w:data->>w'), docsOf(['cap'], ',to:data->>to'), docsOf(['snap', 'quest']), db.all('push_log', { select: 'endpoint,key', order: 'endpoint,key' })]);
  const S = { subs, ut, trips, members, docs: [...wish, ...vote, ...cap, ...rest], sent: new Set(log.map(l => l.endpoint + '|' + l.key)), warn: {} };
  await Promise.all(offices(S, at).map(async o => { if (/^\d{6}$/.test(o)) S.warn[o] = await net(JMA + o + '.json').then(r => r.ok ? r.json() : null).catch(() => null); }));
  const l = due(S, at); if (!l.length) return { sent: 0 }; const { vapid: k } = await secret(db); let sent = 0;
  await Promise.all(l.map(async x => {   // 先登記再送：兩次排程撞在一起時，只有登記成功的那一次會送
    const got = await db.call('/rest/v1/push_log', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=representation' }, body: JSON.stringify(x.keys.map(key => ({ endpoint: x.sub.endpoint, key }))) }); if (got.length !== x.keys.length) return;
    const r = await send(db, net, k, x.sub, x.n, x.ttl, at); if (r === 'ok') sent++; if (r === 'later') await db.call(`/rest/v1/push_log?${new URLSearchParams({ endpoint: 'eq.' + x.sub.endpoint, key: within(x.keys) })}`, { method: 'DELETE' });
  })); return { sent };
}
export async function handle(req, env, net = fetch, at = Date.now()) {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS }); const b = await req.json().catch(() => ({})), db = makeDb(env, net);
  try {
    if (b.a === 'tick') { const pass = req.headers.get('x-cron'), s = pass && (await db.all('push_secret', { select: 'cron', order: 'id' }))[0]; return s && s.cron === pass ? reply(await tick(db, net, at)) : reply({ error: '通關碼不對' }, 401); }
    const uid = await db.user(req.headers.get('authorization') || ''); if (!uid) return reply({ error: '請先登入' }, 401); const s = await secret(db);
    if (b.a === 'key') return reply({ key: rawOf(s.vapid) });
    if (b.a === 'test') { const [sub] = await db.all('push_subs', { select: '*', endpoint: 'eq.' + b.endpoint, user_id: 'eq.' + uid, order: 'endpoint' }); if (!sub) return reply({ result: 'none' }); return reply({ result: await send(db, net, s.vapid, sub, { title: '收到了！', body: '這支手機可以收到旅程通知', hash: 'push' }, 600, at) }); }
    return reply({ error: '看不懂的要求' }, 400);
  } catch (e) { console.error(e); return reply({ error: '通知功能暫時有問題' }, 500); }
}
globalThis.Deno?.serve(req => handle(req, k => Deno.env.get(k)));
