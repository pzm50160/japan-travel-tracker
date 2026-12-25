// 日本氣象警報：把氣象廳的公開資料整理成看得懂的清單。代碼和等級照氣象廳警報頁自己用的對照表（2026 年 5 月改制後的新版）
const LV = { 50: ['特別警報', '特別警報'], 40: ['危險警報', '危険警報'], 30: ['警報', '警報'], 20: ['注意報', '注意報'] };
const K = {   // 種類：[中文, 日文, { 代碼: 等級 }]；強風和暴風、風雪和暴風雪在日本是同一種的不同等級，所以另外寫
  rain: ['大雨', '大雨', { 33: 50, 43: 40, '03': 30, 10: 20 }], slide: ['土石', '土砂災害', { 39: 50, 49: 40, '09': 30, 29: 20 }], tide: ['暴潮', '高潮', { 38: 50, 48: 40, '08': 30, 19: 20 }],
  wind: ['暴風', '暴風', { 35: 50, '05': 30 }], gale: ['強風', '強風', { 15: 20 }], blizzard: ['暴風雪', '暴風雪', { 32: 50, '02': 30 }], blow: ['風雪', '風雪', { 13: 20 }], snow: ['大雪', '大雪', { 36: 50, '06': 30, 12: 20 }], wave: ['大浪', '波浪', { 37: 50, '07': 30, 16: 20 }],
  thunder: ['打雷', '雷', { 14: 20 }], melt: ['融雪', '融雪', { 17: 20 }], fog: ['濃霧', '濃霧', { 20: 20 }], dry: ['乾燥', '乾燥', { 21: 20 }], avalanche: ['雪崩', 'なだれ', { 22: 20 }], cold: ['低溫', '低温', { 23: 20 }], frost: ['結霜', '霜', { 24: 20 }], ice: ['結冰', '着氷', { 25: 20 }], cling: ['電線積雪', '着雪', { 26: 20 }] };
const CODE = Object.fromEntries(Object.entries(K).flatMap(([k, [n, jp, c]]) => Object.entries(c).map(([code, lv]) => [code, { k, lv, n: n + LV[lv][0], jp: jp + LV[lv][1] }])));
// 氣象廳的地區表 → { 市町村代碼: [名稱, 負責的氣象台] }
export const areas = A => Object.fromEntries(Object.entries(A.class20s).map(([c, v]) => [c, [v.name, A.class10s[A.class15s[v.parent]?.parent]?.parent]]).filter(x => x[1][1]));
// 國土地理院查到的五碼市町村代碼 → 氣象廳的代碼。大的市會分成好幾塊；政令指定都市的區（第三碼是 1）併到那個市
export function codesOf(M, muni) {
  if (!muni) return []; const ks = Object.keys(M).sort(), at = m => ks.filter(k => k.slice(0, 5) === m), own = at(muni); if (own.length || muni[2] !== '1') return own;
  const city = ks.findLast(k => k.slice(0, 3) === muni.slice(0, 3) && k.slice(0, 5) < muni); return city ? at(city.slice(0, 5)) : [];
}
export function nameOf(M, codes) { const [a = '', ...r] = codes.map(c => M[c][0]); let n = a.length; for (const b of r) while (!b.startsWith(a.slice(0, n))) n--; return a.slice(0, n) || a; }   // 釧路市釧路、釧路市阿寒 → 釧路市
// 現在有效的警報，嚴重的在前。回 null 代表不知道（格式不對、沒有這個市町村、整份一個月沒更新），絕對不能當成沒有警報
export function alerts(list, codes, now) {
  if (!Array.isArray(list)) return null; const by = {}, at = r => Date.parse(r.reportDatetime);
  list.forEach((r, i) => { const k = r?.dataTypeCode || i; if (Array.isArray(r?.warning?.class20Items) && at(r) && !(at(by[k] || {}) >= at(r))) by[k] = r; });   // 同一種有兩份就用新的
  const rs = Object.values(by); if (!rs.some(r => now - at(r) < 31 * 864e5)) return null; const seen = new Set(), out = {};
  for (const r of rs) for (const { areaCode: c, kinds } of r.warning.class20Items) if (codes.includes(c)) { seen.add(c); for (const x of kinds || []) if (x.code && x.status !== '解除') { const a = CODE[x.code] || { k: 'other', lv: 30, n: '其他警報，請看原文', jp: '代碼 ' + x.code }, o = out[a.jp] ||= { ...a, c: [] }; if (!o.c.includes(c)) o.c.push(c); } }
  const l = Object.values(out).sort((a, b) => b.lv - a.lv); return l.length || seen.size === codes.length && seen.size ? l : null;
}
// 該怎麼做：只有警報以上才叫人別開車，注意報幾乎每天都有，說重了大家就不看了
export function tips(l) {
  const has = (lv, ...k) => l.some(a => a.lv >= lv && k.includes(a.k)), out = [];
  if (l.some(a => a.lv === 50)) out.push('這是最高等級的警報，待在安全的室內，聽飯店和當地廣播的指示');
  if (has(30, 'snow', 'blizzard', 'wind')) out.push('先不要開車上路，先查道路有沒有封閉，等警報解除再走'); if (has(20, 'tide') || has(30, 'wave')) out.push('不要靠近海邊和港口，搭船前先問有沒有開');
  if (has(30, 'rain', 'slide')) out.push('離河邊和山坡遠一點'); if (has(20, 'avalanche')) out.push('不要走到陡坡下面，也不要離開清過雪的路'); return out;
}
export const page = code => 'https://www.jma.go.jp/bosai/warning/#area_type=class20s&area_code=' + code;   // 氣象廳原文
export const road = p => `https://www.road-info-prvs.mlit.go.jp/roadinfo/content.php?mode=sp&lang=tw&area=00&page=10&table=0&zoom=10&ido=${p.lat}&keido=${p.lon}`;   // 國土交通省的道路管制圖（繁體中文、手機版），直接對準那個地方
