// 離線優先的同步。規則只有一條：先寫進手機的待送清單，成功了才說「已儲存」。
//   base  ＝最後一次從資料庫拿到的內容
//   queue ＝還沒送出的修改；畫面看到的是 base 疊上 queue
import { build, diff, invert, applyOp } from './core.js';
let last = 0; const seq = () => last = Math.max(last + 1, Date.now() * 1000 + Math.floor(Math.random() * 1000));
export class Sync {
  constructor({ api, store, onChange, lock }) { Object.assign(this, { api, store, onChange, lock: lock || (f => f()), queue: [], failed: [], base: null, id: null, online: true, chain: Promise.resolve() }); }
  async load(p) { const out = []; for (const k of await this.store.keys()) if (k.startsWith(p)) { const v = await this.store.get(k); if (v) out.push(v); } return out.sort((a, b) => a.n - b.n); }
  async init() { this.queue = await this.load('q:'); this.failed = await this.load('f:'); }
  async open(id) {
    this.id = id; this.lost = false; this.base = await this.store.get('b:' + id) || null; this.onChange();
    const p = this.sync(); if (!this.base) await p; return !!this.base;
  }
  view() { return this.queue.filter(o => o.trip === this.id).reduce(applyOp, structuredClone(this.base)); }
  model() { return build(this.view()); }
  pending() { return this.queue.length; }
  // 把改過的整份資料存起來；回傳「復原」函式。seen＝開始編輯時看到的內容，這樣才分得出哪些是自己改的、哪些是旅伴中途改的
  async commit(T, seen) { const trip = this.id, v = this.view(), ops = diff(build(seen || v), T); await this.push(ops); const inv = invert(v, ops).map(o => ({ trip, ...o })); return () => this.push(inv); }
  async push(ops) {
    const add = ops.map(o => ({ trip: this.id, ...o, n: seq() }));
    try { for (const o of add) await this.store.put('q:' + o.n, o); }
    catch (e) { for (const o of add) await this.store.del('q:' + o.n).catch(() => {}); throw e; }
    this.queue.push(...add); if (add.length) { this.onChange(); this.sync(); }
  }
  sync() { return this.chain = this.chain.then(() => this.lock(() => this.run())).catch(e => { console.error(e); this.online = false; this.onChange(); }); }
  async run() {
    const seen = new Set(this.queue.map(o => o.n)); for (const o of await this.load('q:')) if (!seen.has(o.n)) this.queue.push(o);   // 其他分頁留下的
    let net = false; const todo = [...this.queue].sort((a, b) => (a.t === 'photo') - (b.t === 'photo') || a.n - b.n);   // 照片慢，排最後
    for (const op of todo) {
      if (!await this.store.get('q:' + op.n)) { this.drop(op); continue; }   // 別的分頁已經送了
      const r = await this.api.run(op); if (r.net) { net = true; break; }
      if (r.ok) await this.settle(op); else { const f = { ...op, err: r.gone ? '這筆已經被其他人刪除，修改沒有存進去' : r.err }; await this.store.put('f:' + op.n, f); this.failed.push(f); }
      await this.store.del('q:' + op.n); this.drop(op);
    }
    if (this.id) {
      const id = this.id, r = await this.api.pull(id, this.base); if (r.net) net = true;
      else if (id === this.id) { if (r.bundle) { const old = this.base?.exp, news = old ? Object.values(r.bundle.exp).filter(e => !old[e.id] && e.created_by !== r.bundle.me) : []; this.base = r.bundle; if (news.length) this.onNews?.(news); this.lost = false; await this.store.put('b:' + id, r.bundle); } else this.lost = true; }
    }
    this.online = !net; this.onChange();
  }
  drop(op) { this.queue = this.queue.filter(o => o.n !== op.n); }
  async settle(op) {
    if (op.trip === this.id && this.base) { applyOp(this.base, op); await this.store.put('b:' + op.trip, this.base); return; }
    const b = await this.store.get('b:' + op.trip); if (b) await this.store.put('b:' + op.trip, applyOp(b, op));
  }
  async retry() { for (const { err, ...o } of this.failed) { await this.store.put('q:' + o.n, o); this.queue.push(o); await this.store.del('f:' + o.n); } this.failed = []; this.queue.sort((a, b) => a.n - b.n); this.onChange(); return this.sync(); }
  async discard() { for (const o of this.failed) await this.store.del('f:' + o.n); this.failed = []; this.onChange(); }
}
