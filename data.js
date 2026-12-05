// 文言（日・英）と釉薬のデータ。種類の名前と一言は clay.js の KINDS
window.POT_VERSION = 1
window.TAG = '#陶芸ろくろ遊戯'
window.SITE = 'https://tom3games.com/play/pottery-wheel/'
window.TIME = 60
window.TXT = {
  ja: {
    title: 'ろくろ工房', sub: '60秒で、ひとつ作る', start: 'はじめる', how: '遊び方', dex: '図鑑', again: 'もう一回',
    hint: '指でなぞって形を整える',
    howT: '遊び方',
    how1: '外から押す', how1s: 'ふちを指で押すと細くなる。上へなぞると、背が伸びる',
    how2: '中から広げる', how2s: '粘土の真ん中に触れて、外へなぞると広がる',
    how3: '穴をあける', how3s: '上の真ん中に触れて、下へなぞる。穴が深くなり、横へなぞると広がる',
    how4: '回す速さ', how4s: 'ボタンで3段。ゆっくりは細かく、速いと大きく動いてならされ、薄い所は外へ逃げる',
    howNote: '粘土の量は変わらない。細くすれば伸びて、広げれば低くなる。60秒で自由に作ってから、釉薬を選んで窯へ',
    done: 'できた', fireT: '釉薬をえらぶ', fireS: '焼き上がりは、窯のごきげん次第', fired: '焼き上がり',
    nameHolder: '作品の名前', nameDice: 'おまかせ',
    share: 'しゃしんと動画', shareX: 'Xに投稿', saveImg: '画像を保存', saveVid: '作業の動画を保存', noVid: 'この端末では動画を作れません', close: '閉じる',
    rank: ['並', '良', '秀', '名品'], rankL: ['ふつうの出来', 'なかなか良い', 'すばらしい', '名品'],
    youhen: '窯変', youhenS: '窯の中で、思いがけない色になった', fresh: '新',
    traits: { thin: '薄づくり', thick: '厚づくり', tall: '背高', squat: 'ずんぐり', wide: '口広' },
    dexT: '作品図鑑', dexKinds: '種類', dexGlaze: '釉薬', back: 'もどる', shareText: n => `「${n}」を作りました`,
    shareBody: (n, k, g) => `ろくろ工房で作った「${n}」（${k}・${g}）`,
    muteOn: '音を出す', muteOff: '音を消す', lang: 'EN', ready: 'じゅんび中', rotate: '回る速さ',
    names: ['月夜の', '朝焼けの', 'うっかり', '名もなき', 'ほぼ国宝の', '三日目の', '雨上がりの', 'たぶん', 'おばあちゃんの', '午後の', '偶然の', '静かな'],
  },
  en: {
    title: 'Wheel Studio', sub: 'One pot in 60 seconds', start: 'Start', how: 'How to play', dex: 'Dex', again: 'Again',
    hint: 'Drag your finger to shape the clay',
    howT: 'How to play',
    how1: 'Push from outside', how1s: 'Press the edge to thin it. Drag upward to stretch it taller',
    how2: 'Widen from inside', how2s: 'Touch the middle of the clay and drag outward',
    how3: 'Open the top', how3s: 'Touch the top center and drag down to dig. Drag sideways to widen the hole',
    how4: 'Wheel speed', how4s: 'Three speeds. Slow is precise. Fast moves more, smooths out, and thin walls flare outward',
    howNote: 'The amount of clay never changes. Thin it and it grows tall. Widen it and it gets low. Shape freely for 60 seconds, pick a glaze, and fire it',
    done: 'Done', fireT: 'Choose a glaze', fireS: 'The kiln has its own mood', fired: 'Fired',
    nameHolder: 'Name your piece', nameDice: 'Random',
    share: 'Photo and video', shareX: 'Post to X', saveImg: 'Save image', saveVid: 'Save making video', noVid: 'Video is not available on this device', close: 'Close',
    rank: ['Plain', 'Good', 'Fine', 'Master'], rankL: ['An ordinary piece', 'Quite good', 'Excellent', 'A masterpiece'],
    youhen: 'Kiln change', youhenS: 'The kiln turned it an unexpected color', fresh: 'NEW',
    traits: { thin: 'Thin-walled', thick: 'Thick-walled', tall: 'Tall', squat: 'Squat', wide: 'Wide mouth' },
    dexT: 'Pottery Dex', dexKinds: 'Kinds', dexGlaze: 'Glazes', back: 'Back', shareText: n => `I made "${n}"`,
    shareBody: (n, k, g) => `"${n}" (${k}, ${g}) made at Wheel Studio`,
    muteOn: 'Sound on', muteOff: 'Sound off', lang: '日本語', ready: 'Loading', rotate: 'Wheel speed',
    names: ['Moonlit ', 'Sunrise ', 'Oops ', 'Nameless ', 'Almost-national-treasure ', 'Day-three ', 'After-rain ', 'Probably a ', "Grandma's ", 'Afternoon ', 'Accidental ', 'Quiet '],
  },
}
// 釉薬。a=上の色、b=下の色、pat: plain/band(染付の帯)/speck(星)/drip(流れ)/rim(口の縁が別の色)
window.GLAZES = [
  { id: 'ame', ja: '飴釉', en: 'Amber', a: '#c9822f', b: '#7a3f14', rough: 0.22, metal: 0, pat: 'drip', c2: '#4e260c' },
  { id: 'seiji', ja: '青磁', en: 'Celadon', a: '#a9cdb9', b: '#6e9f8a', rough: 0.18, metal: 0, pat: 'plain' },
  { id: 'oribe', ja: '織部', en: 'Oribe green', a: '#e9e3cf', b: '#2f7040', rough: 0.2, metal: 0, pat: 'drip', c2: '#2f7040' },
  { id: 'kuro', ja: '黒釉', en: 'Black', a: '#26242a', b: '#141316', rough: 0.1, metal: 0.1, pat: 'plain' },
  { id: 'hagi', ja: '白萩', en: 'White Hagi', a: '#f0e8da', b: '#dccfb8', rough: 0.35, metal: 0, pat: 'plain' },
  { id: 'tesseki', ja: '鉄赤', en: 'Iron red', a: '#a53a22', b: '#5f1c10', rough: 0.2, metal: 0.05, pat: 'plain' },
  { id: 'shino', ja: '志野', en: 'Shino', a: '#f4eadb', b: '#e5a98a', rough: 0.4, metal: 0, pat: 'plain' },
  { id: 'tenmoku', ja: '天目', en: 'Tenmoku', a: '#2a1a12', b: '#5e3418', rough: 0.12, metal: 0.2, pat: 'rim', c2: '#b9772e' },
  { id: 'sometsuke', ja: '染付', en: 'Blue and white', a: '#f3f5f8', b: '#e5e9f0', rough: 0.12, metal: 0, pat: 'band', c2: '#2a478f' },
  { id: 'ruri', ja: '瑠璃', en: 'Lapis blue', a: '#2a4fa0', b: '#15296b', rough: 0.1, metal: 0.05, pat: 'plain' },
  { id: 'hoshi', ja: '窯変・星空', en: 'Starry night', a: '#1b2150', b: '#0b0e2a', rough: 0.1, metal: 0.4, pat: 'speck', c2: '#ffe9a8', rare: 1 },
  { id: 'kin', ja: '窯変・金彩', en: 'Gold', a: '#e2b84a', b: '#a8791c', rough: 0.15, metal: 0.95, pat: 'plain', rare: 1 },
  { id: 'niji', ja: '窯変・虹彩', en: 'Iridescent', a: '#3b3558', b: '#1e2b45', rough: 0.08, metal: 0.3, pat: 'plain', rare: 1, iri: 1 },
]
