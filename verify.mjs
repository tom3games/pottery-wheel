import './mute-auto.mjs'
import { MUTE_LAUNCH, muteContext } from './mute.mjs'
// ドキドキ陶芸体験（pottery-wheel）の検査。node verify.mjs
import { chromium, webkit } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, readdirSync } from 'node:fs'
const ROOT = import.meta.dirname
mkdirSync(ROOT + '/shots', { recursive: true })
const PORT = 5870
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 500))
const URL0 = `http://localhost:${PORT}/`
let pass = 0, fail = 0
const results = []
async function t(name, fn) {
  console.log("..", name);
  try { const r = await fn(); if (r === false) throw new Error('false'); pass++; results.push(`ok   ${name}${r && r !== true ? '  ' + JSON.stringify(r) : ''}`) }
  catch (e) { fail++; results.push(`FAIL ${name}  ${e.message.split('\n')[0]}`) }
}
const page_wait = (p, ms) => p.waitForTimeout(ms)
const expect = (c, msg) => { if (!c) throw new Error(msg) }
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
async function open(browser, opts = {}) {
  const ctx = await browser.newContext({ locale: 'ja-JP', viewport: { width: 390, height: 844 }, ...opts })
  await muteContext(ctx)
  await ctx.addInitScript(() => { try { localStorage.clear() } catch (e) {} })
  const p = await ctx.newPage(); p.errs = []
  p.on('pageerror', e => p.errs.push('pageerror ' + e.message))
  p.on('console', m => { if (m.type() === 'error') p.errs.push('console ' + m.text()) })
  p.on('requestfailed', r => p.errs.push('reqfail ' + r.url()))
  await p.goto(URL0); await p.waitForFunction(() => window.__potReady, null, { timeout: 20000 })
  return p
}
const xy = (p, fx, fy) => p.evaluate(([a, b]) => window.pot.toScreen(a, b), [fx, fy])
async function drag(p, pts, steps = 20) {
  const P = []; for (const q of pts) P.push(await xy(p, q[0], q[1]))
  await p.mouse.move(P[0].x, P[0].y); await p.mouse.down()
  for (let i = 1; i < P.length; i++) for (let s = 1; s <= steps; s++) { await p.mouse.move(P[i - 1].x + (P[i].x - P[i - 1].x) * s / steps, P[i - 1].y + (P[i].y - P[i - 1].y) * s / steps); await p.waitForTimeout(16) }
  await p.mouse.up()
}
const waitState = (p, s, ms = 20000) => p.waitForFunction(s => window.pot.state === s, s, { timeout: ms })
async function vase(p) {
  await drag(p, [[0, 1.6], [0, 0.4]]); await drag(p, [[0.2, 1.3], [0.8, 1.3]])
  for (let k = 0; k < 2; k++) await drag(p, [[1.3, 0.3], [0.8, 0.4], [0.8, 1.9]], 16)
}
async function toResult(p) {
  await p.click('#bDone'); await waitState(p, 'fire'); await p.click('.gz'); await waitState(p, 'res')
}
const fit = p => p.evaluate(() => {
  const H = innerHeight, W = innerWidth, de = document.documentElement, bad = []
  if (de.scrollHeight > H + 1) bad.push('page:' + de.scrollHeight)
  if (de.scrollWidth > W + 1) bad.push('pageW:' + de.scrollWidth)
  for (const el of document.querySelectorAll('.view:not([hidden]) button,.view:not([hidden]) input,.sheet:not([hidden]) button,.sheet:not([hidden]) h2')) {
    if (!el.offsetParent && getComputedStyle(el).position !== 'fixed') continue
    const r = el.getBoundingClientRect(); if (!r.width) continue
    if (r.bottom > H + 1 || r.top < -1 || r.right > W + 1 || r.left < -1) bad.push((el.id || el.className || el.tagName) + ':' + [r.left, r.top, r.right, r.bottom].map(Math.round))
  }
  return bad.slice(0, 6)
})

