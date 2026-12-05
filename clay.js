// 粘土のモデル（回転体の断面）と、できあがりの判定。DOM にも three にも触らない（node で試験できる）
// 断面: N 段。段 i の高さは H*i/(N-1)。R は外の半径、Ri は中の半径（器の穴）。f は穴の底の高さの割合
// 体積は保存する: 細くすれば背が伸び、広げれば低くなる
export const N = 56
export const R0 = 1.0, H0 = 1.6, RMAX = 2.0, HMAX = 3.6, HMIN = 0.3, MINR = 0.12, WALL = 0.07, FLOOR = 0.12
const T = i => i / (N - 1)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
// ろくろの速さ（3段）。gain=指への追いつきの速さ、sig=指の効く段の幅、smooth=ならされる速さ、flare=薄い所が外へ逃げる速さ、omega=回る速さ（回/秒）
export const SPEED = [
  { gain: 0.55, sig: 1.5, smooth: 0.6, flare: 0, omega: 0.7 },
  { gain: 1.1, sig: 2.6, smooth: 2.4, flare: 0.02, omega: 1.6 },
  { gain: 2.4, sig: 4.2, smooth: 6, flare: 0.09, omega: 3.2 },
]

export function newClay() {
  const c = { R: new Float32Array(N).fill(R0), Ri: new Float32Array(N), f: 1, open: false, H: H0, v0: 0, moved: 0 }
  c.v0 = areaSum(c)
  return c
}
export function copyClay(c) { return { R: Float32Array.from(c.R), Ri: Float32Array.from(c.Ri), f: c.f, open: c.open, H: c.H, v0: c.v0, moved: c.moved } }
const cav = (c, i) => c.open && T(i) > c.f
function areaSum(c) {
  let s = 0
  for (let i = 0; i < N; i++) { const r = c.R[i], q = cav(c, i) ? c.Ri[i] : 0; s += r * r - q * q }
  return s * Math.PI
}
const rowOf = (c, fy) => fy / c.H * (N - 1)
const wgt = (i, rf, sig) => { const x = (i - rf) / sig; return Math.exp(-x * x / 2) }

// 触り始めの場所で操作を決める: open=上の真ん中から穴をあける・widen=中から外へ広げる・push=外から押す（なぞって引き上げる）
export function startMode(c, fx, fy) {
  const d = Math.abs(fx), rt = c.R[N - 1]
  if (fy > c.H * 0.88 - 0.05 && d < rt * 0.8 && (!c.open || d < c.Ri[N - 1] + 0.2)) return 'open'
  const i = clamp(Math.round(rowOf(c, fy)), 0, N - 1)
  if (d < c.R[i] * 0.75) return 'widen'
  return 'push'
}

// 指が (fx, fy) にある間、dt 秒ぶん粘土を動かす。fx は軸からの横の距離、fy は台からの高さ
export function apply(c, mode, fx, fy, dt, sp) {
  const S = SPEED[sp], d = Math.abs(fx), rf = rowOf(c, fy), k = 1 - Math.exp(-S.gain * 9 * dt)
  if (fy < -0.4 || fy > c.H + 1.2) return
  if (mode === 'open') {
    if (!c.open) { c.open = true; c.f = 1; c.Ri.fill(0.03) }
    const ft = Math.max(fy / c.H, FLOOR / c.H)
    if (ft < c.f) c.f += (ft - c.f) * k
    const want = Math.max(0.22, d)
    for (let i = 0; i < N; i++) {
      if (!cav(c, i)) continue
      const tg = Math.min(c.R[i] - WALL, want)
      if (c.Ri[i] < tg) c.Ri[i] += (tg - c.Ri[i]) * k * 0.7
    }
    c.moved += dt
    return
  }
  const lo = Math.max(0, Math.floor(rf - S.sig * 3)), hi = Math.min(N - 1, Math.ceil(rf + S.sig * 3))
  for (let i = lo; i <= hi; i++) {
    const w = wgt(i, rf, S.sig)
    if (w < 0.03) continue
    const r = c.R[i], isCav = cav(c, i)
    if (mode === 'push') {
      if (d >= r) continue
      let nr = Math.max(MINR, r - (r - d) * w * k)
      const dl = r - nr
      if (isCav) { c.Ri[i] = Math.max(0.03, c.Ri[i] - dl * 0.9); nr = Math.max(nr, c.Ri[i] + WALL) }
      c.R[i] = nr; c.moved += dl
    } else {
      if (d <= r) continue
      const nr = Math.min(RMAX, r + (d - r) * w * k), dl = nr - r
      c.R[i] = nr; if (isCav) c.Ri[i] = Math.min(nr - WALL, c.Ri[i] + dl * 0.9); c.moved += dl
    }
  }
}

