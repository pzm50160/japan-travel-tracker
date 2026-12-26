// 固定的選項與預設內容（跟程式邏輯分開，要改內容改這裡）
export const CATS = ['餐飲', '超市', '交通', '住宿', '購物', '門票', '藥品', '其他'];
export const PAYS = ['現金', '信用卡', 'PayPay', 'Suica', 'iD'];
export const EMOJIS = ['😊', '😎', '🧑', '👩', '👦', '👧', '🧑‍💻', '👩‍🦱', '🧔', '👱', '🙋', '🎒'];
export const TRANSPORT = { 飛機: 'sky', 自駕: 'coral', 巴士: 'green', JR: 'yellow', 地下鐵: 'sky', 市電: 'green', 纜車: 'yellow', 計程車: 'yellow', 步行: 'paper', 專車: 'coral', 破冰船: 'sky', 導覽車: 'green' };
// 依當地貨幣給的預設內容；沒有的國家就是空的，使用者可以自己加
export const SPEAK = { JPY: 'ja-JP', KRW: 'ko-KR', THB: 'th-TH', CNY: 'zh-CN', HKD: 'zh-HK', USD: 'en-US', GBP: 'en-GB', AUD: 'en-AU', SGD: 'en-SG' };   // 會話卡用哪種語言唸；歐元區語言不只一種，所以不唸
export const PHRASES = { JPY: [
  { when: '飯店、餐廳、活動報到', jp: '予約しています。', zh: '我有預約。' }, { when: '計程車', jp: 'この住所までお願いします。', zh: '請載我到這個地址。' },
  { when: '結帳', jp: 'カードは使えますか？', zh: '可以刷卡嗎？' }, { when: '餐廳', jp: 'おすすめは何ですか？', zh: '有什麼推薦的？' },
  { when: '便利商店', jp: 'トイレを借りてもいいですか？', zh: '可以借用廁所嗎？' }, { when: '加油站', jp: 'レギュラー満タンでお願いします。', zh: '一般汽油，加滿。' },
  { when: '緊急', jp: '助けてください。', zh: '請幫幫我。' }, { when: '緊急', jp: '救急車を呼んでください。', zh: '請幫我叫救護車。' }] };
export const CONTACTS = { JPY: [{ n: '警察', num: '110', p: '車禍一定要報警，保險理賠需要事故證明', red: true }, { n: '救護車・消防', num: '119', p: '受傷、急病、火災', red: true }, { n: 'JNTO 訪日外國人熱線', num: '050-3816-2787', p: '24 小時，有中文' }] };

