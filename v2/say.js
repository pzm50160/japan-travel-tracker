// 把一句口語變成一筆或好幾筆帳。只用固定規則，不碰畫面與網路；聽不懂的字會留在名稱裡讓使用者看到。
import { D, addDay, diffDay, local, toTime } from './core.js'; import { SAY_CATS } from './data.js';
const DIG = { 零: 0, 〇: 0, 一: 1, 二: 2, 兩: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 }, UNIT = { 十: 10, 百: 100, 千: 1000 }, Z = '一二兩两三四五六七八九十百千萬万零〇';
// 口語會省略最後一個單位：三千二＝3200、兩百五＝250；有「零」就不補（一千零五＝1005）
export function zhNum(s) {
  s = String(s).replace(/,/g, '').replace(/万/g, '萬'); if (/^\d+(\.\d+)?$/.test(s)) return +s; if (!new RegExp(`^[\\d.${Z}]+$`).test(s)) return null;
  if (!/[十百千萬]/.test(s)) return +[...s].map(c => DIG[c] ?? c).join('');
  const part = (t, tail) => {   // 一萬以下的部分；tail＝前面剛好是萬，單獨一個數字代表千
    if (!t) return 0; let v = 0, n = null, last = tail ? 10000 : 0, zero = false;
    for (const x of t.match(new RegExp(`\\d+(?:\\.\\d+)?|[${Z}]`, 'g')) || []) { if (UNIT[x]) { if (n == null && x !== '十') return null; v += (n ?? 1) * UNIT[x]; last = UNIT[x]; n = null; zero = false; } else { n = DIG[x] ?? +x; if (n === 0) zero = true; } }
    return v + (n == null ? 0 : last && !zero && n < 10 ? n * last / 10 : n);
  };
  const [a, b, c] = s.split('萬'); if (c !== undefined) return null; if (b === undefined) return part(a); if (!a) return null; const x = part(a), y = part(b, true); return x == null || y == null ? null : +(x * 10000 + y).toFixed(2);
}

const ALIAS = { JPY: ['日幣', '日圓', '日元', '円', 'yen', 'JPY'], TWD: ['新台幣', '台幣', '臺幣', 'NT$', 'NTD', 'NT'], KRW: ['韓元', '韓幣', '韓圜', '₩'], THB: ['泰銖', '泰幣', '銖', '฿'], CNY: ['人民幣', 'RMB', 'CN¥'], HKD: ['港幣', '港元', 'HK$'], SGD: ['新幣', '新加坡幣', 'S$'], USD: ['美金', '美元', 'US$'], EUR: ['歐元', '€'], GBP: ['英鎊', '£'], AUD: ['澳幣', '澳元', 'A$'] };
const q = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), MONEY = Object.entries(ALIAS).flatMap(([c, l]) => l.map(a => [a.toLowerCase(), c])).sort((a, b) => b[0].length - a[0].length);
const CW = MONEY.map(x => q(x[0])).join('|') + '|塊錢|塊|元|圓|¥|\\$', curOf = (w, def) => MONEY.find(x => x[0] === w.trim().toLowerCase())?.[1] || def;   // 元、塊、¥ 都當成這趟的貨幣
const NUM = `[\\d${Z}](?:[\\d.${Z}]|,(?=\\d{3}(?!\\d)))*`, SEP = '\u0001', HOLE = '\u0002';
const PAY = [[/(?:用|刷)?PayPay/i, 'PayPay'], [/(?:用|刷)?(?:Suica|西瓜卡|交通卡|ICOCA|PASMO)/i, 'Suica'], [/(?:用|刷)iD(?![a-z])/i, 'iD'], [/(?:用|刷)?信用卡|刷卡/, '信用卡'], [/(?:用|付)?現金|付現/, '現金']];
const DATE = [
  [/大前天|前天|昨天|昨晚|今天|今晚/, (m, t) => addDay(t, { 大前天: -3, 前天: -2, 昨天: -1, 昨晚: -1 }[m[0]] || 0)],
  [new RegExp(`([\\d${Z}]{1,3})月([\\d${Z}]{1,3})[日號号]?`), (m, t) => near(zhNum(m[1]), zhNum(m[2]), t)],
  [/(?<![\d/])(\d{1,2})\/(\d{1,2})(?![\d/])/, (m, t) => near(+m[1], +m[2], t)],
  [/(?:星期|禮拜|週|周)([一二三四五六日天])/, (m, t) => addDay(t, -((D(t).getDay() - '日一二三四五六'.indexOf(m[1] === '天' ? '日' : m[1]) + 7) % 7))],
  [new RegExp(`([\\d${Z}]{1,3})[號号](?!線|出口|店|月台|館|車)`), (m, t) => { const d = zhNum(m[1]), a = near(+t.slice(5, 7), d, t), p = D(t); p.setDate(0); return a && a <= t ? a : near(p.getMonth() + 1, d, t); }]];
