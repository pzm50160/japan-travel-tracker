// 旅途中的當地天氣（積雪實測、推估）、雪量畫面、點封面的反應
import { test } from 'node:test'; import assert from 'node:assert/strict'; import * as X from '../v2/tools.js'; import * as S from '../v2/scene.js';
const SITE = { 17341: { elems: '11111111', lat: [44, 1], lon: [144, 16.7] }, 19432: { elems: '11110100', lat: [42, 59.1], lon: [144, 22.6] }, 99999: { elems: '11110000', lat: [44, 1.2], lon: [144, 16.2] } };
test('積雪測站：只挑有積雪計的，找最近的一站；太遠就不用別的城市充數', () => {
  const s = X.snowSites(SITE); assert.equal(s.length, 2); assert.equal(X.nearSite(s, [44.02, 144.27]), '17341', '旁邊那站沒有積雪計，不能選它'); assert.equal(X.nearSite(s, [42.98, 144.38]), '19432');
  assert.equal(X.nearSite(s, [25.03, 121.56]), null, '台灣沒有測站'); assert.equal(X.nearSite(s, [43.5, 144.3]), null, '離兩站都五十公里以上'); assert.equal(X.nearSite([], [44, 144]), null);
});
test('測站檔案三小時一份，用日本時間；這一份還沒出來就看前一份，跨日也對', () => {
  assert.deepEqual(X.siteFiles('17341', Date.parse('2026-12-25T11:40Z')), ['17341/20261225_18.json', '17341/20261225_15.json']);
  assert.deepEqual(X.siteFiles('17341', Date.parse('2027-02-11T15:05Z')), ['17341/20270212_00.json', '17341/20270211_21.json'], '台灣還是 2/11 晚上，日本已經 2/12');
});
test('實測積雪：取最新一筆正常的；沒量到、標成異常的都不算；0 公分是真的沒有雪', () => {
  assert.equal(X.snowOf({ 20261225180000: { snow: [14, 0] }, 20261225200000: { snow: [15, 0] }, 20261225201000: { temp: [-4, 0] } }), 15); assert.equal(X.snowOf({ 20261225190000: { snow: [14, 0] }, 20261225200000: { snow: [null, 5] } }), 14);
  assert.equal(X.snowOf({ 20261225200000: { snow: [0, 0] } }), 0); assert.equal(X.snowOf({}), null); assert.equal(X.snowOf(null), null);
});
test('積雪文字：實測直接寫，推估加「約」；沒有雪就不寫', () => {
  assert.deepEqual(X.snowText({ snow: 15, depth: .24 }, 2.73), ['積雪 15 公分', '今天新雪 3 公分']); assert.deepEqual(X.snowText({ depth: .24 }, 0), ['積雪約 24 公分']);
  assert.deepEqual(X.snowText({ snow: 0, depth: .05 }, 0), [], '測站說沒有雪，就不看推估'); assert.deepEqual(X.snowText({ depth: null }, null), []); assert.deepEqual(X.snowText({ depth: 0 }, .3), [], '不到半公分不寫');
});
test('雪越大畫越多雪花；雨天不受影響', () => {
  const n = code => (S.draw(S.sceneOf({ when: new Date('2027-02-11T03:00Z'), lat: 44.02, lon: 144.27, code })).match(/class="flake"/g) || []).length, [a, b, c] = [n(71), n(73), n(75)]; assert.ok(a > 0 && b > a * 1.5 && c > b * 1.5, `${a} ${b} ${c}`); assert.equal(n(86), c, '大陣雪也是大雪'); assert.equal(n(61), 0);
});
test('點封面：每種交通工具喊自己的聲音，連點會換話；下雪天濺起白雪', () => {
  const say = (r, n = 0) => /<text[^>]*>([^<]+)/.exec(S.cheer(r, n))[1]; assert.match(say('car'), /叭叭/); assert.match(say('ship'), /嗚/); assert.notEqual(say('plane'), say('car')); assert.match(say('沒有這個'), /叭叭/); assert.notEqual(say('car', 0), say('car', 1)); assert.ok(say('car', 50));
  const bits = s => s.match(/<[^>]*class="bit"[^>]*>/g), fills = s => new Set(bits(s).map(x => /fill="([^"]+)"/.exec(x)[1])); assert.ok(bits(S.cheer('car', 0)).length >= 10); assert.ok(fills(S.cheer('car', 0)).size > 2, '平常是彩色的'); assert.deepEqual([...fills(S.cheer('car', 0, true))], ['#fff'], '下雪天是白的');
});