// 毎フレーム: ならし・薄い所の広がり・体積の保存（背の伸び縮み）
export function step(c, dt, sp) {
  const S = SPEED[sp], s = 1 - Math.exp(-S.smooth * dt)
  const a = Float32Array.from(c.R)
  for (let i = 0; i < N; i++) { const l = a[Math.max(0, i - 1)], r = a[Math.min(N - 1, i + 1)]; c.R[i] += ((l + r) / 2 - a[i]) * s }
  if (c.open) {
    const b = Float32Array.from(c.Ri)
    for (let i = 0; i < N; i++) {
      if (!cav(c, i)) continue
      const l = cav(c, i - 1) ? b[i - 1] : b[i], r = i < N - 1 ? b[i + 1] : b[i]
      c.Ri[i] += ((l + r) / 2 - b[i]) * s
    }
    if (S.flare > 0) for (let i = 0; i < N; i++) {
      if (!cav(c, i)) continue
      const w = c.R[i] - c.Ri[i]
      if (w < 0.2) { const g = S.flare * dt * (0.2 - w) / 0.2 * T(i); c.R[i] += g; c.Ri[i] += g }
    }
  }
  for (let i = 0; i < N; i++) {
    c.R[i] = clamp(c.R[i], MINR, RMAX)
    if (cav(c, i)) { c.Ri[i] = clamp(c.Ri[i], 0.03, c.R[i] - WALL); if (c.R[i] - c.Ri[i] < WALL) c.R[i] = c.Ri[i] + WALL } else if (c.open) c.Ri[i] = Math.min(c.Ri[i], c.R[i] - WALL)
  }
  if (c.open) c.f = Math.max(c.f, FLOOR / c.H)
  c.H += (targetH(c) - c.H) * (1 - Math.exp(-10 * dt))
}
// v0 = 初期の面積合計（N 段 × π R0²）。ht = H0 * v0 / 今の面積合計
export function targetH(c) { return clamp(H0 * c.v0 / areaSum(c), HMIN, HMAX) }

