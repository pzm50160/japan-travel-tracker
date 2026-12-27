// 連線打牌的戰績。每一局由開桌的人存一筆（種類 poker）；開著等人的桌子是種類 table。
// 只有從這趟旅程開的桌、而且兩個人以上一起打，遊戲才會交成績過來，所以這裡的全部都算
export const OPEN = 3 * 36e5;   // 桌子超過三小時沒動靜，就當作散了
export const GAMES = { big2: '大老二', sev: '接龍' }, UNIT = { big2: '張', sev: '分' };
const obj = v => !!v && typeof v === 'object' && !Array.isArray(v), good = r => obj(r) && Object.hasOwn(GAMES, r.k) && Array.isArray(r.s) && r.s.length === 4 && r.s.every(x => obj(x) && Number.isFinite(x.c) && Number.isFinite(x.p)) && Number.isInteger(r.w) && r.w >= 0 && r.w < 4;
export const rounds = (T, k = '') => T.poker.filter(r => good(r) && (!k || r.k === k)).sort((a, b) => (a.at || 0) - (b.at || 0));
const mate = (T, s) => !s.bot && s.m && T.members.find(m => m.id === s.m);
export const who = (T, s) => mate(T, s) || { n: s.n };
// 遊戲交過來的一局，檢查過才存
export function take(id, x, { d, t, at, by }) {
  if (!/^[\w-]{1,60}$/.test(id) || !good(x)) return null; const cut = v => [...String(v ?? '')].slice(0, 8).join('');
  return { id: 'poker:' + id, d, t, at, by, k: x.k, rule: x.rule === 'star' ? 'star' : 'home', base: +x.base || 0, w: x.w, s: x.s.map(s => ({ n: cut(s.n), ...(typeof s.m === 'string' && s.m ? { m: s.m.slice(0, 80) } : {}), ...(s.bot ? { bot: 1 } : {}), p: s.p, c: s.c, x: Object.fromEntries(Object.entries(obj(s.x) ? s.x : {}).filter(([k, v]) => /^\w{1,8}$/.test(k) && Number.isFinite(v))) })) };
}
export const waiting = (T, me, now) => T.table.filter(x => x.by !== me && /^\d{6}$/.test(x.code) && now - x.at < OPEN && T.members.some(m => m.id === x.by)).sort((a, b) => b.at - a.at);

// 每個旅伴：n 局數、w 贏幾局、c 金幣、p 張數或分數、run 現在連勝、best 最長連勝、down 現在連輸、back 連輸三局後翻身、x 各種牌型次數
function tally(T, k) {
  const o = new Map(T.members.map(m => [m.id, { m: m.id, n: 0, w: 0, c: 0, p: 0, run: 0, best: 0, down: 0, back: 0, full: 0, twin: 0, top: 0, won: new Set(), x: {} }]));
  for (const r of rounds(T, k)) r.s.forEach((s, i) => {
    const a = mate(T, s) && o.get(s.m); if (!a) return; a.n++; a.c += s.c; a.p += s.p; if (r.s.every(y => !y.bot)) a.full++;
    if (i === r.w) { a.w++; a.run++; a.best = Math.max(a.best, a.run); if (a.down >= 3) a.back++; a.down = 0; a.top = Math.max(a.top, s.p); a.won.add(r.k); } else { a.run = 0; a.down++; }
    for (const [f, v] of Object.entries(s.x || {})) a.x[f] = (a.x[f] || 0) + v; if (s.x?.chain >= 2) a.twin++;
  });
  return [...o.values()].filter(a => a.n);
}
export const board = (T, k) => tally(T, k).sort((a, b) => b.c - a.c || b.w - a.w).map((a, _, l) => ({ ...a, rank: l.filter(b => b.c > a.c).length + 1 }));

// 成就：goal 要做到幾次、f 目前做到幾次。數字想改就改這裡
const LIST = [
  ['first', '🃏', '坐上牌桌', '跟旅伴連線打完第一局', 1, a => a.n], ['win', '✌️', '旗開得勝', '贏第一局', 1, a => a.w], ['run3', '🔥', '手氣正旺', '連贏三局', 3, a => a.best], ['run5', '👑', '擋不住了', '連贏五局', 5, a => a.best],
  ['n20', '🪑', '牌桌常客', '打滿 20 局', 20, a => a.n], ['w10', '🏆', '十勝將軍', '贏 10 局', 10, a => a.w], ['both', '🎭', '兩邊通吃', '大老二和接龍都贏過', 2, a => a.won.size], ['back', '🌅', '谷底翻身', '連輸三局以上，再贏一局', 1, a => a.back],
  ['full', '🍟', '薯條四缺零', '四個位子都是真人，打完一局', 1, a => a.full], ['four', '💣', '鐵支', '大老二打出鐵支', 1, a => a.x.four || 0], ['flush', '🌈', '同花順', '大老二打出同花順', 1, a => a.x.flush || 0], ['two', '🎯', '老二收尾', '最後一手用老二贏', 1, a => a.x.two || 0],
  ['shut', '🧊', '一張都不給', '贏的時候，有人 13 張都沒出', 1, a => a.x.shut || 0], ['off', '🎈', '脫手', '接龍一張都沒蓋就贏', 1, a => (a.x.off || 0) + (a.x.off7 || 0)], ['off7', '🚀', '七脫手', '接龍最後一張用 7 脫手', 1, a => a.x.off7 || 0], ['twin', '🐉', '雙龍出海', '一局接成兩條龍', 1, a => a.twin],
  ['all', '🕳️', '全蓋', '接龍 13 張全部蓋掉', 1, a => a.x.all || 0], ['bao', '🙏', '佛心來著', '沒頂大，一個人賠三家', 1, a => a.x.bao || 0]
];
export const medals = (T, me) => { const l = tally(T), my = l.find(a => a.m === me); return LIST.map(([id, ic, n, say, goal, f]) => ({ id, ic, n, say, goal, who: l.filter(a => f(a) >= goal).map(a => a.m), at: my ? Math.min(goal, f(my)) : 0 })); };
// 某一天打了幾局、每個旅伴輸贏多少
export const byDay = T => [...new Set(rounds(T).map(r => r.d))].map(d => { const t = { members: T.members, poker: T.poker.filter(r => r.d === d) }; return { d, n: rounds(t).length, l: board(t) }; });
