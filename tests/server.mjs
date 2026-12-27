// 測試用的假 Supabase：網址格式跟真的一樣，背後是 db.mjs 的本機資料庫，權限規則是真的在跑。
// 直接執行（node server.mjs）可以在瀏覽器試用；帳號 a@test.test、b@test.test，密碼 test1234
import http from 'http'; import fs from 'fs'; import path from 'path'; import crypto from 'crypto'; import { fileURLToPath } from 'url';
import { openDb, as } from './db.mjs'; import { handle } from '../supabase/functions/push/index.ts';
const V2 = fileURLToPath(new URL('../v2/', import.meta.url)), MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', svg: 'image/svg+xml', webmanifest: 'application/manifest+json' };
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const id = s => { if (!/^[a-z_][a-z_0-9]*$/i.test(s)) throw new Error('欄位名稱不合法 ' + s); return `"${s}"`; };
export async function start(port, opt) {
  const db = await openDb(opt), users = new Map(), files = new Map(), st = { db, users, files, down: false, log: [], receipt: null, failNext: null, override: {}, ext: {}, push: true, net: null };
  const mk = (email, pw, anon) => { const u = { id: crypto.randomUUID(), email: email || '', aud: 'authenticated', role: 'authenticated', is_anonymous: !!anon, pw, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() }; users.set(u.id, u); return u; };
  st.a = mk('a@test.test', 'test1234'); st.b = mk('b@test.test', 'test1234');
  const pub = ({ pw, ...u }) => u;
  const sess = u => { const exp = Math.floor(Date.now() / 1000) + 3600; return { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: u.id, exp, role: 'authenticated', is_anonymous: u.is_anonymous })}.x`, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: u.id, user: pub(u) }; };
  const who = req => { try { const c = JSON.parse(Buffer.from((req.headers.authorization || '').split('.')[1], 'base64url')); const u = users.get(c.sub); return u ? { id: u.id, anon: u.is_anonymous } : null; } catch { return null; } };

  async function query(tx, req, url, body) {
    const t = url.pathname.split('/rest/v1/')[1], q = url.searchParams, pref = req.headers.prefer || '';
    if (t.startsWith('rpc/')) { const k = Object.keys(body || {}); const r = await tx.query(`select ${id(t.slice(4))}(${k.map((x, i) => `${id(x)} => $${i + 1}`).join(',')}) as v`, k.map(x => body[x])); return [200, r.rows[0].v]; }
    const T = id(t), args = [], w = []; let ord = '', lim = '';
    for (const [k, v] of q) {
      if (['select', 'columns', 'on_conflict'].includes(k)) continue; if (v === 'is.null') { w.push(`${T}.${id(k)} is null`); continue; }
      if (k === 'order') { ord = ' order by ' + v.split(',').map(x => { const [c, d] = x.split('.'); return id(c) + (d === 'desc' ? ' desc' : ''); }).join(','); continue; }
      if (k === 'limit' || k === 'offset') { lim += ` ${k} ${+v}`; continue; }
      const i = v.indexOf('.'), o = v.slice(0, i), x = v.slice(i + 1);
      if (o === 'in') { args.push(x.slice(1, -1).split(',').map(y => y.replace(/^"|"$/g, ''))); w.push(`${T}.${id(k)}::text = any($${args.length})`); }
      else { args.push(x); w.push(`${T}.${id(k)} ${{ eq: '=', gte: '>=' }[o]} $${args.length}`); }
    }
    const where = w.length ? ' where ' + w.join(' and ') : '', cols = (q.get('select') || '*').split(',').map(c => { const j = /^(\w+):(\w+)->>(\w+)$/.exec(c); return c === '*' ? `${T}.*` : j ? `${T}.${id(j[2])}->>'${j[3]}' as ${id(j[1])}` : `${T}.${id(c)}`; }).join(',');
    const ret = pref.includes('return=representation') ? ' returning ' + cols : '', ok = ret ? 200 : 204;
    if (req.method === 'GET') return [200, (await tx.query(`select ${cols} from ${T}${where}${ord}${lim}`, args)).rows];
    if (req.method === 'DELETE') return [ok, (await tx.query(`delete from ${T}${where}${ret}`, args)).rows];
    const c = Object.keys([body].flat()[0]).map(id);
    if (req.method === 'PATCH') {
      args.push(JSON.stringify(body)); const src = `(select ${c.join(',')} from json_populate_record(null::${T}, $${args.length}::json)) _n`;
      return [ok, (await tx.query(`update ${T} set ${c.map(x => `${x} = _n.${x}`).join(',')} from ${src}${where}${ret}`, args)).rows];
    }
    let conf = '';
    if (pref.includes('merge-duplicates')) {
      const pk = (await tx.query(`select a.attname from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any(i.indkey) where i.indrelid = '${t}'::regclass and i.indisprimary`)).rows.map(r => id(r.attname));
      conf = ` on conflict (${pk}) do update set ${c.map(x => `${x} = excluded.${x}`).join(',')}`;
    }
    if (pref.includes('ignore-duplicates')) conf = ' on conflict do nothing';
    return [201, (await tx.query(`insert into ${T} (${c}) select ${c} from json_populate_recordset(null::${T}, $1::json)${conf}${ret}`, [JSON.stringify([body].flat())])).rows];
  }
  const rest = (req, url, body) => as(db, req.headers.apikey === 'service' ? { service: true } : who(req), tx => query(tx, req, url, body)).catch(e => [e.code === '42501' ? 403 : e.code === '42P01' ? 404 : 400, { code: e.code === '42P01' ? 'PGRST205' : e.code, message: e.message }]);

  const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };
  st.fn = (r, at) => handle(r, k => ({ SUPABASE_URL: `http://localhost:${port}`, SUPABASE_SERVICE_ROLE_KEY: 'service' })[k], (u, o) => String(u).startsWith('http://localhost') ? fetch(u, o) : st.net(String(u), o), at);   // 真正的發送程式；外面的通知服務由測試自己假裝
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x'), p = url.pathname;
    const send = (s, b, h) => { const raw = Buffer.isBuffer(b) || typeof b === 'string'; res.writeHead(s, { ...H, 'content-type': 'application/json', ...h }); res.end(b === undefined || s === 204 ? undefined : raw ? b : JSON.stringify(b)); };
    if (st.down) return req.socket.destroy();
    if (req.method === 'OPTIONS') return send(200, '');
    const chunks = []; for await (const c of req) chunks.push(c);
    const buf = Buffer.concat(chunks); let body; try { body = JSON.parse(buf); } catch { /* 不是 JSON */ }
    try {
      if (/^\/(rest|storage|functions)\//.test(p)) { st.log.push(req.method + ' ' + p + url.search); if (st.failNext && p.includes(st.failNext)) { st.failNext = null; return send(500, { message: 'server error' }); } }
      if (p.startsWith('/rest/')) { await st.hook?.(req.method, p); const [s, b] = await rest(req, url, body); return send(s, JSON.stringify(b ?? null)); }
      if (p.startsWith('/auth/v1/')) {
        const k = p.slice(9), me = users.get(who(req)?.id);
        if (k === 'token') { const u = url.searchParams.get('grant_type') === 'password' ? [...users.values()].find(x => x.email && x.email === body.email && x.pw === body.password) : users.get(body.refresh_token); return u ? send(200, sess(u)) : send(400, { code: 'invalid_credentials', msg: 'Invalid login credentials' }); }
        if (k === 'signup') { if (!body.email) return send(200, sess(mk('', '', true))); if ([...users.values()].some(x => x.email === body.email)) return send(422, { msg: 'User already registered' }); return send(200, sess(mk(body.email, body.password))); }
        if (k === 'user') { if (!me) return send(401, { msg: 'no' }); if (req.method === 'PUT') { if (body.email && st.mail) return send(200, { ...pub(me), new_email: body.email }); if (body.password && body.password === me.pw) return send(422, { code: 'same_password', msg: 'New password should be different from the old password.' }); if (body.password) me.pw = body.password; if (body.email) Object.assign(me, { email: body.email, is_anonymous: false }); } return send(200, pub(me)); }
        return send(k === 'recover' ? 200 : 204, {});
      }
      const pre = '/storage/v1/object/';
      if (p.startsWith(pre)) {
        const f = p.slice(pre.length).replace(/^public\//, '');
        if (['GET', 'HEAD'].includes(req.method)) await st.pic?.(f);
        if (['GET', 'HEAD'].includes(req.method)) return files.has(f) ? send(200, files.get(f), { 'content-type': 'image/jpeg' }) : send(404, { message: 'not found' });
        const i = buf.indexOf(Buffer.from([0xff, 0xd8])); files.set(f, i > 0 ? buf.subarray(i, buf.lastIndexOf('\r\n--')) : buf); return send(200, { Key: f, Id: '1' });
      }
      if (p === '/functions/v1/push') { if (!st.push) return send(404, { message: 'not found' }); const r = await st.fn(new Request('http://x', { method: 'POST', headers: req.headers.authorization ? { authorization: req.headers.authorization } : {}, body: buf })); return send(r.status, await r.text()); }
      if (p === '/functions/v1/scan-receipt') return st.receipt ? send(200, { receipt: structuredClone(st.receipt) }) : send(500, { error: st.scanErr || '辨識失敗' });
      if (/^\/ext\/(tile|cam)\//.test(p)) return send(200, fs.readFileSync(path.join(V2, 'icon-192.png')), { 'content-type': 'image/png' });   // 假的地圖圖磚和直播縮圖
      if (p.startsWith('/ext/')) { const k = p.split('/')[2], v = st.ext[k]; st.log.push('EXT ' + k + url.search); return v ? send(200, typeof v === 'function' ? await v(url.searchParams, p) : v) : send(500, {}); }   // 匯率、天氣、地點這些外部服務也用假的
      if (p.startsWith('/fries-poker/')) return st.game ? send(...await st.game(p.slice(13))) : send(404, 'not found');   // 牌桌遊戲：由測試自己給
      const f = p === '/' || p === '/v2/' ? 'index.html' : p.replace(/^\/v2\//, ''), full = path.join(V2, f);
      if (!full.startsWith(V2) || !fs.existsSync(full)) return send(404, 'not found');
      const txt = st.override[f] ?? (f === 'config.js' ? `export const URL_ = location.origin; export const KEY = 'test'; const X = location.origin + '/ext/'; export const EXT = { fx: X + 'fx/', geo: X + 'geo', wx: X + 'wx', past: X + 'past', jma: X + 'jma/', jmaw: X + 'jmaw/', muni: X + 'muni', tile: X + 'tile/{z}/{x}/{y}.png', yt: X + 'yt/', cam: X + 'cam/', yta: X + 'yta/', ytk: '${st.ytk || ''}', gap: 5 }; export const GAME = '/fries-poker/';` : fs.readFileSync(full));
      return send(200, txt, { 'content-type': MIME[f.split('.').pop()] + ';charset=utf-8', 'cache-control': 'no-cache', ...(st.at && { 'last-modified': new Date(st.at).toUTCString() }) });
    } catch (e) { console.error(p, e); send(500, { message: e.message }); }
  });
  await new Promise(r => server.listen(port, r)); st.close = () => { server.closeAllConnections(); server.close(); }; return st;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { await start(5199); console.log('http://localhost:5199/v2/'); }