// 只說月日：選離今天最近的那一年
function near(mo, d, t) { const y = +t.slice(0, 4), a = [y - 1, y, y + 1].map(v => new Date(v, mo - 1, d)).filter(x => x.getMonth() === mo - 1 && x.getDate() === d).map(local); return a.sort((x, z) => Math.abs(diffDay(t, x)) - Math.abs(diffDay(t, z)))[0] || null; }
const TIME = [[/(?<!\d)([01]?\d|2[0-3]):([0-5]\d)/, m => +m[1] * 60 + +m[2]], [new RegExp(`(凌晨|早上|上午|中午|下午|傍晚|晚上)?([\\d${Z}]{1,3})點(?:(半)|([\\d${Z}]{1,3})分?)?(?!心)`), m => { let h = zhNum(m[2]); if (h == null || h > 24) return null; const pm = /下午|傍晚|晚上/.test(m[1] || '') || m[1] === '中午' && h < 5; if (pm && h < 12) h += 12; else if (h === 12 && /凌晨|晚上/.test(m[1] || '') || h === 24) h = 0; return h * 60 + (m[3] ? 30 : m[4] ? zhNum(m[4]) || 0 : 0); }]];
const QTY = new RegExp(`(${NUM})(個人|人份|人|位|個|張|份|杯|瓶|罐|盒|包|碗|盤|支|枝|次|晚|天|顆|條|件|雙|組|袋|串|樓|歲|小時|分鐘|公里|館)`, 'g');
const blank = (s, r) => s.replace(r, m => HOLE.repeat(m.length));

// 找出這段話裡的金額：[{ s 開始, e 結束, amt, cur }]
function amounts(txt, X, names) {
  let t = blank(blank(txt, /7-?(?:11|ELEVEN)/gi), names); for (const [r] of [...DATE, ...TIME]) t = blank(t, r); t = t.replace(QTY, (m, n) => zhNum(n) < 100 ? HOLE.repeat(m.length) : m);
  const out = [];
  for (const m of t.matchAll(new RegExp(`(?:(${CW})\\s*)?(${NUM})(?:\\s*(${CW}))?`, 'gi'))) {
    const n = m[2].replace(/[.,]+$/, ''), v = zhNum(n), w = m[1] || m[3], zh = !/\d/.test(n), units = /[十百千萬万]/.test(n); if (!(v > 0)) continue;
    if (!w && (zh && (units ? n.length < 2 : n.length < 3) || /[a-z]$/i.test(t.slice(0, m.index)) || /^[a-z]/i.test(t.slice(m.index + m[0].length)))) continue;   // 三明治、A4 紙不是金額
    out.push({ s: m.index, e: m.index + m[0].length, amt: v, cur: w ? curOf(w, X.cur) : X.cur });
  }
  if (out.length > 1) { const big = out.filter(a => a.amt >= 10); if (big.length) out.splice(0, out.length, ...big); }
  if (out.length > 1 && !txt.slice(0, out[0].s).replace(/[\s\u0001]/g, '')) out.shift();   // 開頭的數字後面還有別的金額，那是店名（109 百貨 衣服 3000）
  return out;
}