// ---------- 形の測定 ----------
function peaks(R, P) {
  const n = R.length, out = []
  for (let i = 0; i < n; i++) {
    if (i > 0 && R[i - 1] >= R[i] - 1e-4) continue
    let j = i; while (j < n - 1 && Math.abs(R[j + 1] - R[i]) < 1e-4) j++
    if (j < n - 1 && R[j + 1] > R[i]) continue
    // 左右それぞれ、自分より高い所に着くまでの一番低い値
    let lm = R[i], hitL = i === 0, k = i - 1
    for (; k >= 0; k--) { if (R[k] > R[i] + 1e-4) { hitL = true; break } lm = Math.min(lm, R[k]) }
    let rm = R[i], hitR = j === n - 1, m = j + 1
    for (; m < n; m++) { if (R[m] > R[i] + 1e-4) { hitR = true; break } rm = Math.min(rm, R[m]) }
    const sides = []
    if (i > 0) sides.push(lm); if (j < n - 1) sides.push(rm)
    if (!sides.length) continue
    const prom = R[i] - Math.max(...sides)
    if (prom >= P) out.push({ i: Math.round((i + j) / 2), v: R[i] })
    i = j
  }
  return out
}
export function measure(c) {
  const R = Array.from(c.R), H = c.H
  const Rmax = Math.max(...R), D = Rmax * 2, ar = H / D
  const avg = (a, b) => { let s = 0; for (let i = a; i <= b; i++) s += R[i]; return s / (b - a + 1) }
  const topR = avg(N - 3, N - 1), footR = avg(0, 2)
  const depth = c.open ? 1 - c.f : 0
  const vessel = c.open && depth > 0.3 && c.Ri[N - 1] > 0.06
  const mouth = vessel ? c.Ri[N - 1] : 0
  let neckR = 9, neckT = 0
  for (let i = Math.round(0.45 * (N - 1)); i <= Math.round(0.97 * (N - 1)); i++) if (R[i] < neckR) { neckR = R[i]; neckT = T(i) }
  let bellyT = 0; for (let i = 0; i < N; i++) if (R[i] >= Rmax - 1e-4) { bellyT = T(i); break }
  const pk = peaks(R, 0.1 * Math.max(1, Rmax))
  let waist = 9
  if (pk.length >= 2) for (let i = pk[0].i; i <= pk[pk.length - 1].i; i++) waist = Math.min(waist, R[i])
  let midMin = 9; for (let i = Math.round(0.3 * (N - 1)); i <= Math.round(0.7 * (N - 1)); i++) midMin = Math.min(midMin, R[i])
  const mean = R.reduce((a, b) => a + b, 0) / N, sd = Math.sqrt(R.reduce((a, b) => a + (b - mean) ** 2, 0) / N) / mean
  let sd2 = 0; for (let i = 1; i < N - 1; i++) sd2 += Math.abs(R[i - 1] - 2 * R[i] + R[i + 1]); sd2 /= N
  let wSum = 0, wN = 0, wMin = 9, wSq = 0
  if (vessel) for (let i = 0; i < N; i++) if (cav(c, i)) { const w = R[i] - c.Ri[i]; wSum += w; wSq += w * w; wN++; wMin = Math.min(wMin, w) }
  const wallAvg = wN ? wSum / wN : 0, wallSd = wN ? Math.sqrt(Math.max(0, wSq / wN - wallAvg ** 2)) / wallAvg : 0
  return { H, Rmax, D, ar, topR, footR, depth, vessel, mouth, neckR, neckT, bellyT, pk, waist, midMin, sd, sd2, wallAvg, wallSd, wMin, moved: c.moved }
}

