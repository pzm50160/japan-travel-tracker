// 牌局：各種玩法怎麼算分、播報、封號、處罰題庫。只有計算，不碰畫面與網路。
// 一局存的 s 永遠是最後的輸贏分數，排名、紀錄、回憶錄都只看它；m（玩法）、c（填的張數或點數）、w（贏的人）、f（誰有尾張老二、全蓋…）、x（那一局的加倍規則）只給修改那一局時用
import { gstat } from './core.js';
export const MODES = [
  { id: '', n: '自己記分', t: '每個人贏多少、輸多少自己填，什麼遊戲都能用。' },
  { id: 'big2', n: '大老二', t: '選誰先出完，其他人填剩幾張。剩幾張輸幾分，全部給贏的人。', u: '張' },
  { id: 'sev', n: '排七', t: '填每個人蓋了幾點。輸分最少的贏，其他人輸幾分就給他幾分。', u: '點' },
  { id: 'red', n: '撿紅點', t: '填每個人撿到幾點，自動減掉平均。', u: '點' },
  { id: 'win', n: '選贏家', t: '每局選一個贏的，其他人各輸 1 分給他。' },
  { id: 'lose', n: '抓輸家', t: '抽鬼牌、心臟病都適合。每局選一個輸的，其他人各贏 1 分。' }
];
export const mode = id => MODES.find(m => m.id === (id || '')) || MODES[0];
// 加倍規則。各家不同，所以倍數和門檻都能在場次裡改，這裡只放預設值；碰在一起就一直乘。
// d：預設幾倍（1 是不加）；n：超過多少才算（剛好那個數不算）；add：不是倍數，是一條抵幾分；on：要自己點的，lose 點在輸的人身上、win 點在贏的人身上，沒寫的自動判斷
export const RULES = {
  big2: [{ k: 'big', n: 8, u: '張', d: 2 }, { k: 'two', t: '手上有老二', d: 2, on: 'lose' }, { k: 'all', t: '一張都沒出', d: 2 }, { k: 'last2', t: '尾張老二', d: 2, on: 'win' }, { k: 'last3', t: '尾張梅花 3', d: 1, on: 'win' }, { k: 'bomb', t: '手上有鐵支或同花順', d: 1, on: 'lose' }],
  sev: [{ k: 'pts', n: 50, u: '分', d: 2 }, { k: 'huge', n: 100, u: '分', d: 1 }, { k: 'off', t: '脫手', d: 2 }, { k: 'last7', t: '尾張 7', d: 4, on: 'win' }, { k: 'cov', t: '全蓋', d: 5, on: 'win' }, { k: 'run', t: '接龍一條', d: 5, add: 1 }]   // 尾張 7 已經包含脫手，兩個不一起乘。全蓋：那個人算贏。-1 是不算這條
};
export const HAND = 13, handOf = ru => +ru?.hand || HAND;   // 大老二一個人拿幾張。三個人把牌全部發完是 17 張
export const rules = (m, ru = {}) => (RULES[m] || []).map(r => { const n = r.n && (parseInt(ru?.[r.k + 'N']) || r.n); return { ...r, n, t: r.t || `超過 ${n} ${r.u}`, v: +(ru?.[r.k] ?? r.d) }; });
export const ruleText = (m, ru) => rules(m, ru).filter(r => r.v > 1 || r.k === 'cov' && r.v > 0).map(r => r.t + (r.k === 'cov' ? '算贏' : '') + (r.add ? `：+${r.v} 分` : r.v > 1 ? `：${r.v} 倍` : '')).join('、');
// 排七的輸分：蓋的點數，每接完一條龍抵幾分。可能抵到變負的（就是正分）
export const lost = (c, runs, ru) => (parseInt(c) || 0) - (+runs || 0) * Math.max(0, rules('sev', ru).find(r => r.k === 'run').v);
export const redSum = n => n === 4 ? 280 : 210;   // 撿紅點的總點數：紅牌 210；四個人玩時黑桃 A 算 30、梅花 A 算 40
// 算一局的分數。bad：不能存；warn：看起來怪怪的，但各家規則不同，還是可以存；why：有加倍的人怎麼算出來的；tie：同分要選誰贏
export function score(m, ids, c, { win, f = {}, ru } = {}) {
  const n = ids.length, v = id => Math.max(0, parseInt(c[id]) || 0), s = {}, why = {}, r = (bad = '', warn = '', x) => ({ s, why, bad, warn, win, ...x });
  if (n < 2) return r('至少要有兩個人上場');
  if (m === 'red') { const all = ids.reduce((t, id) => t + v(id), 0), want = redSum(n); ids.forEach(id => { s[id] = v(id) - Math.round(want / n); }); return r('', all === want ? '' : `加起來是 ${all} 點，通常是 ${want} 點。規則不一樣的話可以直接儲存。`); }
  const R = Object.fromEntries(rules(m, ru).map(x => [x.k, x])), cov = m === 'sev' && R.cov.v > 0 && ids.find(id => f[id + ':cov']);
  if (m === 'sev') {
    if (ids.some(id => id !== cov && !/\d/.test(c[id] ?? ''))) return r('每個人都要填蓋了幾點，沒蓋牌的填 0');
    const pt = id => lost(v(id), f[id + ':run'], ru), lo = Math.min(...ids.map(pt)), tie = ids.filter(id => pt(id) === lo); if (cov) win = cov; else if (tie.length === 1) win = tie[0]; else if (!tie.includes(win)) { win = ''; return r('同分，誰先到這個分數？點他，算他贏', '', { tie }); }
  }
  if (!ids.includes(win)) return r(m === 'big2' ? '請選誰先出完' : m === 'lose' ? '請選這局輸的人' : '請選這局贏的人');
  if (!RULES[m]) { ids.forEach(id => { s[id] = (id === win ? n - 1 : -1) * (m === 'lose' ? -1 : 1); }); return r(); }
  const net = id => m === 'sev' ? lost(v(id), f[id + ':run'], ru) : v(id), on = (id, k) => !!f[`${id}:${k}`], hand = handOf(ru), hit = m === 'big2'
    ? id => ({ big: v(id) > R.big.n, two: on(id, 'two'), all: v(id) >= hand, last2: on(win, 'last2'), last3: on(win, 'last3'), bomb: on(id, 'bomb') })
    : id => ({ pts: net(id) > R.pts.n, huge: net(id) > R.huge.n, off: !cov && !v(win) && !(on(win, 'last7') && R.last7.v > 1), last7: !cov && !v(win) && on(win, 'last7'), cov: !!cov });
  let t = 0; for (const id of ids) if (id !== win) { if (m === 'big2' && !v(id)) return r('沒出完的人都要填剩幾張'); const h = hit(id), l = Object.values(R).filter(x => h[x.k] && x.v > 1), b = Math.max(0, net(id)), p = l.reduce((a, x) => a * x.v, b), k = b === v(id) ? '' : `${v(id)} − ${v(id) - net(id)}（接龍 ${f[id + ':run']} 條）＝ ${net(id)}`; s[id] = -p || 0; t += p; if (k || l.length && p) why[id] = (k || v(id)) + (l.length && p ? ' ' + l.map(x => `× ${x.v}（${x.t}）`).join('') : ''); }
  s[win] = t; if (m === 'sev' && R.run.v > 0 && ids.reduce((a, id) => a + (+f[id + ':run'] || 0), 0) > 4) return r('', '接龍加起來超過 4 條了，一副牌最多 4 條。'); const over = m === 'big2' && ids.find(id => id !== win && v(id) > hand + (hand > HAND ? 1 : 0)); return r('', over ? `有人剩 ${v(over)} 張，可是設定每人發 ${hand} 張。發牌方式不一樣的話，到「場次設定」改。` : '');
}
const totals = (g, n = g.rounds.length) => new Map(g.players.map(p => [p.id, g.rounds.slice(0, n).reduce((t, r) => t + (r.s[p.id] || 0), 0)]));
const tops = t => { const l = [...t], m = Math.max(...l.map(x => x[1])); return l.filter(x => x[1] === m).map(x => x[0]); };
// 剛記完這一局，有什麼值得講的。最多兩件，沒事就不講
export function news(g) {
  const n = g.rounds.length; if (!n) return []; const nm = id => { const p = g.players.find(p => p.id === id); return p?.n || ''; }, r = g.rounds[n - 1].s, now = totals(g), was = totals(g, n - 1), a = tops(now), b = tops(was), out = [], st = gstat(g.players, g.rounds), old = gstat(g.players, g.rounds.slice(0, -1)), run = l => { let k = 0; for (let i = n - 1; i >= 0; i--) { const s = g.rounds[i].s; if (l in s && s[l] < 0 && s[l] === Math.min(...Object.values(s))) k++; else break; } return k; };
  if (g.goal && n === g.goal - 1) out.push('剩最後一局，現在翻盤還來得及');
  const cut = old.find(x => x.now >= 3 && r[x.p.id] < 0), win = Object.keys(r).filter(id => r[id] > 0).sort((x, y) => r[y] - r[x])[0]; if (cut && win) out.push(`${nm(win)}終結了${nm(cut.p.id)}的 ${cut.now} 連勝`);
  if (n > 1 && a.length === 1 && !(b.length === 1 && b[0] === a[0])) { const low = Math.min(...was.values()); out.push(was.get(a[0]) === low && Math.max(...was.values()) > low ? `${nm(a[0])}從最後一名衝到第一！` : `${nm(a[0])}搶下第一名`); }
  const hot = st.find(x => x.now >= 3); if (hot) out.push(`${nm(hot.p.id)}連贏 ${hot.now} 局，快想辦法擋下來`);
  const cold = g.players.find(p => run(p.id) >= 3); if (cold) out.push(`${nm(cold.id)}連續 ${run(cold.id)} 局墊底，要不要換個位子？`);
  if (n > 3 && win && r[win] > Math.max(0, ...old.map(x => x.best))) out.push(`${nm(win)}這局贏 ${r[win]} 分，是這場最多的`);
  return out.slice(0, 2);
}
export const full = g => !!g.goal && g.rounds.length >= g.goal;
const played = g => gstat(g.players, g.rounds).filter(x => x.n);
export const last = g => { const l = played(g), m = Math.min(...l.map(x => x.tot)); return l.some(x => x.tot > m) ? l.filter(x => x.tot === m).map(x => x.p) : []; };
// 封號：打滿 3 局才給，一人一個，不重複
export function titles(g) {
  const l = played(g), out = {}, used = new Set(); if (g.rounds.length < 3 || l.length < 2) return out; const give = (x, t, why) => { if (x && !out[x.p.id] && !used.has(t)) { out[x.p.id] = { t, why }; used.add(t); } }, only = a => a.length === 1 ? a[0] : null, by = (f, a = l) => { const m = Math.max(...a.map(f)); return only(a.filter(x => f(x) === m)); };
  const hi = by(x => x.tot), lo = by(x => -x.tot); if (hi?.tot > 0) give(hi, '牌桌之王', `總分 +${hi.tot}`); if (lo?.tot < 0) give(lo, '送財童子', `一共送出 ${-lo.tot} 分`);
  const rest = () => l.filter(x => !out[x.p.id]), pick = (t, f, ok, why) => { const x = rest().length && by(f, rest()); if (x && ok(x)) give(x, t, why(x)); };
  const big = Math.max(...l.map(x => x.best)); pick('一擊必殺', x => x.best, x => x.best === big && big > 0, x => `單局贏 ${x.best} 分`); pick('連勝快車', x => x.streak, x => x.streak >= 2, x => `最長 ${x.streak} 連勝`); pick('勝場收藏家', x => x.win, x => x.win >= 2, x => `贏了 ${x.win} 局`); pick('穩如泰山', x => x.worst - x.best, () => true, x => '每一局的起伏最小'); pick('深藏不露', x => x.n, () => true, () => '還沒使出全力');
  ['深藏不露', '下一場再說', '氣氛擔當', '陪練教練', '觀戰達人', '神秘嘉賓'].forEach(t => give(rest()[0], t, '還沒使出全力')); return out;
}
export const trend = g => g.players.map(p => { let t = 0; return { p, v: [0, ...g.rounds.map(r => t += r.s[p.id] || 0)] }; });
// 最後一名要做什麼。只放好玩、不花大錢、不危險的：不能有喝酒、開車、玩雪冒險
export const STAKES = ['請大家喝熱飲', '請大家吃一支霜淇淋', '明天早上負責叫大家起床', '下一餐幫大家點餐', '幫大家提一次行李', '去便利商店跑腿一次', '讓大家指定一個拍照姿勢', '用日文跟店員多聊一句', '唱一段大家點的歌', '說一個冷笑話，笑了才算', '幫每個人拍一張美照', '明天穿搭由贏家決定', '模仿一種北海道的動物', '用誇張的語氣唸晚餐菜單', '今晚最後一個洗澡', '整理大家的垃圾', '稱讚每個人三句', '學丹頂鶴走路十秒', '下一站負責看地圖', '用三種口音說「好冷」', '負責幫大家倒水到明天', '當一天的隊長攝影師', '把贏家說的話重複五次', '請贏家吃一樣便利商店甜點', '說出這趟最糗的一件事', '寫今天的日記，至少五行'];