export const PACK_BASE = [
  { emoji:'🛂', name:'護照 / 身份證', cat:'證件', luggage:'carry' },
  { emoji:'🎫', name:'機票 / 訂房確認', cat:'證件', luggage:'carry' },
  { emoji:'💳', name:'信用卡 / 現金', cat:'證件', luggage:'carry' },
  { emoji:'🪪', name:'電子簽證', cat:'證件', luggage:'carry' },
  { emoji:'🚗', name:'國際駕照', cat:'證件', luggage:'carry' },
  { emoji:'📂', name:'護照影本 / 備用大頭照', cat:'證件', luggage:'carry' },
  { emoji:'📱', name:'手機 + 充電線', cat:'電子', luggage:'carry' },
  { emoji:'🔋', name:'行動電源', cat:'電子', luggage:'carry', note:'❌ 不可託運' },
  { emoji:'🔌', name:'充電頭（豆腐頭）', cat:'電子' },
  { emoji:'🎧', name:'耳機', cat:'電子' },
  { emoji:'📷', name:'相機 + 記憶卡', cat:'電子' },
  { emoji:'🔌', name:'萬用轉接頭', cat:'電子' },
  { emoji:'📌', name:'SIM 卡針', cat:'電子' },
  { emoji:'🤳', name:'自拍棒', cat:'電子' },
  { emoji:'📶', name:'Wi-Fi 分享器 / 上網卡', cat:'電子' },
  { emoji:'💻', name:'筆電', cat:'電子' },
  { emoji:'💊', name:'暈車藥', cat:'藥品' },
  { emoji:'💊', name:'止痛藥', cat:'藥品' },
  { emoji:'💊', name:'腸胃藥', cat:'藥品' },
  { emoji:'💊', name:'過敏藥', cat:'藥品' },
  { emoji:'💊', name:'感冒藥', cat:'藥品' },
  { emoji:'🩹', name:'OK繃 / 急救包', cat:'藥品' },
  { emoji:'🪥', name:'牙刷 + 牙膏', cat:'盥洗' },
  { emoji:'🧴', name:'洗髮精 / 沐浴乳', cat:'盥洗' },
  { emoji:'🧴', name:'洗面乳 / 卸妝', cat:'盥洗' },
  { emoji:'🪮', name:'梳子', cat:'盥洗' },
  { emoji:'🧻', name:'濕紙巾 / 衛生紙', cat:'盥洗' },
  { emoji:'🏖️', name:'毛巾', cat:'盥洗' },
  { emoji:'💄', name:'化妝水 / 乳液 / 護唇膏', cat:'盥洗' },
  { emoji:'👓', name:'隱形眼鏡 / 眼鏡', cat:'盥洗' },
  { emoji:'🦟', name:'防蚊液', cat:'盥洗' },
  { emoji:'🩸', name:'衛生棉（女性用品）', cat:'盥洗' },
  { emoji:'🪒', name:'刮鬍刀（男）', cat:'盥洗', luggage:'check', note:'⚠️ 建議託運' },
  { emoji:'🪞', name:'隨身鏡子', cat:'盥洗' },
  { emoji:'😷', name:'口罩', cat:'盥洗' },
  { emoji:'👙', name:'內衣褲（多帶幾件）', cat:'衣物' },
  { emoji:'🧦', name:'襪子', cat:'衣物' },
  { emoji:'😴', name:'睡衣', cat:'衣物' },
  { emoji:'🩴', name:'室內拖鞋', cat:'衣物' },
  { emoji:'👕', name:'日常衣物', cat:'衣物' },
  { emoji:'☂️', name:'摺疊傘', cat:'雜項' },
  { emoji:'🔒', name:'行李箱鎖', cat:'雜項', luggage:'check', note:'⚠️ 建議託運' },
  { emoji:'🛍️', name:'摺疊購物袋 / 塑膠袋', cat:'雜項' },
  { emoji:'🧴', name:'乾洗手 / 酒精噴瓶', cat:'雜項' },
  { emoji:'🍶', name:'水瓶 / 保溫瓶', cat:'雜項' },
  { emoji:'✏️', name:'筆', cat:'雜項' },
  { emoji:'⚖️', name:'行李秤', cat:'雜項' },
  { emoji:'🥢', name:'環保餐具', cat:'雜項' },
  { emoji:'🛍️', name:'透明夾鏈袋（隨身液體）', cat:'雜項', note:'✈️ 過安檢必備' },
];
export const PACK_COLD = [
  { emoji:'🧥', name:'羽絨外套 / 厚大衣', cat:'禦寒衣物' },
  { emoji:'🧣', name:'圍巾', cat:'禦寒衣物' },
  { emoji:'🧤', name:'手套', cat:'禦寒衣物' },
  { emoji:'🎩', name:'毛帽', cat:'禦寒衣物' },
  { emoji:'🩱', name:'保暖內衣褲', cat:'禦寒衣物' },
  { emoji:'🔥', name:'暖暖包', cat:'禦寒衣物' },
  { emoji:'👞', name:'保暖防滑鞋', cat:'禦寒衣物' },
  { emoji:'🧴', name:'護唇膏 / 護手霜', cat:'禦寒衣物' },
  { emoji:'🧴', name:'護手霜 / 身體乳液', cat:'禦寒衣物' },
];
export const PACK_COOL = [
  { emoji:'🧥', name:'薄外套 / 風衣', cat:'涼爽衣物' },
  { emoji:'👕', name:'長袖衣物', cat:'涼爽衣物' },
  { emoji:'👖', name:'長褲', cat:'涼爽衣物' },
];
export const PACK_WARM = [
  { emoji:'🧴', name:'防曬乳 SPF30+', cat:'防曬配件' },
  { emoji:'🕶️', name:'太陽眼鏡', cat:'防曬配件' },
  { emoji:'🧢', name:'遮陽帽', cat:'防曬配件' },
  { emoji:'👕', name:'短袖衣物', cat:'防曬配件' },
  { emoji:'🧥', name:'薄外套（室內冷氣用）', cat:'防曬配件' },
];
export const PACK_HOT = [
  { emoji:'🧴', name:'防曬乳 SPF50+（多帶幾罐）', cat:'防曬配件' },
  { emoji:'🕶️', name:'太陽眼鏡', cat:'防曬配件' },
  { emoji:'🧢', name:'大帽簷遮陽帽', cat:'防曬配件' },
  { emoji:'👕', name:'排汗短袖 / 短褲', cat:'防曬配件' },
  { emoji:'👡', name:'涼鞋', cat:'防曬配件' },
  { emoji:'👟', name:'透氣運動鞋', cat:'防曬配件' },
  { emoji:'💧', name:'保濕噴霧', cat:'防曬配件' },
  { emoji:'🧻', name:'涼感濕紙巾', cat:'防曬配件' },
  { emoji:'🧴', name:'薄外套（室內冷氣用）', cat:'防曬配件' },
];
export const PACK_WATER = [
  { emoji:'🩱', name:'泳裝', cat:'玩水裝備' },
  { emoji:'🥽', name:'泳鏡', cat:'玩水裝備' },
  { emoji:'🌊', name:'防水袋', cat:'玩水裝備' },
  { emoji:'📱', name:'防水手機殼', cat:'玩水裝備' },
  { emoji:'🩴', name:'水上活動拖鞋', cat:'玩水裝備' },
  { emoji:'🧴', name:'防水防曬乳', cat:'玩水裝備' },
  { emoji:'🏄', name:'快乾毛巾', cat:'玩水裝備' },
  { emoji:'🤿', name:'浮潛裝備（視行程）', cat:'玩水裝備' },
];
// 幣別對應的國家代碼（國際標準），查地點時縮小範圍用；歐元跨很多國家，所以不列
// 找當地直播時搭配的字，用當地語言才找得到
export const LIVE = { JPY: 'ライブカメラ', KRW: '실시간 카메라', TWD: '即時影像', CNY: '实时监控', HKD: '即時影像' };
export const COUNTRY = { JPY: 'jp', KRW: 'kr', THB: 'th', CNY: 'cn', HKD: 'hk', SGD: 'sg', USD: 'us', GBP: 'gb', AUD: 'au', TWD: 'tw' };
// 說一句話記帳：看到哪些字就猜哪個分類。由上往下找，先符合的先用
export const SAY_CATS = [
  ['餐飲', /早餐|午餐|晚餐|宵夜|早午餐|下午茶|便當|吃到飽/], ['超市', /超市|便利商店|零食|日用品|全家|7-?11|LAWSON|羅森|唐吉/i],
  ['住宿', /住宿|飯店|旅館|民宿|酒店|旅店|hotel/i], ['門票', /門票|入場|水族館|博物館|美術館|動物園|樂園|展覽|體驗|導覽|破冰船|遊船|滑雪|溫泉|泡湯|監獄|表演/],
  ['交通', /車票|計程車|公車|巴士|電車|地鐵|捷運|高鐵|新幹線|機票|租車|加油|油錢|停車|過路費|高速|纜車|渡輪|船票|JR|taxi|uber|交通/i],
  ['藥品', /感冒藥|止痛|胃藥|腸胃藥|暈車藥|藥水|OK繃|貼布|買藥|藥局|醫院|看醫生/], ['購物', /藥妝|伴手禮|紀念品|衣服|外套|鞋|帽|手套|包包|扭蛋|玩具|公仔|明信片|禮物|免稅|購物|電器|化妝品/],
  ['餐飲', /拉麵|麵|飯|丼|壽司|生魚片|燒肉|火鍋|鍋|牛|豬|雞|魚|蟹|蝦|牡蠣|湯|咖哩|漢堡|薯條|沙拉|麵包|蛋糕|甜點|點心|冰|咖啡|茶|飲料|果汁|牛奶|可樂|水|酒|食|餐|居酒屋|烏龍|串|三明治|包子|餃|粥/], ['門票', /票/]];