// ---------- 種類（図鑑）----------
// r: まれさ 1〜3。v: 器か置物か
export const KINDS = [
  { id: 'nendo', v: 0, r: 1, ja: '粘土のまま', en: 'Plain clay', jl: 'ろくろに乗せただけ。これはこれで、完成', el: 'Just sat on the wheel. Technically finished.' },
  { id: 'pesha', v: 0, r: 1, ja: 'ぺしゃんこ', en: 'Pancake', jl: '押しすぎた。のばし棒いらず', el: 'Pressed too hard. No rolling pin needed.' },
  { id: 'ufo', v: 0, r: 3, ja: 'UFO', en: 'UFO', jl: '薄くて広い。窯の中から飛び立つかもしれない', el: 'Thin and wide. It may fly out of the kiln.' },
  { id: 'manju', v: 0, r: 1, ja: 'おまんじゅう', en: 'Steamed bun', jl: 'ふっくら。食べられない', el: 'Plump. Not edible.' },
  { id: 'kagami', v: 0, r: 2, ja: '鏡餅', en: 'Kagami mochi', jl: '正月の置物。みかんは自分で乗せる', el: 'New Year decoration. Add your own orange.' },
  { id: 'yukidaruma', v: 0, r: 2, ja: '雪だるま', en: 'Snowman', jl: '窯に入れて大丈夫だったのか', el: 'Surprised it survived the kiln.' },
  { id: 'hyotan', v: 0, r: 2, ja: 'ひょうたん', en: 'Gourd', jl: 'くびれが決め手。縁起がいい', el: 'The waist makes it. Lucky shape.' },
  { id: 'kokeshi', v: 0, r: 2, ja: 'こけし', en: 'Kokeshi doll', jl: '顔は描いていない。想像でどうぞ', el: 'No face painted. Use your imagination.' },
  { id: 'dango', v: 0, r: 3, ja: 'だんご三兄弟', en: 'Three dumplings', jl: 'こぶが3つ。串は付いていない', el: 'Three bulges. No skewer.' },
  { id: 'kinoko', v: 0, r: 2, ja: 'キノコ', en: 'Mushroom', jl: '傘が大きい。毒はない', el: 'Big cap. Not poisonous.' },
  { id: 'tsuzumi', v: 0, r: 2, ja: '鼓', en: 'Hand drum', jl: '真ん中が細い。叩くと割れる', el: 'Narrow waist. Do not hit it.' },
  { id: 'taiko', v: 0, r: 1, ja: '太鼓', en: 'Drum', jl: 'ずんぐりした円柱。皮は張っていない', el: 'Stout cylinder. No drumhead.' },
  { id: 'hashira', v: 0, r: 2, ja: 'のっぽの柱', en: 'Tall pillar', jl: '背が高い。倒れずに焼けたのは奇跡', el: 'Very tall. A miracle it did not fall.' },
  { id: 'chuu', v: 0, r: 1, ja: '粘土の柱', en: 'Clay pillar', jl: 'まっすぐ。きれいにまっすぐ', el: 'Straight. Nicely straight.' },
  { id: 'tamago', v: 0, r: 1, ja: 'たまご', en: 'Egg', jl: 'まるい。何も生まれない', el: 'Round. Nothing will hatch.' },
  { id: 'koma', v: 0, r: 2, ja: '独楽', en: 'Spinning top', jl: '足元が細い。回すなら台の上で', el: 'Narrow foot. Spin it on the wheel.' },
  { id: 'trophy', v: 0, r: 2, ja: 'トロフィー', en: 'Trophy', jl: '優勝。何の優勝かは自分で決める', el: 'First prize. You decide for what.' },
  { id: 'rocket', v: 0, r: 3, ja: 'ロケット', en: 'Rocket', jl: '先がとがって背が高い。発射台はろくろ', el: 'Pointed and tall. The wheel is the launch pad.' },
  { id: 'boushi', v: 0, r: 1, ja: 'とんがり帽子', en: 'Pointy hat', jl: '魔女の帽子ではない。たぶん', el: 'Not a witch hat. Probably.' },
  { id: 'gunya', v: 0, r: 2, ja: 'ぐにゃぐにゃ', en: 'Wobbly lump', jl: 'こぶだらけ。味があるとも言う', el: 'Lumpy. Some call it character.' },
  { id: 'nazo', v: 0, r: 3, ja: '謎の置物', en: 'Mystery figure', jl: '何かはわからない。わからないのが良い', el: 'Nobody knows what it is. That is its charm.' },
  { id: 'mamezara', v: 1, r: 1, ja: '豆皿', en: 'Tiny plate', jl: '醤油をちょっと入れる大きさ', el: 'Just right for a dab of soy sauce.' },
  { id: 'sara', v: 1, r: 1, ja: '皿', en: 'Plate', jl: '平たくて、ちょうどいい', el: 'Flat, and just right.' },
  { id: 'ozara', v: 1, r: 2, ja: '大皿', en: 'Platter', jl: '広い。唐揚げが山盛りになる', el: 'Wide. Fits a mountain of fried chicken.' },
  { id: 'hachi', v: 1, r: 1, ja: '鉢', en: 'Bowl', jl: '何でも入る。サラダでも、金魚でも', el: 'Fits anything. Salad, or a goldfish.' },
  { id: 'oobachi', v: 1, r: 2, ja: '大鉢', en: 'Big bowl', jl: 'でかい。家族の分がまとめて入る', el: 'Huge. The whole family fits.' },
  { id: 'donburi', v: 1, r: 1, ja: 'どんぶり', en: 'Rice bowl', jl: 'かつ丼の気配がする', el: 'It smells faintly of katsudon.' },
  { id: 'chawan', v: 1, r: 1, ja: '茶碗', en: 'Tea bowl', jl: '手のひらに収まる。毎日使う形', el: 'Fits in your palm. An everyday shape.' },
  { id: 'yunomi', v: 1, r: 1, ja: '湯のみ', en: 'Teacup', jl: 'お茶がおいしい形', el: 'A shape that makes tea taste better.' },
  { id: 'guinomi', v: 1, r: 2, ja: 'ぐい呑み', en: 'Sake cup', jl: '小さくて渋い。昼から使いたくなる', el: 'Small and refined. Tempting at noon.' },
  { id: 'mug', v: 1, r: 1, ja: '取っ手のないマグ', en: 'Handleless mug', jl: '熱いうちは持てない', el: 'You cannot hold it while it is hot.' },
  { id: 'bucket', v: 1, r: 2, ja: 'バケツ', en: 'Bucket', jl: '陶器のバケツ。重い', el: 'A ceramic bucket. Heavy.' },
  { id: 'penstand', v: 1, r: 1, ja: 'ペン立て', en: 'Pen holder', jl: '机の上が少しだけ片づく', el: 'Tidies the desk a little.' },
  { id: 'ippon', v: 1, r: 2, ja: '一輪挿し', en: 'Bud vase', jl: '花は1本。それで足りる', el: 'One flower. That is enough.' },
  { id: 'kabin', v: 1, r: 1, ja: '花瓶', en: 'Vase', jl: '花が似合う。花がなくても似合う', el: 'Suits flowers. Suits an empty room too.' },
  { id: 'tsubo', v: 1, r: 1, ja: '壺', en: 'Jar', jl: '何を入れるかは、これから決める', el: 'What goes inside is decided later.' },
  { id: 'tokkuri', v: 1, r: 2, ja: 'とっくり', en: 'Sake flask', jl: '首が細い。注ぐ手に気をつけて', el: 'Narrow neck. Pour with care.' },
  { id: 'trumpet', v: 1, r: 2, ja: 'ラッパ花瓶', en: 'Trumpet vase', jl: '口が大きく開いた。吹いても鳴らない', el: 'Wide open mouth. It will not play.' },
  { id: 'ueki', v: 1, r: 1, ja: '植木鉢', en: 'Flowerpot', jl: '底に穴はない。水のやりすぎに注意', el: 'No drain hole. Careful with the water.' },
  { id: 'tongari', v: 1, r: 2, ja: 'とんがり壺', en: 'Pointed jar', jl: '底が広く、口がすぼまる', el: 'Wide base, narrowing mouth.' },
  { id: 'hyotsubo', v: 1, r: 3, ja: 'ひょうたん壺', en: 'Gourd jar', jl: 'くびれのある壺。名工の技', el: 'A jar with a waist. Master work.' },
  { id: 'sunadokei', v: 1, r: 3, ja: '砂時計の器', en: 'Hourglass vessel', jl: '真ん中が細い。何の時間が落ちるのか', el: 'Narrow in the middle. Whose time is falling?' },
  { id: 'nazoutsuwa', v: 1, r: 2, ja: '謎の器', en: 'Mystery vessel', jl: '器のようで、器でないかもしれない', el: 'Looks like a vessel. Maybe it is not.' },
]
const KI = Object.fromEntries(KINDS.map(k => [k.id, k]))
export const kindOf = id => KI[id]