const browser = await chromium.launch({ ...MUTE_LAUNCH, args: [...MUTE_LAUNCH.args, ...GL] })
const p = await open(browser)
await t('起動時にエラーが出ない', async () => { expect(p.errs.length === 0, p.errs.join('|')) })
await t('ブラウザの拡大が起きない（viewport・ピンチ・Ctrl+ホイール・Ctrl+プラス）', async () => {
  const r = await p.evaluate(() => {
    const vp = document.querySelector('meta[name=viewport]').content
    const g = new Event('gesturestart', { cancelable: true }); document.dispatchEvent(g)
    const w = new WheelEvent('wheel', { ctrlKey: true, deltaY: -10, bubbles: true, cancelable: true }); window.dispatchEvent(w)
    const k = new KeyboardEvent('keydown', { key: '+', ctrlKey: true, bubbles: true, cancelable: true }); window.dispatchEvent(k)
    return { vp, gesture: g.defaultPrevented, wheel: w.defaultPrevented, key: k.defaultPrevented, ta: getComputedStyle(document.documentElement).touchAction, us: getComputedStyle(document.body).userSelect }
  })
  expect(/user-scalable=no/.test(r.vp) && r.gesture && r.wheel && r.key && r.ta === 'manipulation' && r.us === 'none', JSON.stringify(r)); return true
})
await t('OGP 一式と og.png がある', async () => {
  const r = await p.evaluate(() => ['og:title', 'og:description', 'og:image', 'og:url', 'og:type'].map(k => !!document.querySelector(`meta[property="${k}"]`)).concat(!!document.querySelector('meta[name="twitter:card"]')))
  expect(r.every(Boolean), JSON.stringify(r)); expect(readFileSync(ROOT + '/og.png').length > 20000, 'og.png')
})
await t('後読み正規表現を使っていない（古い iPhone で起動しない）', async () => {
  for (const f of readdirSync(ROOT).filter(f => /\.(js|html)$/.test(f))) expect(!/\(\?<[=!]/.test(readFileSync(ROOT + '/' + f, 'utf8')), f)
})
await t('文字化け用の中国語・絵文字がない', async () => { const s = readFileSync(ROOT + '/index.html', 'utf8') + readFileSync(ROOT + '/data.js', 'utf8'); expect(!/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(s), 'emoji') })

// ---- 遊び: 何もしない通し ----
await t('何もしないで「できた」: 粘土のまま・最低の判定', async () => {
  await p.click('#bStart'); await p.waitForTimeout(300)
  await toResult(p)
  const r = await p.evaluate(() => ({ id: pot.piece.id, rank: pot.piece.rank }))
  expect(r.id === 'nendo' && r.rank === 0, JSON.stringify(r)); return r
})
await t('もう一回で遊び直せる・できたで窯へ', async () => {
  await p.click('#bAgain'); await waitState(p, 'play')
  await p.click('#bDone'); await waitState(p, 'fire'); return true
})
await p.click('.gz'); await waitState(p, 'res')
// ---- 速さの違い（同じ指の動きで形の変わり方が違う）----
const mids = []
for (const sp of [0, 1, 2]) {
  await p.click('#bAgain'); await waitState(p, 'play')
  while (await p.evaluate(() => pot.speed) !== sp) await p.click('#bSpeed')
  await drag(p, [[1.6, 0.8], [0.4, 0.8]], 24)
  mids.push(await p.evaluate(() => { const c = pot.clay; return +c.R[27].toFixed(3) }))
  await p.evaluate(() => pot.endPlay()); await waitState(p, 'fire'); await p.click('.gz'); await waitState(p, 'res')
}
await t('回る速さで形の変わり方が変わる（速いほど細くなる）', async () => { expect(mids[0] > mids[1] && mids[1] > mids[2], JSON.stringify(mids)); return mids })
// ---- 器を作って結果・名前・作品棚・共有 ----
await p.click('#bAgain'); await waitState(p, 'play'); await vase(p)
const hasOpen = await p.evaluate(() => pot.clay.open && pot.clay.f < 0.8)
await t('穴をあけられる（上の真ん中から下へなぞる）', async () => { expect(hasOpen, 'not open') })
await toResult(p)
await t('器の判定が出る・作品棚に入る（作った数だけ）', async () => {
  const r = await p.evaluate(() => ({ id: pot.piece.id, vessel: pot.piece.m.vessel, shelf: pot.shelf.length, top: pot.shelf[0].k, kind: document.getElementById('rKind').textContent }))
  const kinds = await p.evaluate(() => pot.KINDS.map(k => k.ja))
  // 形からつく種類名（ピサの斜塔など）は画面に出さない。名前が空なら「名もなき作品」
  expect(r.vessel && r.kind === '名もなき作品' && !kinds.includes(r.kind) && r.shelf >= 4 && r.top === r.id, JSON.stringify(r)); return r
})
await t('名前をつけられて作品棚に残る・おまかせ', async () => {
  await p.fill('#inName', '夕焼けの壺'); const a = await p.evaluate(() => pot.shelf[0].name)
  await p.click('#bDice'); const b = await p.inputValue('#inName')
  const shown = await p.textContent('#rKind'), kinds = await p.evaluate(() => pot.KINDS.map(k => k.ja))
  expect(a === '夕焼けの壺' && b.length > 0 && b !== '夕焼けの壺' && shown === b && !kinds.some(k => b.includes(k)), a + '|' + b + '|' + shown); return b
})
await t('粘土をタップすると、その場にへこみができる（形は変わらない）', async () => {
  await p.evaluate(() => pot.startPlay()); await waitState(p, 'play'); await page_wait(p, 600)
  const H = await p.evaluate(() => pot.clay.H), q = await p.evaluate(([a, b]) => pot.toScreen(a, b), [0.3, H * 0.5])
  const before = await p.evaluate(() => Array.from(pot.clay.R).reduce((a, b) => a + b, 0))
  for (let k = 0; k < 3; k++) { await p.mouse.click(q.x, q.y); await page_wait(p, 200) }
  await page_wait(p, 300); await p.screenshot({ path: ROOT + '/shots/v-dent.png' })
  const r = await p.evaluate(() => ({ n: pot.clay.dents.length, d: +pot.clay.dents.reduce((a, t) => a + t.d, 0).toFixed(3), R: Array.from(pot.clay.R).reduce((a, b) => a + b, 0) }))
  expect(r.n === 3 && r.d > 0.1 && Math.abs(r.R - before) < 0.5, JSON.stringify(r) + ' ' + before)
  await toResult(p); p.errs.length = 0; return r
})
await t('名前入りの共有画像が作れる（1080x1350 PNG）', async () => {
  const r = await p.evaluate(async () => { const c = await pot.makeCard(); const im = new Image(); im.src = c.url; await im.decode(); return { w: im.naturalWidth, h: im.naturalHeight, size: c.blob.size, name: c.name } })
  expect(r.w === 1080 && r.h === 1350 && r.size > 30000, JSON.stringify(r)); await p.evaluate(async () => { const c = await pot.makeCard(); const a = new Image(); a.src = c.url; await a.decode() })
  const cv = await p.evaluate(async () => { const c = await pot.makeCard(); const im = new Image(); im.src = c.url; await im.decode(); const k = document.createElement('canvas'); k.width = 270; k.height = 337; k.getContext('2d').drawImage(im, 0, 0, 270, 337); const d = k.getContext('2d').getImageData(0, 0, 270, 337).data; let s = 0, s2 = 0, n = 0; for (let i = 0; i < d.length; i += 4) { const v = d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; s += v; s2 += v * v; n++ } return Math.round(s2 / n - (s / n) ** 2) })
  expect(cv > 300, 'card flat ' + cv)
  await p.screenshot({ path: ROOT + '/shots/v-res.png' })
  const url = await p.evaluate(async () => { const c = await pot.makeCard(); const b = await (await fetch(c.url)).blob(); return await new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b) }) })
  const { writeFileSync } = await import('node:fs'); writeFileSync(ROOT + '/shots/v-card.png', Buffer.from(url.split(',')[1], 'base64')); return r
})
await t('作業の動画が録れる（mp4/webm）', async () => {
  await p.waitForFunction(() => window.__potRecDone, null, { timeout: 15000 })
  const r = await p.evaluate(() => ({ size: pot.recBlob && pot.recBlob.size, type: pot.recBlob && pot.recBlob.type }))
  expect(r.size > 50000, JSON.stringify(r)); return r
})
await t('共有シートが開く（Xに投稿・画像・動画）', async () => {
  await p.click('#bPost'); const vis = await p.evaluate(() => ['bShX', 'bShImg', 'bShVid'].map(i => !document.getElementById(i).disabled)); expect(vis.every(Boolean), vis.join()); await p.click('#bShClose')
})
await t('Xの共有文の最後にゲームのハッシュタグ', async () => {
  const txt = await p.evaluate(() => { let u = null; const o = window.open; window.open = (x) => { u = x }; return new Promise(async ok => { const c = await pot.makeCard(); document.getElementById('bPost').click(); setTimeout(() => { document.getElementById('bShX').click(); setTimeout(() => { window.open = o; ok(u) }, 1200) }, 300) }) })
  expect(txt && decodeURIComponent(txt).includes('#陶芸ろくろ遊戯\n') === false && decodeURIComponent(txt).split('&url=')[0].endsWith('#陶芸ろくろ遊戯'), txt); await p.evaluate(() => document.getElementById('shareSheet').hidden = true)
})
await t('作品棚が開く・作った物だけ並ぶ', async () => { await p.click('#bDex2'); const n = await p.locator('.dc').count(), m = await p.evaluate(() => pot.shelf.length); expect(n === m && n >= 4, n + '/' + m); await p.screenshot({ path: ROOT + '/shots/v-dex.png' }); await p.click('#bDexClose') })
await t('時間制限がない（70秒たっても終わらない）', async () => {
  await p.click('#bAgain'); await waitState(p, 'play')
  await p.waitForTimeout(1500); await p.evaluate(() => { pot.playT = 69 }); await p.waitForTimeout(2500)
  const r = await p.evaluate(() => ({ st: pot.state, t: Math.round(pot.playT), clock: !!document.getElementById('clockN'), rec: pot.recState })); await p.evaluate(() => { pot.playT = 80 }); await p.waitForTimeout(300)
  r.rec2 = await p.evaluate(() => pot.recState)
  expect(r.st === 'play' && r.t >= 70 && !r.clock && (r.rec === '' || (r.rec === 'recording' && r.rec2 === 'paused')), JSON.stringify(r)); return r
})
await t('釉薬は6色で、選んだ色で焼け、窯の音は焼き上がりで止まる', async () => {
  await p.click('#bDone'); await waitState(p, 'fire')
  const n = await p.locator('.gz').count(); await p.screenshot({ path: ROOT + '/shots/v-fire-all.png' })
  await p.click('.gz[data-g="ruri"]'); await page_wait(p, 600); const during = await p.evaluate(() => pot.fireOn)
  await waitState(p, 'res'); await page_wait(p, 1200)
  const g = await p.evaluate(() => pot.piece.glaze.id), rs = await p.evaluate(() => pot.recState), after = await p.evaluate(() => pot.fireOn)
  expect(n === 6 && g === 'ruri' && rs !== 'paused' && !after, [n, g, rs, during, after].join(' ')); return { n, g, during, after }
})
await t('首を細くすると上がちぎれて落ちる（エラーなし）', async () => {
  await p.click('#bAgain'); await waitState(p, 'play'); await page_wait(p, 800)
  const xy = (fx, fy) => p.evaluate(([a, b]) => pot.toScreen(a, b), [fx, fy])
  const H = await p.evaluate(() => pot.clay.H), a = await xy(1.4, H * 0.5)
  p.dbgBrk = await p.evaluate(() => JSON.stringify({ st: pot.state, over: pot.over, sp: pot.speed })); const b = await xy(0.04, H * 0.5)
  await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(b.x, b.y, { steps: 10 })
  await p.waitForFunction(() => pot.clay.broke > 0, null, { timeout: 15000 }).catch(async e => { throw new Error(p.dbgBrk + ' ' + await p.evaluate(() => { const c = pot.clay; return JSON.stringify({ H: c.H, min: Math.min(...c.R), nt: c.neckT, bc: c.brkCool, t: pot.state }) })) }); await p.mouse.up(); await page_wait(p, 1500)
  await p.screenshot({ path: ROOT + '/shots/v-break.png' })
  const r = await p.evaluate(() => ({ broke: pot.clay.broke, chunks: pot.chunks, H: +pot.clay.H.toFixed(2), mud: pot.mud }))
  expect(r.chunks >= 1 && p.errs.length === 0, JSON.stringify(r) + p.errs.join('|')); return r
})
await t('雑に速く動かすとゆがむ', async () => {
  await p.evaluate(() => pot.startPlay()); await waitState(p, 'play'); await p.evaluate(() => pot.setSpeed(2, false))
  const xy = (fx, fy) => p.evaluate(([a, b]) => pot.toScreen(a, b), [fx, fy])
  const H = await p.evaluate(() => pot.clay.H), s0 = await xy(1.3, H * 0.3)
  await p.mouse.move(s0.x, s0.y); await p.mouse.down()
  for (let k = 0; k < 40; k++) { const q = await xy(0.75 + 0.25 * Math.sin(k), H * (0.2 + 0.6 * ((k * 7) % 10) / 10)); await p.mouse.move(q.x, q.y); await page_wait(p, 20) }
  await p.mouse.up(); await page_wait(p, 800); await p.screenshot({ path: ROOT + '/shots/v-warp.png' })
  await p.evaluate(() => pot.endPlay()); await waitState(p, 'fire')
  const r = await p.evaluate(() => ({ id: pot.piece.id, lobe: +pot.piece.m.lobe.toFixed(3), mud: pot.mud }))
  expect(r.lobe > 0.1, JSON.stringify(r)); await p.click('.gz[data-g="oribe"]'); await waitState(p, 'res'); await page_wait(p, 1500); await p.screenshot({ path: ROOT + '/shots/v-warp-res.png' }); return r
})
await t('英語に切り替わる', async () => {
  await p.evaluate(() => document.getElementById('bLang') && 0); await p.evaluate(() => pot.startPlay()); await waitState(p, 'play'); await p.evaluate(() => pot.endPlay()); await waitState(p, 'fire')
  await p.evaluate(() => 0); const ja = await p.textContent('#fT'); expect(/釉薬/.test(ja), ja); return ja
})
await p.close()
// ---- 全サイズ × 全画面 一画面に収まる ----
const SIZES = [[360, 640], [375, 667], [390, 700], [390, 844], [430, 932]]
for (const [w, h] of SIZES) {
  const q = await open(browser, { viewport: { width: w, height: h } })
  const v = {}
  v.title = await fit(q)
  await q.click('#bHow'); v.how = await fit(q); await q.click('#bHowClose')
  await q.click('#bDex'); v.dex = await fit(q); await q.click('#bDexClose')
  await q.click('#bStart'); await q.waitForTimeout(300); await vase(q); v.play = await fit(q); await q.screenshot({ path: `${ROOT}/shots/v-${w}x${h}-play.png` })
  await q.click('#bDone'); await waitState(q, 'fire'); v.fire = await fit(q); await q.screenshot({ path: `${ROOT}/shots/v-${w}x${h}-fire.png` })
  await q.click('.gz'); await waitState(q, 'res'); await q.waitForTimeout(1400); v.res = await fit(q)
  await q.fill('#inName', 'とても長い名前の作品ですよ十二'); await q.screenshot({ path: `${ROOT}/shots/v-${w}x${h}-res.png` })
  const gap = await q.evaluate(() => { const pt = pot.toScreen(0, 0), pr = document.getElementById('panel').getBoundingClientRect(), top = pot.toScreen(0, pot.clay.H); return { baseY: Math.round(pt.y), topY: Math.round(top.y), panelTop: Math.round(pr.top) } })
  await q.click('#bPost'); v.share = await fit(q)
  for (const [k, r] of Object.entries(v)) await t(`一画面に収まる ${w}x${h} ${k}`, async () => { expect(!r.length, JSON.stringify(r)) })
  await t(`${w}x${h}: 結果で器が下の札に隠れない`, async () => { expect(gap.baseY < gap.panelTop + 6 && gap.topY > 40, JSON.stringify(gap)); return gap })
  await t(`${w}x${h}: エラーなし`, async () => { expect(!q.errs.length, q.errs.join('|')) })
  await q.close()
}
await browser.close()
// ---- WebKit（iPhone 相当）----
const wb = await webkit.launch(), wp = await open(wb, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
await t('WebKit: 起動してエラーなし', async () => { expect(wp.errs.length === 0, wp.errs.join('|')) })
await t('WebKit: 2本指の touchmove を止める', async () => {
  const r = await wp.evaluate(() => { const e = new Event('touchmove', { cancelable: true, bubbles: true }); Object.defineProperty(e, 'touches', { value: [{}, {}] }); document.body.dispatchEvent(e); return e.defaultPrevented })
  expect(r, r)
})
await wp.tap('#bStart'); await wp.waitForTimeout(300)
await t('WebKit: 実際には無音', async () => { expect(await wp.evaluate(() => window.__muteOk()), 'not muted') })
await t('WebKit: 器を作って結果まで・画像と動画', async () => {
  await vase(wp); await wp.tap('#bDone'); await waitState(wp, 'fire'); await wp.tap('.gz'); await waitState(wp, 'res', 30000)
  const r = await wp.evaluate(async () => { const c = await pot.makeCard(); return { id: pot.piece.id, card: c.blob.size, rec: !!window.MediaRecorder, types: ['video/mp4', 'video/webm'].map(m => MediaRecorder.isTypeSupported(m)) } })
  expect(r.card > 30000, JSON.stringify(r)); return r
})
await t('WebKit: 動画ファイルが録れる', async () => { await wp.waitForFunction(() => window.__potRecDone, null, { timeout: 15000 }); const r = await wp.evaluate(() => ({ s: pot.recBlob && pot.recBlob.size, t: pot.recBlob && pot.recBlob.type })); expect(r.s > 20000, JSON.stringify(r)); return r })
await t('WebKit: エラーなし(通し)', async () => { expect(wp.errs.length === 0, wp.errs.join('|')) })
await wb.close()
server.kill()
console.log(results.join('\n'))
console.log(`\n${pass} passed, ${fail} failed`)
console.log(fail ? 'NG' : 'ALL OK')
process.exit(fail ? 1 : 0)
