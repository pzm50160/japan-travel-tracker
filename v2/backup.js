// 整趟旅程的備份檔：組成、檢查、還原。不碰畫面與網路，tests/backup.test.mjs 直接測這支。
// 版本 1 是行程檔（只有行程），版本 2 是整趟備份；兩種共用 name、start、end、currency、rate、budget、docs，所以備份檔也能當行程檔用
import { flat, tripPhotos } from './core.js';
const VER = 2, less = (T, skip) => ({ ...T, exps: T.exps.filter(e => !skip.includes(e.id)) });
export const photosOf = (T, skip = []) => tripPhotos(less(T, skip));
// skip＝不要備份的帳目編號；photos＝{ 網址: data 網址 }。不放邀請碼和帳號編號，檔案傳給別人也不會被拿去加入旅程
export function make(T, { skip = [], photos = {}, at = '' } = {}) {
  const t = less(T, skip), out = { v: VER, at, name: t.name, start: t.start, end: t.end, currency: t.cur, rate: t.rate, budget: t.budget, covers: t.covers, memoir: t.memoir, me: t.me, mem: [], exp: [], docs: [], photos }, made = Object.fromEntries(t.exps.map(e => [e.id, e.at]));
  for (const [k, r] of flat(structuredClone(t))) {
    const i = k.indexOf('|'), id = k.slice(i + 1); if (k.startsWith('mem|')) out.mem.push({ id, ...r }); else if (k.startsWith('exp|')) out.exp.push({ id, ...r, ...(made[id] ? { created_at: made[id] } : {}) });
    else if (k.startsWith('doc|')) out.docs.push({ id: r.kind === 'pack' ? 'pack' : id, kind: r.kind, data: r.data });
  }
  return out;
}
// null＝不是備份檔（可能是行程檔）；空字串＝可以還原；其他＝要告訴使用者的問題
export function check(f) {
  if (!(f?.v >= 2)) return null; if (f.v > VER) return '這個備份檔是比較新的版本做的，請先更新 App'; const ok = (a, g) => Array.isArray(a) && a.every(x => x && typeof x.id === 'string' && g(x));
  return ok(f.mem, () => 1) && f.mem.length && ok(f.exp, x => x.payer_id) && ok(f.docs, x => typeof x.kind === 'string' && x.data && typeof x.data === 'object') && f.start && f.end ? '' : '這個備份檔壞掉了，沒辦法還原';
}
// 旅伴和帳目的編號全部換新，才不會和原本那趟撞在一起；退稅收據連到哪幾筆花費也跟著換。me＝還原的人是哪一位；urls＝重新上傳過的照片 { 舊網址: 新網址 }
export function open(f, { me, user, uid, urls = {} }) {
  const to = new Map([...f.mem.map(m => [m.id, uid('mb')]), ...Object.entries(urls)]), sw = s => to.get(s) ?? s, ex = new Map(f.exp.map(e => [e.id, uid('exp')]));
  const sub = v => typeof v === 'string' ? sw(v) : Array.isArray(v) ? v.map(sub) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [sw(k), sub(x)])) : v;
  const mem = sub(f.mem), mine = sw(me);
  return { trip: { name: f.name, start_date: f.start, end_date: f.end, budget: f.budget || 0, rate: f.rate, currency: f.currency, cover_photos: sub(f.covers) || null, memoir_text: f.memoir || null }, me: mem.find(m => m.id === mine), others: mem.filter(m => m.id !== mine), exps: f.exp.map(e => ({ ...sub(e), id: ex.get(e.id) })),
    docs: f.docs.map(d => d.kind === 'pack' ? { id: 'pack:' + user, kind: 'pack', data: d.data, owner: user } : { id: d.id.split(':').map(sw).join(':'), kind: d.kind, data: d.kind === 'tax' ? { ...sub(d.data), exp: (d.data.exp || []).map(i => ex.get(i)).filter(Boolean), ...(d.data.back ? { back: ex.get(d.data.back) || '' } : {}) } : sub(d.data), owner: null }) };
}