export function say(text, X) {
  const nm = X.members.map(m => ({ id: m.id, n: m.n.normalize('NFKC') })).filter(m => m.n).sort((a, b) => b.n.length - a.n.length), P = `(${[...nm.map(m => q(m.n)), '我'].join('|')})`, idOf = n => n === '我' ? X.me : nm.find(m => m.n.toLowerCase() === n.toLowerCase())?.id, all = X.members.map(m => m.id);
  const R = s => new RegExp(s.replaceAll('P', P).replaceAll('&', `(?:[跟和與${SEP}\\s]+)`), 'i'), tail = new RegExp(`^(?:\\s|${CW}|刷卡|付現|現金|信用卡|大家平?分|平分|${P}(?:先)?(?:付|出)(?:的|了)?)+`, 'i');
  const names = nm.length ? new RegExp(nm.map(m => q(m.n)).join('|'), 'gi') : /$^/g;
  const segs = String(text || '').replace(/[，、；。！？\n]|還有|然後|接著|再來|另外/g, '\n').normalize('NFKC').replace(/,(?!\d{3}(?!\d))|(?<!\d),|[;!?]/g, '\n').split('\n').map(s => s.trim()).filter(Boolean);
  // 切成一段一筆：同一段有好幾個金額就從金額後面切開
  const bits = []; for (const s of segs) { const a = amounts(s, X, names); if (!a.length) { bits.push({ t: s }); continue; } let from = 0; a.forEach((x, i) => { let e = i === a.length - 1 ? s.length : x.e; if (i < a.length - 1) e += (tail.exec(s.slice(e, a[i + 1].s))?.[0] || '').length; bits.push({ t: s.slice(from, x.s) + ' ' + s.slice(x.e, e), amt: x.amt, cur: x.cur }); from = e; }); }
  const list = []; let wait = [];
  bits.forEach((b, i) => { const n = bits[i + 1]; if (b.amt) { list.push({ ...b, t: [...wait, b.t].join(SEP), more: [] }); wait = []; } else if (!list.length || n?.amt && !n.t.trim()) wait.push(b.t); else if (/^(?:以上)?(?:都|全部|通通|全都)(?!人)/.test(b.t)) list.forEach(x => x.more.push(b.t.replace(/^(?:以上)?(?:都|全部|通通|全都)是?/, ''))); else list.at(-1).more.push(b.t); });
  let date = X.today;
  return list.map(b => {
    const e = { amt: b.amt, cur: b.cur, by: X.me, pay: '現金', store: '', note: '', time: '', mode: all.length > 1 ? 'equal' : 'own', parts: all.length > 1 ? all : [X.me] }, parts = [b.t, ...b.more];
    const cut = (r, f) => { for (let i = 0; i < parts.length; i++) { const m = r.exec(parts[i]); if (m && f(m) !== false) { parts[i] = parts[i].slice(0, m.index) + ' ' + parts[i].slice(m.index + m[0].length); return true; } } return false; };
    const own = id => { e.mode = 'own'; e.parts = [id]; }, some = ids => { ids = [...new Set(ids)]; ids.length > 1 ? (e.mode = 'equal', e.parts = ids) : own(ids[0]); };
    for (const [r, f] of DATE) if (cut(r, m => { const d = f(m, X.today); if (!d) return false; date = d; })) break; e.date = date;
    for (const [r, f] of TIME) if (cut(r, m => { const v = f(m); if (v == null) return false; e.time = toTime(v); })) break;
    let back = ''; cut(/退款|退費|退稅|退錢/, m => { e.amt = -e.amt; back = m[0]; }); cut(/^\s*(?:我們|咱們)/, () => {});
    let each = ''; cut(/(?:每一?|一|各)(個人|人|位)(?=\s)|各(?:付|出)?(?=\s)/, () => { each = '人'; }) || cut(/(?:每一?|一)([個張份杯瓶罐盒包碗盤支枝次晚顆條件雙組袋串])(?=\s)/, m => { each = m[1]; });   // 單價：先記下來，知道人數或數量後再乘
    cut(R('(?:大家|全部人|所有人)(?:一起)?(?:平?分|平均分攤|平均)?|平分|均分|AA制?'), () => {});
    cut(R('P欠P'), m => { e.by = idOf(m[2]); own(idOf(m[1])); }) || cut(R('P?(?:先)?(?:幫|替)P(?:先)?(?:代?付|代?墊|出)?(?:了|的)?'), m => { const to = idOf(m[2]); if (m[1]) e.by = idOf(m[1]); if (to === e.by) return false; own(to); })
      || cut(R('P請(?:客|大家|吃飯)?(?:的)?'), m => { e.by = idOf(m[1]); own(e.by); })
      || cut(R('P&P(?:&P)?(?:&P)?(?:&P)?(?:&P)?(?:\\s*(?:一起|兩個?人|三個?人|平?分的?))*'), m => { const ids = m.slice(1).filter(Boolean).map(idOf); if (new Set(ids).size < 2) return false; some(ids); })
      || cut(R('P自己(?:的|吃|買)?|自己的'), m => { e.by = m[1] ? idOf(m[1]) : X.me; own(e.by); });
    if (X.fund) cut(/(?:用)?公費(?:付|出)?(?:的)?/, () => { e.by = 'fund'; });
    cut(R('P(?:先)?(?:付現金?|刷卡)(?:的|了)?'), m => { e.by = idOf(m[1]); e.pay = m[0].includes('刷') ? '信用卡' : '現金'; }) || cut(R('P(?:先)?(?:付錢|付|出錢|出|買單|墊)(?:的|了)*'), m => { e.by = idOf(m[1]); if (e.mode === 'own' && !m[1]) return false; });
    cut(R('算?P的'), m => own(idOf(m[1])));
    for (const [r, p] of PAY) if (cut(new RegExp(`(?:${r.source})(?:付款|支付|結帳|付)?(?:的)?`, r.flags), () => { e.pay = p; })) break;
    let ppl = 0; cut(new RegExp(`(${NUM})(?:個人|人|位)(?:一起)?`), m => { ppl = zhNum(m[1]); });
    if (each === '人') e.amt *= ppl || e.parts.length; else if (each) { const m = new RegExp(`(${NUM})${each}`).exec(parts.join(' ')); if (m) e.amt *= zhNum(m[1]); }
    cut(/在([^\s\u0001]{1,12}?)(?:買|吃|喝|付|搭|住|逛|玩|看)了?/, m => { e.store = m[1]; }) || cut(/^\s*([^\s\u0001買]{2,10})買了?(?=[^\s\u0001])/, m => { if (/^(?:凌晨|早上|上午|中午|下午|傍晚|晚上|剛剛|剛才)$/.test(m[1])) return false; e.store = m[1]; });
    const tidy = s => { let o; s = s.replaceAll(SEP, ' ').replace(/\s+/g, ' ').trim(); do { o = s; s = s.replace(/^(?:凌晨|早上|上午|中午|下午(?!茶)|傍晚|晚上|總共|一共|花費|花了?|付了?|買了?|吃了?(?!到飽)|喝了?|搭了?|坐了?(?!墊)|住了|去了|用了|大概|的|了|是|[-:,.])\s*/, '').replace(/\s*(?:總共|一共|花了?|付了?|用了|大概|的|了|是|要|[-:,.])$/, '').trim(); } while (s !== o); return s; };
    const guess = s => SAY_CATS.find(([, r]) => r.test(s))?.[0], [name, ...rest] = parts.map(tidy); e.note = rest.filter(Boolean).join('，'); e.cat = guess(name) || guess(e.store) || '其他'; e.name = name || back || e.store || (e.note ? e.note : e.cat); if (e.name === e.note) e.note = '';
    return e;
  });
}
