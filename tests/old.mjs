// 從舊版 index.html 取出原本的計算函式，當作新版的對照答案。
import fs from 'fs';
const s = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const cut = (a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw new Error('舊版找不到 ' + a); return s.slice(i, j); };
export function oldSplit(members, expenses, rate) {
  return new Function('state', cut('const toTWD =', 'const toJPY =') + cut('function getShares(', '// ─── NAV') + 'return calcSettlements({...calcBalances()});')({ members, expenses, trip: { rate } });
}
export function oldNets(members, expenses, rate) {
  return new Function('state', cut('const toTWD =', 'const toJPY =') + cut('function getShares(', 'function calcSettlements') + 'return calcBalances();')({ members, expenses, trip: { rate } });
}
export async function oldReceipt(receipt, members, me) {
  let out; const none = () => {};
  const f = new Function('E', `with(E){ ${cut('const minsOfDay =', 'const nowMins')} ${cut('async function saveReceiptExpenses', '// ─── TOAST')} return saveReceiptExpenses(); }`);
  await f({ pendingReceipt: structuredClone(receipt), pendingReceiptFile: null, state: { members, myMemberId: me, tripId: 't', trip: { rate: .2 } },
    document: { querySelector: () => null, getElementById: () => ({}) }, performance, nowMins: () => 700, uploadToStorage: none, showToast: none, loadAll: none, showTiming: none,
    sb: { from: () => ({ insert: r => { out = r; } }) } });
  return out;
}