// 祕密任務的題目。第二格：cold 冬天才會抽到、car 有開車的旅程才會抽到
export const MISSIONS = [['讓別人主動請你喝一杯熱飲'], ['拍到一隻動物，貓狗鳥都算'], ['用當地語言跟店員說謝謝，還讓對方笑出來'], ['學會一句新的當地語言，教給所有旅伴'], ['找到一個從沒看過的飲料，喝完它'], ['偷拍旅伴吃東西最投入的一張臉'], ['讓全車或全桌的人同時笑出來'], ['找到一個跟旅伴長得很像的東西，拍下來'], ['整天不說「好累」，說了就失敗'], ['幫每位旅伴各拍一張好看的獨照'], ['收集三種不同的收據顏色'], ['找到一台很特別的販賣機'], ['讓旅伴答應你一個小小的要求'], ['吃一樣你平常絕對不會點的東西'], ['跟一個大型招牌或人偶擺一樣的姿勢合照'], ['找到今天看過最可愛的東西'], ['默默幫旅伴提一次東西，不要說是任務'], ['在超商找出一款期間限定的點心'], ['說一個關於這個地方的小知識，讓大家說「真的嗎」'], ['拍到一張完全沒有人的風景照'], ['讓旅伴唱出一句歌'], ['找到一個數字跟今天日期一樣的東西'], ['晚餐前，問每位旅伴今天最喜歡哪一刻'], ['在大家不知道的時候，拍一張所有旅伴都在的照片'], ['做一個迷你雪人，至少要有眼睛', 'cold'], ['在乾淨的雪地上寫下所有旅伴的名字', 'cold'], ['拍到自己呼出的白煙', 'cold'], ['找到一根比手掌還長的冰柱，站遠一點拍', 'cold'], ['讓旅伴的帽子上積到雪，再拍下來', 'cold'], ['說出三種不同的雪', 'cold'], ['幫駕駛準備一樣提神的東西', 'car'], ['選一首歌，讓全車的人都說好聽', 'car'], ['在休息站找到最奇怪的伴手禮', 'car'], ['沿路數到十輛同一種顏色的車', 'car']];
