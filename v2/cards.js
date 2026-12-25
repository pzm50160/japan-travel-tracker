// 牌局的圖案：花色、撲克牌、皇冠、紀錄圖示。只產生文字（SVG），不碰資料
const K = '#3E3A39', L = `stroke="${K}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"`;
const SUIT = { s: 'M0-10C6-3 11 1 9 6 7 10 2 9 1 6L3 11H-3L-1 6C-2 9-7 10-9 6-11 1-6-3 0-10z', h: 'M0 10C-9 3-12-2-9-7-6-11-1-9 0-5 1-9 6-11 9-7 12-2 9 3 0 10z', d: 'M0-11L8 0 0 11-8 0z', c: 'M-2 4C-5 9-12 6-10 1-9-3-5-3-4-2-7-7-3-11 0-11S7-7 4-2C5-3 9-3 10 1 12 6 5 9 2 4L4 11H-4z' };
const RED = '#E8604C', color = k => k === 'h' || k === 'd' ? RED : K, suit = (k, x, y, z, f = color(k)) => `<path transform="translate(${x} ${y}) scale(${z})" d="${SUIT[k]}" fill="${f}"/>`;
const card = (k, t, x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-23" y="-33" width="46" height="66" rx="7" fill="#FFFDF7" ${L}/><text x="-14" y="-15" font-size="15" text-anchor="middle" fill="${color(k)}">${t}</text>${suit(k, -14, -5, .5)}${suit(k, 3, 7, 1.25)}</g>`;
// 一手牌攤開
export const fan = () => `<svg viewBox="0 0 220 110" class="fan" aria-hidden="true">${card('s', 'A', 58, 66, -24)}${card('h', 'K', 91, 52, -9)}${card('c', 'Q', 126, 52, 8)}${card('d', '2', 160, 66, 24)}</svg>`;
// 桌布上淡淡的花色
export const cloth = () => `<svg class="cloth" aria-hidden="true"><defs><pattern id="suits" width="72" height="72" patternUnits="userSpaceOnUse"><g opacity=".13">${suit('s', 18, 18, 1, '#fff')}${suit('h', 54, 18, 1, '#fff')}${suit('d', 18, 54, 1, '#fff')}${suit('c', 54, 54, 1, '#fff')}</g></pattern></defs><rect width="100%" height="100%" fill="url(#suits)"/></svg>`;
export const crown = '<svg class="crown" viewBox="0 0 32 22" aria-hidden="true"><path d="M3 19L1 6l8 5 7-10 7 10 8-5-2 13z" fill="#F6D27A" stroke="#3E3A39" stroke-width="2.4" stroke-linejoin="round"/><circle cx="16" cy="13" r="2" fill="#E8604C"/></svg>';
const MEDAL = ['#F6D27A', '#D5DADD', '#D9A27A'];
export const medal = n => n > 3 ? `<span class="num rk">${n}</span>` : `<svg class="rk" viewBox="0 0 28 34" role="img" aria-label="第 ${n} 名"><path d="M7 1h6l3 11h-6zM21 1h-6l-3 11h6z" fill="${n === 1 ? RED : '#5AA9CC'}" ${L}/><circle cx="14" cy="21" r="11" fill="${MEDAL[n - 1]}" ${L}/><text x="14" y="26" font-size="14" text-anchor="middle" fill="${K}">${n}</text></svg>`;
const ICON = {
  top: `<path d="M9 5h14v8a7 7 0 0 1-14 0zM9 7H4c0 6 3 8 6 8M23 7h5c0 6-3 8-6 8M16 20v4M10 28c0-3 3-4 6-4s6 1 6 4z" fill="#F6D27A" ${L}/>`, win: `<path d="M8 2l4 10M24 2l-4 10" ${L}/><circle cx="16" cy="19" r="9" fill="#F6D27A" ${L}/><path d="M16 14l1.600 3.300 3.600.400-2.700 2.400.800 3.600-3.300-1.900-3.300 1.900.800-3.600-2.700-2.400 3.600-.400z" fill="${K}"/>`,
  best: `<path d="M18 2L6 18h8l-2 12 14-17h-9z" fill="#F6D27A" ${L}/>`, worst: `<rect x="3" y="6" width="26" height="14" rx="3" fill="#B9DAA5" ${L}/><circle cx="16" cy="13" r="3.500" fill="#fff" ${L}/><path d="M9 25l3 4 3-4M20 25l3 4 3-4" fill="none" ${L}/>`,
  hot: `<path d="M16 2c2 6 9 9 9 17a9 9 0 0 1-18 0c0-4 2-6 4-8 0 3 1 4 2 5 2-4 1-9 3-14z" fill="#F2A497" ${L}/><path d="M16 17c1 3 4 4 4 7a4 4 0 0 1-8 0c0-3 3-4 4-7z" fill="#F6D27A" ${L}/>`, last: `<path d="M9 3h14v14H9zM7 17h18v5H7zM9 22v8M23 22v8" fill="#C79E74" ${L}/>` };
export const icon = k => `<svg class="gi" viewBox="0 0 32 32" aria-hidden="true">${ICON[k]}</svg>`;
