// 連線設定。這把是公開金鑰，放在網頁裡是正常的；資料由資料庫的權限規則保護。
export const URL_ = 'https://lkojnzprqqdmqhzzlqtb.supabase.co';
export const KEY = 'sb_publishable_nxikV7UaOTeemwN5T4TXRQ_rFx73PMc';
// 免費、不需要金鑰的外部服務：匯率、地點查詢、天氣預報、過去天氣、日本氣象警報和座標查市町村、地圖圖磚。要換服務只改這裡。
// gap：連續查地點時，每次至少隔多少毫秒（服務規定每秒最多一次）
export const EXT = { fx: 'https://open.er-api.com/v6/latest/', geo: 'https://nominatim.openstreetmap.org/search', wx: 'https://api.open-meteo.com/v1/forecast', past: 'https://archive-api.open-meteo.com/v1/archive', jma: 'https://www.jma.go.jp/bosai/amedas/', jmaw: 'https://www.jma.go.jp/bosai/', muni: 'https://mreversegeocoder.gsi.go.jp/reverse-geocoder/LonLatToAddress', tile: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', yt: 'https://www.youtube-nocookie.com/embed/', cam: 'https://i.ytimg.com/vi/', yta: 'https://www.googleapis.com/youtube/v3/', gap: 1100,
  ytk: 'AIzaSyCUQSLtPog-CwlFFHbcTXri_m_O4WhDgZA' };   // YouTube 官方查詢服務的金鑰（免費），用來查直播停了沒、找新的。只能從這個網站、只能查 YouTube 公開資料，所以可以放在網頁裡；空白就不自動找
// 牌桌遊戲（薯條三缺一）的位置。一定要跟這個 App 在同一個網站，才能開在裡面、把成績交回來
export const GAME = '/fries-poker/';