export function classify(c) {
  const m = measure(c), { H, Rmax, D, ar, topR, footR, mouth, neckR, neckT, bellyT, pk, waist, midMin } = m
  let id
  const flat = topR / footR
  const first = pk.length ? pk[0] : null, lastPk = pk.length ? pk[pk.length - 1] : null
  if (m.vessel) {
    const gap = pk.length >= 2 ? (lastPk.i - first.i) / (N - 1) : 0
    const two = pk.length >= 2 && waist < 0.62 * Math.min(first.v, lastPk.v) && gap > 0.3 && ar > 0.8
    const cupLike = ar >= 0.78 && ar <= 1.6 && flat > 0.8 && flat < 1.3
    if (ar < 0.28 && D >= 1.4) id = D >= 3.4 ? 'ozara' : D < 2.0 ? 'mamezara' : 'sara'
    else if (two) id = (first.i / (N - 1) < 0.15 && lastPk.i / (N - 1) > 0.85) ? 'sunadokei' : 'hyotsubo'
    else if (midMin < 0.5 * Math.min(footR, topR) && ar > 0.8) id = 'sunadokei'
    else if (neckR < 0.58 * Rmax && neckT > 0.5 && bellyT < 0.65 && bellyT > 0.12) id = ar > 2.2 && Rmax < 0.95 ? 'ippon' : ar > 1.5 ? 'kabin' : (ar >= 1.0 && mouth < 0.3) ? 'tokkuri' : 'tsubo'
    else if (flat > 1.35 && topR >= 0.9 * Rmax && ar >= 0.9) id = (ar > 1.1 && Rmax < 1.3) ? 'trumpet' : 'ueki'
    else if (flat > 1.35 && topR >= 0.9 * Rmax && ar >= 0.5) id = 'ueki'
    else if (topR < 0.62 * footR && ar > 0.7) id = 'tongari'
    else if (ar > 2.4 && Rmax < 0.85) id = 'ippon'
    else if (flat > 0.72 && flat < 1.3 && ar > 1.45) id = Rmax >= 0.75 ? 'penstand' : 'ippon'
    else if (D < 1.7 && H < 1.1 && ar >= 0.5) id = 'guinomi'
    else if (cupLike) id = D <= 2.0 ? 'yunomi' : D < 2.6 ? 'mug' : 'bucket'
    else if (ar < 0.9) id = footR < 0.75 * Rmax && topR >= 0.8 * Rmax ? (D < 2.8 ? 'chawan' : 'donburi') : D >= 3.0 ? 'oobachi' : D < 2.2 ? 'chawan' : 'hachi'
    else if (ar >= 0.9 && ar < 1.6 && bellyT < 0.65) id = 'tsubo'
    else id = 'nazoutsuwa'
  } else {
    const gnarly = pk.length >= 4
    const top = lastPk, bot = first
    if (m.moved < 0.06) id = 'nendo'
    else if (H < 0.5 && D >= 3.4) id = 'ufo'
    else if (H < 0.5) id = 'pesha'
    else if (gnarly) id = 'gunya'
    else if (pk.length === 3) id = 'dango'
    else if (pk.length === 2) {
      const ratio = top.v / bot.v
      if (top.i / (N - 1) > 0.75 && bot.i / (N - 1) < 0.25 && waist < 0.7 * Math.min(top.v, bot.v)) id = ar < 1.1 ? 'tsuzumi' : (ratio < 0.8 ? 'yukidaruma' : 'hyotan')
      else if (ar < 0.95) id = 'kagami'
      else if (ratio < 0.8) id = 'yukidaruma'
      else if (ratio > 1.15 && top.i / (N - 1) > 0.7) id = 'kokeshi'
      else id = 'hyotan'
    } else if (topR > 1.45 * midMin && bellyT > 0.7 && pk.length && lastPk.i / (N - 1) < 0.95) id = 'kinoko'
    else if (topR < 0.4 * footR && ar > 1.5) id = 'rocket'
    else if (topR < 0.55 * footR) id = 'boushi'
    else if (footR < 0.35 * Rmax && bellyT > 0.35 && topR < 0.85 * Rmax) id = 'koma'
    else if (topR > 1.4 * footR) id = ar > 0.7 ? 'trophy' : 'nazo'
    else if (Rmax > 1.22 * Math.max(footR, topR) && bellyT > 0.3 && bellyT < 0.65) id = 'tamago'
    else if (m.sd < 0.1) id = ar > 2.2 ? 'hashira' : ar > 1.15 ? 'chuu' : ar > 0.5 ? 'taiko' : 'manju'
    else if (ar < 0.75) id = 'manju'
    else id = 'nazo'
  }
  // 出来の良さ（なめらかさ・壁のそろい・薄さ）
  const smooth = clamp(1 - m.sd2 / 0.05, 0, 1)
  const even = m.vessel ? clamp(1 - m.wallSd / 0.6, 0, 1) : 1
  const thin = m.vessel ? clamp(1 - (m.wallAvg - 0.1) / 0.4, 0, 1) : 0.6
  const q = Math.round(100 * (0.45 * smooth + 0.3 * even + 0.25 * thin))
  let rank = q >= 90 ? 3 : q >= 78 ? 2 : q >= 60 ? 1 : 0
  if (id === 'nendo' || id === 'pesha') rank = 0
  else if (id === 'gunya') rank = Math.min(rank, 1)
  else if (!m.vessel && rank === 3 && q < 96) rank = 2
  const traits = []
  if (m.vessel && m.wallAvg < 0.15) traits.push('thin')
  if (m.vessel && m.wallAvg > 0.5) traits.push('thick')
  if (ar > 2.2) traits.push('tall')
  if (ar < 0.5 && id !== 'pesha') traits.push('squat')
  if (m.vessel && topR > 1.3 * footR) traits.push('wide')
  return { id, q, rank, traits, m }
}
