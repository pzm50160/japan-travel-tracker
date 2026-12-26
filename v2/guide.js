// 教學：入境卡、海關申報單怎麼寫，四家退稅公司怎麼辦。只有內容和計算，不碰畫面與網路。
import { stayOf, addDay, diffDay } from './core.js';
/* 日本官方表格與各退稅公司的規定，2026/12/26 查證，出發前要再查一次。期限只寫在 refund.js 的 FIRMS，這裡不要再寫一次。
   入境卡：法務省令別記第六號樣式；第四題依 2026/10/29 公布的修正案，預定 2027/1 施行
   海關申報單：海關樣式 C 第 5360-E 號（繁體中文版） */
const LAW = '2027-01-01';
export const LINKS = { vjw: 'https://services.digital.go.jp/visit-japan-web/', customs: 'https://www.customs.go.jp/kaisei/youshiki/form_C/C5360-E.pdf' };
// 從旅程帶入：飛進日本那一班、那天住哪裡、待幾天（入境和離境當天都算；日期填錯算不出來就是 0）
export function arrive(T) {
  const f = T.flights[0], date = f?.date || T.start, out = T.flights.length > 1 && T.flights.at(-1).date || T.end;
  const h = [stayOf(T, date), ...T.hotels].map(h => h && T.spots[h.spot]).find(Boolean);
  return { no: f?.no || '', from: f?.from || '', date, days: Math.max(0, diffDay(date, out) + 1), hotel: h ? { name: h.name || '', addr: h.addr || '', tel: h.tel || '' } : null };
}
// 前一天和入境當天在首頁提醒
export const soon = (T, today) => { const d = arrive(T).date; return T.cur === 'JPY' && (today === d || today === addDay(d, -1)); };
const ASKS = [
  { t: '有沒有被日本強制遣返過，或被拒絕入境過？', yes: false },
  { t: '有沒有在任何國家被判有罪過？', yes: false },
  { t: '身上有沒有管制藥物、槍、刀劍、火藥？', yes: false },
  { t: '願不願意遵守日本的法令？', yes: true, from: LAW }
];
export const asks = date => ASKS.filter(q => !q.from || date >= q.from);
export const CUSTOMS = [
  { t: '毒品、槍砲、爆裂物等禁止帶入的東西' },
  { t: '肉類製品、蔬菜、水果、動植物', tip: '肉鬆、肉乾、香腸、有肉的泡麵、新鮮水果都算。出門前就別放進行李；真的帶了，要勾「是」並拿去檢疫櫃檯。' },
  { t: '金條或金製品' },
  { t: '超過免稅範圍的東西', tip: '每人酒 3 瓶、菸 200 支、其他東西合計 20 萬日圓以內，都不算超過。' },
  { t: '要賣的貨物、商品樣本' },
  { t: '別人託你帶的東西', tip: '幫朋友帶的行李箱或包裹也算。' },
  { t: '現金等超過 100 萬日圓，或貴金屬超過 1 公斤' },
  { t: '另外寄到日本的行李' }
];
export const limit = f => f.shop ? '買的當天，離開店之前就要辦完' : f.left ? `離開日本後 ${f.left} 天內要選好退到哪裡` : `買完 ${f.days} 天內要登錄`;
export const HOW = {
  jtr: { url: 'https://j-taxrefund.com/', steps: [
    ['出發前', ['不用先辦。它要查得到你買過的紀錄，才驗得過護照，在台灣先驗會失敗。']],
    ['在店裡', ['拿出護照，說要退稅。', 'QR 碼印在收據上，或由店員給你，收好或拍照。']],
    ['買完之後', ['等 5 到 10 分鐘再掃 QR 碼，選「首次使用的使用者」。', '填信箱收驗證碼。密碼要 12 到 32 個字，大小寫英文和數字都要有。', '用手機拍護照的照片頁，核對後選退到哪裡。', '之後在同一家公司的店買東西，會自動連到你的帳號，不用重辦。']],
    ['拿錢', ['退到信用卡最簡單。Visa 卡退不到 2,000 日圓，會多扣 0.7 美元。', '有些店可以在機場領現金，會扣手續費。']]
  ], stuck: '護照驗證失敗，多半是購買紀錄還沒傳到，或這本護照已經有別的帳號。一本護照只能有一個帳號，請用原來的登入。' },
  jpr: { url: 'https://jprefund.com/', steps: [
    ['出發前', ['可以先註冊：信箱、護照、聯絡方式、退到哪裡。', '護照要是買東西那個人的，退款帳戶的名字也要和護照一樣。']],
    ['在店裡', ['拿出護照，說要退稅。', '店員會給 QR 碼或 20 位數的交易編號，先拍照存起來。']],
    ['買完之後', ['登入網站，登記這筆購買。三種方法選一種：掃 QR 碼、輸入 20 位數編號，或輸入購買日和含稅合計。']],
    ['拿錢', ['會退到你選的地方，進度在網站上看。', '想在機場領現金，出境前就要先選「Cash at Airport」。']]
  ], stuck: '收據和交易編號留到錢收到為止。' },
  pie: { url: 'https://pievat.com/tourists/japan', steps: [
    ['出發前', ['先裝「PIE VAT」App 並註冊。裝不起來也可以用網頁辦。']],
    ['在店裡', ['護照要帶正本，照片和影本不行。', '店員給 6 位數代碼，輸入 App 或網頁，照畫面送出收據和護照資料。', '看到申請完成再離開。', '在購物中心，當天帶收據、護照、商品和手機去退稅櫃檯辦。同一個商場的合作店可以加起來算門檻。']],
    ['買完之後', ['不用再登錄，回國那天刷護照就好。']],
    ['拿錢', ['海關確認後，在 App 裡按提領，錢不會自己進來。', '可以退到信用卡、銀行或 PayPal。官方說最近提領會比較慢。']]
  ], stuck: '沒有在店裡辦的，到機場也不能補。' },
  gb: { url: 'https://www.globalblue.com/en/shoppers/how-to-shop-tax-free/destinations/japan', steps: [
    ['出發前', ['先裝 Global Blue 的「Shop Tax Free」App，加好信用卡。']],
    ['在店裡', ['拿出護照，說要退稅，收好說明單。']],
    ['買完之後', ['掃說明單上的 QR 碼，把這筆加進 App，選退到信用卡。']],
    ['拿錢', ['海關確認後退到你選的卡。', '也可以在機場或市區的退稅櫃檯領現金，會扣手續費。']]
  ], stuck: '期限內沒選，會改寄一張虛擬預付卡到信箱，還會扣手續費。' }
};
