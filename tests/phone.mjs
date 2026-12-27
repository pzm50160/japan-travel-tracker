// 瀏覽器測試共用：一個 P 就是一支手機
import fs from 'fs'; import path from 'path'; import puppeteer from 'puppeteer-core'; import { addDay, local } from '../v2/core.js';
export const wait = ms => new Promise(r => setTimeout(r, ms)), errs = [], SHOT = process.env.SHOT;
const exe = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome'].find(f => f && fs.existsSync(f));
// 測試只連本機：好幾組一起跑時，每個 Chrome 都往外連線，會把整台電腦的新連線塞住一兩分鐘
export const launch = () => puppeteer.launch({ executablePath: exe, headless: true, args: ['--lang=zh-TW', '--no-first-run', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost'] });
export class P {   // 一個使用者的手機
  static async open(name, B, url) { const o = new P(); o.name = name; o.url = url; o.ctx = await B.createBrowserContext(); await o.tab(); return o; }
  async tab() {
    const p = this.p = await this.ctx.newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true });
    p.on('pageerror', e => errs.push(this.name + ' ' + e.message)); p.on('console', m => m.type() === 'error' && !/Failed to load resource|ERR_|WebSocket/.test(m.text()) && errs.push(this.name + ' ' + m.text())); await p.goto(this.url); await wait(500);
  }
  // 等到畫面出現文字（預設找整頁，含彈出視窗）
  async see(t, ms = 6000) { try { await this.p.waitForFunction(x => document.body.innerText.includes(x), { timeout: ms }, t); } catch { await this.shot('失敗'); throw new Error(`畫面沒出現「${t}」，目前是：` + (await this.text()).slice(0, 700)); } }
  text() { return this.p.evaluate(() => (document.querySelector('dialog[open]') ? '［視窗］' + document.querySelector('dialog').innerText + '\n［頁面］' : '') + document.querySelector('#app').innerText); }
  app() { return this.p.evaluate(() => document.querySelector('#app').innerText); }
  // 點文字相符的按鈕；有開視窗就只在視窗裡找
  async tap(t, sel = 'button,a,summary,label,[role=button]') {
    const h = await this.p.evaluateHandle((t, sel) => { const r = document.querySelector('dialog[open]') || document, a = [...r.querySelectorAll(sel)].filter(e => e.offsetParent && !e.disabled), n = e => e.innerText.trim(); return a.find(e => n(e) === t) || a.find(e => n(e).includes(t)) || null; }, t, sel);
    if (!h.asElement()) { await this.shot('失敗'); throw new Error(`找不到按鈕「${t}」：` + (await this.text()).slice(0, 600)); }
    await this.press(h);
  }
  async press(h) { await h.evaluate(e => e.scrollIntoView({ block: 'center' })); await h.evaluate(e => e.click()); await wait(120); }
  async sel(s) { const h = await this.p.$(s); if (!h) throw new Error('找不到 ' + s); await this.press(h); }
  async fill(f, v) { const ok = await this.p.evaluate((f, v) => { const e = document.querySelector(`[data-f="${f}"]`); if (!e) return false; e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); return true; }, f, String(v)); if (!ok) throw new Error('找不到欄位 ' + f + '：' + (await this.text()).slice(0, 300)); }
  async ok(msg) { await this.sel('.foot .main'); if (msg) await this.see(msg); await wait(150); }
  async go(h) { await this.p.evaluate(h => { location.hash = ''; location.hash = h; }, h); await wait(250); }
  // 剛按下儲存的那一瞬間還會顯示「已同步」，要連續 0.3 秒都是才算
  async synced() { await this.p.evaluate(() => { window.okAt = 0; }); await this.p.waitForFunction(() => { if (!document.querySelector('#net').innerText.includes('已同步')) { window.okAt = 0; return false; } window.okAt ||= performance.now(); return performance.now() - window.okAt > 300; }, { timeout: 8000 }); }
  async sync() { await this.sel('#net'); await this.tap('現在同步'); await this.synced(); await wait(150); }
  async file(s, f) { const h = await this.p.$(s); await h.uploadFile(f); await wait(900); }
  async shot(n) { if (SHOT) await this.p.screenshot({ path: path.join(SHOT, n + '.png') }); }
  async login(e) { await this.see('登入'); await this.p.type('#a-email', e); await this.p.type('#a-pw', 'test1234'); await this.sel('#authForm .main'); await this.see('我的旅程'); await this.p.waitForFunction(() => !document.querySelector('#app').innerText.includes('載入中'), { timeout: 15000 }); }
}
// 常用的整套操作
export const PAGES = ['today', 'plan', 'money', 'more', 'todo', 'pack', 'phrases', 'sos', 'local', 'game', 'info', 'trips', 'find', 'wish', 'conv', 'ticket', 'memoir', 'look', 'now', 'backup', 'drive', 'wild', 'tax', 'entry', 'poker'];
export const over = p => p.p.evaluate(() => Math.max(document.documentElement.scrollWidth - innerWidth, (d => d ? d.scrollWidth - d.clientWidth : 0)(document.querySelector('dialog[open]'))));
export const trip = async (p, name, cur, o = {}) => { await p.go('trips'); await p.tap('建立新旅程'); await p.fill('name', name); await p.fill('start', o.s || local(new Date())); await p.fill('end', o.e || addDay(local(new Date()), 2)); await p.fill('me', o.me || '阿明'); if (cur) await p.tap(cur, '[data-k=cur]'); await p.ok('旅程已建立'); await p.synced(); };
export const rec = async (p, amt, name, more) => { await p.tap('記帳', 'nav button'); await p.fill('amt', amt); await p.fill('name', name); await more?.(); await p.ok('已儲存'); };
