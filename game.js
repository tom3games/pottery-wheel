import * as THREE from './vendor/three.module.min.js'
import { N, SPEED, newClay, apply, step, startMode, classify, KINDS, kindOf, H0, RMAX } from './clay.js?v=1'

const $ = id => document.getElementById(id)
const dexBtn = $('bDex2')
const TXT = window.TXT, GLAZES = window.GLAZES, TIME = window.TIME
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v) } catch (e) { return d } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) {} },
}
let lang = store.get('pot_lang', null) || ((navigator.language || 'ja').toLowerCase().startsWith('ja') ? 'ja' : 'en')
const L = () => TXT[lang]
const kname = k => lang === 'ja' ? k.ja : k.en
const kline = k => lang === 'ja' ? k.jl : k.el
const gname = g => lang === 'ja' ? g.ja : g.en
let muted = store.get('pot_mute', false)
let dex = store.get('pot_dex_v1', { k: {}, g: {}, plays: 0 })

// ---------------- 音 ----------------
Snd.def({ sq: ['snd/sq1.mp3', 'snd/sq2.mp3', 'snd/sq3.mp3', 'snd/sq4.mp3', 'snd/sq5.mp3'], ding: 'snd/ding.mp3', ding2: 'snd/ding2.mp3', jingle: 'snd/jingle.mp3', crack: 'snd/crack.mp3', fire: 'snd/fire.mp3' })
Snd.muted = muted
const WHEEL = ['snd/wheel_lo.mp3', 'snd/wheel_mid.mp3', 'snd/wheel_hi.mp3']

// ---------------- 3D ----------------
const canvas = $('gl')
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.4
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap
const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(30, 0.5, 1, 100)
const TAN = Math.tan(THREE.MathUtils.degToRad(15))

function bgTexture() {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256)
  gr.addColorStop(0, '#3b2b20'); gr.addColorStop(0.3, '#3b2b20'); gr.addColorStop(1, '#6a4a31')
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}
scene.background = bgTexture()
scene.fog = new THREE.Fog(0x3b2b20, 22, 90)

// 環境光の反射用の小さな部屋
{
  const pm = new THREE.PMREMGenerator(renderer), env = new THREE.Scene()
  const room = new THREE.Mesh(new THREE.BoxGeometry(30, 20, 30), new THREE.MeshBasicMaterial({ color: 0x5a4a3c, side: THREE.BackSide })); env.add(room)
  const panel = (x, y, z, w, h, col) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m) }
  panel(-9, 8, 8, 8, 10, 0xfff0d8); panel(10, 5, 4, 4, 8, 0xffd9a8); panel(0, 14, 0, 12, 12, 0xfff8ec)
  scene.environment = pm.fromScene(env, 0.04).texture; scene.environmentIntensity = 0.55; pm.dispose()
}
scene.add(new THREE.HemisphereLight(0xfff2de, 0x6a5038, 1.3))
const key = new THREE.SpotLight(0xffe6c4, 420, 40, 0.5, 0.6, 1.4)
key.position.set(-5.5, 11, 8); key.target.position.set(0, 1.2, 0); key.castShadow = true
key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.camera.near = 4; key.shadow.camera.far = 30
scene.add(key, key.target)
const rim = new THREE.DirectionalLight(0xffc890, 1.1); rim.position.set(6, 4, -6); scene.add(rim)

// ろくろ
const wheelGroup = new THREE.Group(); scene.add(wheelGroup)
function ringTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512
  const g = c.getContext('2d'); g.fillStyle = '#8d9096'; g.fillRect(0, 0, 512, 512)
  for (let r = 20; r < 256; r += 14) { g.strokeStyle = r % 28 ? 'rgba(40,40,46,.35)' : 'rgba(255,255,255,.22)'; g.lineWidth = 2; g.beginPath(); g.arc(256, 256, r, 0, 7); g.stroke() }
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; g.strokeStyle = 'rgba(30,30,36,.5)'; g.lineWidth = 3; g.beginPath(); g.moveTo(256 + Math.cos(a) * 232, 256 + Math.sin(a) * 232); g.lineTo(256 + Math.cos(a) * 252, 256 + Math.sin(a) * 252); g.stroke() }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
}
const head = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.35, 0.16, 64), [new THREE.MeshStandardMaterial({ color: 0x70737a, metalness: 0.7, roughness: 0.4 }), new THREE.MeshStandardMaterial({ map: ringTexture(), metalness: 0.5, roughness: 0.45 }), new THREE.MeshStandardMaterial({ color: 0x70737a, metalness: 0.7, roughness: 0.4 })])
head.position.y = -0.08; head.receiveShadow = true; head.castShadow = true; wheelGroup.add(head)
const pan = new THREE.Mesh(new THREE.LatheGeometry([[0, -0.3], [2.5, -0.3], [2.56, -0.22], [2.7, 0.04], [2.85, 0.05], [2.9, -0.5], [0, -0.5]].map(p => new THREE.Vector2(p[0], p[1])), 64), new THREE.MeshStandardMaterial({ color: 0x9a8e7c, roughness: 0.6, side: THREE.DoubleSide }))
pan.receiveShadow = true; pan.castShadow = false; scene.add(pan)
const table = new THREE.Mesh(new THREE.CircleGeometry(400, 48), new THREE.MeshStandardMaterial({ color: 0x5b4130, roughness: 0.85 }))
table.rotation.x = -Math.PI / 2; table.position.y = -0.52; table.receiveShadow = true; scene.add(table)
const post = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 0.4, 24), new THREE.MeshStandardMaterial({ color: 0x555961, metalness: 0.6, roughness: 0.5 }))
post.position.y = -0.34; scene.add(post)

// 粘土のメッシュ
const SEG = 48, ROWS = 2 * N
const geo = new THREE.BufferGeometry()
const pos = new Float32Array(ROWS * (SEG + 1) * 3), nor = new Float32Array(pos.length), col = new Float32Array(pos.length), uvs = new Float32Array(ROWS * (SEG + 1) * 2)
{
  const idx = []
  for (let j = 0; j < ROWS - 1; j++) for (let k = 0; k < SEG; k++) { const a = j * (SEG + 1) + k, b = a + SEG + 1; idx.push(a, b, a + 1, b, b + 1, a + 1) }
  geo.setIndex(idx)
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
}
function clayTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256
  const g = c.getContext('2d'); g.fillStyle = '#e8e2da'; g.fillRect(0, 0, 256, 256)
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 1400; i++) { const v = 150 + rnd() * 100 | 0; g.fillStyle = `rgba(${v},${v - 8},${v - 20},${0.25 + rnd() * 0.4})`; g.beginPath(); g.arc(rnd() * 256, rnd() * 256, 0.6 + rnd() * 1.6, 0, 7); g.fill() }
  for (let i = 0; i < 22; i++) { const x = rnd() * 256; g.fillStyle = `rgba(90,60,40,${0.05 + rnd() * 0.06})`; g.fillRect(x, 0, 2 + rnd() * 5, 256) }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.repeat.set(2, 1); return t
}
const clayMat = new THREE.MeshStandardMaterial({ map: clayTexture(), vertexColors: true, roughness: 0.82, side: THREE.DoubleSide })
const glazeMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide })
const potMesh = new THREE.Mesh(geo, clayMat); potMesh.castShadow = true; potMesh.receiveShadow = true; potMesh.frustumCulled = false
scene.add(potMesh)

const DRY = new THREE.Color('#b8a28f'), WET = new THREE.Color('#876e5c'), tmpC = new THREE.Color()
let wet = new Float32Array(N)
let clay = newClay(), speed = 1
let glaze = null          // 焼いた後の釉薬（null なら素地）
let glazeLook = null
const profile = new Float32Array(ROWS * 2)   // 断面（半径, 高さ）

function buildProfile(c) {
  const H = c.H, floorY = c.open ? Math.min(H, c.f * H) : H
  for (let j = 0; j < ROWS; j++) {
    let r, y
    if (j < N) { r = c.R[j]; y = H * j / (N - 1) } else {
      const i = 2 * N - 1 - j, cv = c.open && i / (N - 1) > c.f
      if (cv) { r = c.Ri[i]; y = H * i / (N - 1) } else { r = 0; y = floorY }
    }
    profile[j * 2] = r; profile[j * 2 + 1] = y
  }
}
function updateGeometry(spin = 0) {
  buildProfile(clay)
  for (let j = 0; j < ROWS; j++) {
    const pj = Math.max(0, j - 1), nj = Math.min(ROWS - 1, j + 1)
    const tx = profile[nj * 2] - profile[pj * 2], ty = profile[nj * 2 + 1] - profile[pj * 2 + 1], len = Math.hypot(tx, ty)
    let nr = 0, ny = 1
    if (len > 1e-5) { nr = ty / len; ny = -tx / len }
    const r = profile[j * 2], y = profile[j * 2 + 1]
    const w = j < N ? wet[j] * 0.8 : 0.1
    for (let k = 0; k <= SEG; k++) {
      const a = (k / SEG) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), v = j * (SEG + 1) + k
      pos[v * 3] = r * ca; pos[v * 3 + 1] = y; pos[v * 3 + 2] = r * sa
      nor[v * 3] = nr * ca; nor[v * 3 + 1] = ny; nor[v * 3 + 2] = nr * sa
      if (Math.abs(ny) > 0.6) { const x = pos[v * 3], z = pos[v * 3 + 2], cs = Math.cos(-spin * 6.2832), sn = Math.sin(-spin * 6.2832); uvs[v * 2] = (x * cs - z * sn) * 0.4; uvs[v * 2 + 1] = (x * sn + z * cs) * 0.4 }
      else { uvs[v * 2] = k / SEG + spin; uvs[v * 2 + 1] = y * 0.5 }
      if (!glaze) { tmpC.copy(DRY).lerp(WET, w); col[v * 3] = tmpC.r; col[v * 3 + 1] = tmpC.g; col[v * 3 + 2] = tmpC.b }
    }
  }
  geo.attributes.position.needsUpdate = true; geo.attributes.normal.needsUpdate = true; geo.attributes.uv.needsUpdate = true
  if (!glaze) geo.attributes.color.needsUpdate = true
}

// 釉薬を色にする
function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512)
  let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 260; i++) { const r = 0.8 + rnd() * 2.2; g.fillStyle = `rgba(255,255,255,${0.35 + rnd() * 0.65})`; g.beginPath(); g.arc(rnd() * 512, rnd() * 512, r, 0, 7); g.fill() }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t
}
let dotTex = null
function applyGlaze(g) {
  glaze = g
  const a = new THREE.Color(g.a), b = new THREE.Color(g.b), c2 = new THREE.Color(g.c2 || g.a)
  const H = clay.H
  for (let j = 0; j < ROWS; j++) {
    const y = profile[j * 2 + 1], t = Math.min(1, y / H), inner = j >= N
    for (let k = 0; k <= SEG; k++) {
      const ang = k / SEG * Math.PI * 2, v = j * (SEG + 1) + k
      const f = 1 - t   // 上が0 下が1
      tmpC.copy(a).lerp(b, Math.pow(f, 1.3) * (inner ? 0.5 : 1))
      if (g.pat === 'drip') {
        const dl = 0.2 + 0.09 * Math.sin(ang * 3 + 1) + 0.06 * Math.sin(ang * 5 + 2)
        const m = THREE.MathUtils.smoothstep(dl - f, -0.07, 0.07)
        tmpC.lerp(c2, Math.min(1, m) * 0.95)
      } else if (g.pat === 'rim') { tmpC.lerp(c2, THREE.MathUtils.smoothstep(0.1 - f, -0.04, 0.02)) }
      else if (g.pat === 'band') {
        const wv = 0.012 * Math.sin(ang * 7)
        for (const c0 of [0.2, 0.78]) { const d = Math.abs(f - c0 - wv); tmpC.lerp(c2, THREE.MathUtils.smoothstep(0.035 - d, 0, 0.012)) }
        const d2 = Math.abs(f - 0.5 - 0.05 * Math.sin(ang * 4)); tmpC.lerp(c2, THREE.MathUtils.smoothstep(0.012 - d2, 0, 0.006) * 0.8)
      } else if (g.pat === 'speck') { tmpC.lerp(b, 0.15 * Math.sin(f * 9 + ang * 2) + 0.15) }
      col[v * 3] = tmpC.r; col[v * 3 + 1] = tmpC.g; col[v * 3 + 2] = tmpC.b
    }
  }
  geo.attributes.color.needsUpdate = true
  glazeMat.roughness = g.rough; glazeMat.metalness = g.metal
  glazeMat.iridescence = g.iri ? 1 : 0; glazeMat.iridescenceIOR = 1.7
  if (g.pat === 'speck') { dotTex = dotTex || dotTexture(); glazeMat.emissive.set(g.c2); glazeMat.emissiveMap = dotTex; glazeMat.emissiveIntensity = 1.0; dotTex.repeat.set(3, 2) }
  else { glazeMat.emissive.set(0x000000); glazeMat.emissiveMap = null; glazeMat.emissiveIntensity = 0 }
  glazeMat.needsUpdate = true
  potMesh.material = glazeMat
}
function clearGlaze() { glaze = null; potMesh.material = clayMat }

// ---------------- カメラ ----------------
const cam = { d: 20, ty: 1, el: 17, x: 0 }
let camFrom = null, camTo = null, camT = 1
let W = 0, Hh = 0
function playCam() {
  const a = W / Hh, d = Math.max(2.15 / (TAN * a), 3.1 / TAN)
  const el = 17 * Math.PI / 180, half = d * TAN
  return { d, el: 17, ty: 1.8 - (0.5 - 0.42) * 2 * half / Math.cos(el) }
}
function fitCam(h, rmax, area, el) {
  const a = W / Hh, half0 = TAN
  const dH = (h * 1.4) / (2 * half0 * area * 0.88), dW = (rmax * 2.0) / (2 * half0 * a * 0.8)
  const d = Math.max(dH, dW, 7), half = d * TAN
  return { d, el, ty: h * 0.5 - (0.5 - area / 2) * 2 * half / Math.cos(el * Math.PI / 180) }
}
function setCam(c) { cam.d = c.d; cam.ty = c.ty; cam.el = c.el }
function tweenCam(to, sec = 1) { camFrom = { ...cam }; camTo = to; camT = 0; camDur = sec }
let camDur = 1
function placeCam() {
  const el = cam.el * Math.PI / 180
  camera.position.set(cam.x, cam.ty + cam.d * Math.sin(el), cam.d * Math.cos(el)); camera.lookAt(cam.x, cam.ty, 0)
}
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight
  if (w === W && h === Hh) return
  W = w; Hh = h
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(w, h, false)
  camera.aspect = w / h; camera.updateProjectionMatrix()
  if (state === 'title' || state === 'play') setCam(playCam())
  else if (state === 'res') setCam(resCam())
}
const resCam = () => { const pt = $('panel').getBoundingClientRect().top; return fitCam(clay.H, Math.max(...clay.R), Math.max(0.3, Math.min(0.75, (pt > 0 ? pt : Hh * 0.55) / Hh)), 21) }
new ResizeObserver(() => { if (state === 'res') tweenCam(resCam(), 0.4) }).observe($('panel'))

// ---------------- 入力 ----------------
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit = new THREE.Vector3(), ndc = new THREE.Vector2()
function toPlane(cx, cy) {
  const r = canvas.getBoundingClientRect()
  ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1)
  ray.setFromCamera(ndc, camera)
  return ray.ray.intersectPlane(plane, hit) ? { fx: hit.x, fy: hit.y } : null
}
// 検査用: 粘土の面の座標から画面の座標を出す
function toScreen(fx, fy) {
  const v = new THREE.Vector3(fx, fy, 0).project(camera), r = canvas.getBoundingClientRect()
  return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }
}
let touching = false, mode = null, pid = null, fin = null, last = null
const tip = $('tip')
canvas.addEventListener('pointerdown', e => {
  if (state !== 'play' || over) return
  Snd.init()
  const p = toPlane(e.clientX, e.clientY); if (!p) return
  touching = true; pid = e.pointerId; try { canvas.setPointerCapture(pid) } catch (_) {}
  fin = p; last = p; mode = startMode(clay, p.fx, p.fy); hintOff()
  tip.style.left = e.clientX + 'px'; tip.style.top = e.clientY + 'px'; tip.classList.add('on')
  e.preventDefault()
})
canvas.addEventListener('pointermove', e => {
  if (!touching || e.pointerId !== pid) return
  const p = toPlane(e.clientX, e.clientY); if (p) fin = p
  tip.style.left = e.clientX + 'px'; tip.style.top = e.clientY + 'px'
})
const release = e => { if (e.pointerId !== pid) return; touching = false; mode = null; tip.classList.remove('on') }
canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release)

// ---------------- 状態 ----------------
let state = 'boot', over = false, timeLeft = TIME, hintT = 0, omega = SPEED[1].omega, lastSq = 0, spinAmt = 0
let piece = null, glazeChoices = []
const dbg = { paused: false, stepN: 0 }

function setSpeed(s, sound = true) {
  speed = s
  $('bSpeed').querySelector('.knob').style.transform = `rotate(${(s - 1) * 52}deg)`
  const pips = $('bSpeed').querySelectorAll('.pips circle')
  pips.forEach((p, i) => p.setAttribute('fill', i === s ? '#ffd58a' : 'rgba(236,201,143,.25)'))
  Snd.loop('wheel', WHEEL[s], [0.5, 0.55, 0.6][s], 0.3)
  if (sound) Snd.play('ding', { vol: 0.25, rate: 0.9 + s * 0.15, jitter: 0 })
}
function show(id) { for (const v of ['vTitle', 'vPlay', 'vFire', 'vRes']) $(v).hidden = v !== id }
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2200) }

function resetClay() {
  clay = newClay(); wet.fill(0); clearGlaze(); updateGeometry(0); piece = null
}
function toTitle() {
  state = 'title'; over = false; resetClay(); show('vTitle'); setCam(playCam()); omega = 0.8
  Snd.loop('bgm', 'snd/bgm.mp3', 0.2, 1.2); Snd.loop('wheel', null)
}
function startPlay() {
  Snd.init()
  resetClay(); state = 'play'; over = false; timeLeft = TIME; hintT = 4.2
  show('vPlay'); $('hint').classList.remove('off'); $('hint').textContent = L().hint
  setCam(playCam()); setSpeed(speed, false); Snd.loop('bgm', 'snd/bgm.mp3', 0.12, 0.8)
  $('kiln').classList.remove('on')
  startRec()
}
function hintOff() { $('hint').classList.add('off') }

// 時間切れ・できた
function endPlay() {
  if (over) return
  over = true; touching = false; tip.classList.remove('on')
  piece = classify(clay)
  piece.lowPoint = null
  Snd.play('ding2', { vol: 0.5, jitter: 0 }); Snd.loop('wheel', null, 0, 0.8)
  const t0 = performance.now()
  const slow = () => { omega = Math.max(0, omega - 0.05 * 3.2); if (omega > 0.02 && state === 'play') requestAnimationFrame(slow); else { omega = 0 } }
  slow()
  setTimeout(() => { if (state !== 'play') return; openFire() }, 1200)
}
function openFire() {
  state = 'fire'; show('vFire'); omega = 0
  const common = GLAZES.filter(g => !g.rare), pool = common.slice()
  glazeChoices = []
  while (glazeChoices.length < 3) glazeChoices.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0])
  const box = $('glz'); box.innerHTML = ''
  for (const g of glazeChoices) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'gz' + (dex.g[g.id] ? '' : ' new'); b.dataset.g = g.id
    b.innerHTML = `<i style="background:radial-gradient(circle at 35% 28%,${g.a},${g.b} 82%)"></i><span>${gname(g)}</span>`
    b.onclick = () => chooseGlaze(g)
    box.appendChild(b)
  }
  Snd.duck(0.5, 1)
}
let firing = false
function chooseGlaze(g) {
  if (firing) return; firing = true
  let youhen = false
  if (Math.random() < 0.08) { const rare = GLAZES.filter(x => x.rare); g = rare[Math.floor(Math.random() * rare.length)]; youhen = true }
  $('vFire').hidden = true
  updateGeometry(0); applyGlaze(g)
  $('kiln').classList.add('on'); Snd.play('fire', { vol: 0.9, jitter: 0, room: 0.2 }); Snd.duck(0.3, 3)
  setTimeout(() => { $('kiln').classList.remove('on') }, 2000)
  setTimeout(() => {
    const f = $('flash'); f.style.visibility = 'visible'; f.style.transition = 'none'; f.style.opacity = 0.9; requestAnimationFrame(() => { f.style.transition = 'opacity 1.1s'; f.style.opacity = 0 }); setTimeout(() => { f.style.visibility = 'hidden' }, 1300)
    reveal(g, youhen); firing = false
  }, 2700)
}
function reveal(g, youhen) {
  state = 'res'; omega = 0.3
  const k = kindOf(piece.id)
  const newKind = !dex.k[piece.id], newGlaze = !dex.g[g.id]
  piece.glaze = g; piece.youhen = youhen; piece.name = ''
  // 図鑑に残す（同じ種類は出来の良い方）
  const old = dex.k[piece.id], prof = sampleProfile(clay)
  dex.g[g.id] = (dex.g[g.id] || 0) + 1; dex.plays = (dex.plays || 0) + 1
  piece.saved = false
  if (!old || piece.q >= old.q) { dex.k[piece.id] = { name: '', g: g.id, q: piece.q, rank: piece.rank, prof, n: ((old && old.n) || 0) + 1 }; piece.saved = true }
  else old.n = (old.n || 0) + 1
  store.set('pot_dex_v1', dex)
  piece.newKind = newKind; piece.newGlaze = newGlaze
  renderResult()
  show('vRes'); tweenCam(resCam(), 1.1)
  $('inName').value = ''
  Snd.play('jingle', { vol: 0.6, jitter: 0 }); if (piece.rank >= 2 || k.r >= 3 || youhen) setTimeout(() => Snd.play('ding', { vol: 0.7, rate: 1.2, jitter: 0 }), 500)
  recEndAt = performance.now() + 3200
  updateDexN()
}
function renderResult() {
  const k = kindOf(piece.id), g = piece.glaze, T = L()
  $('rKind').textContent = kname(k)
  const seal = $('rSeal'); seal.textContent = T.rank[piece.rank]; seal.className = piece.rank === 3 ? 'mei' : ''
  $('rLine').textContent = kline(k)
  const meta = $('rMeta'); meta.innerHTML = ''
  const add = (t, c) => { const s = document.createElement('span'); s.textContent = t; if (c) s.className = c; meta.appendChild(s) }
  if (piece.newKind) add(T.fresh, 'nw')
  add(gname(g), 'gl'); if (piece.youhen) add(T.youhen, 'hen')
  for (const t of piece.traits.slice(0, 2)) add(T.traits[t])
  meta.appendChild(dexBtn)
  const kl = kname(k).length; $('rKind').style.fontSize = kl > 6 ? '22px' : kl > 4 ? '27px' : ''
  $('inName').placeholder = T.nameHolder
}

// 図鑑用の断面（28点）
function sampleProfile(c) {
  const n = 28, o = { h: +c.H.toFixed(2), f: +(c.open ? c.f : 1).toFixed(3), r: [], i: [] }
  for (let q = 0; q < n; q++) { const i = Math.round(q * (N - 1) / (n - 1)); o.r.push(+c.R[i].toFixed(2)); o.i.push(c.open && i / (N - 1) > c.f ? +c.Ri[i].toFixed(2) : 0) }
  return o
}
function potSVG(p, g, size = 62) {
  const maxR = Math.max(...p.r, 0.5), sc = Math.min(28 / maxR, 54 / p.h) * 1, cx = 32, base = 60
  const pts = p.r.map((r, q) => [cx + r * sc, base - p.h * sc * q / (p.r.length - 1)])
  const left = pts.map(a => [2 * cx - a[0], a[1]]).reverse()
  const id = 'g' + Math.random().toString(36).slice(2, 7)
  let d = 'M' + pts.map(a => a[0].toFixed(1) + ' ' + a[1].toFixed(1)).join('L') + 'L' + left.map(a => a[0].toFixed(1) + ' ' + a[1].toFixed(1)).join('L') + 'Z'
  let inner = ''
  if (p.i.some(v => v > 0)) {
    const ip = []; p.i.forEach((r, q) => { if (r > 0) ip.push([r, base - p.h * sc * q / (p.i.length - 1)]) })
    const top = ip[ip.length - 1]
    if (top) inner = `<ellipse cx="${cx}" cy="${top[1]}" rx="${(top[0] * sc).toFixed(1)}" ry="${Math.max(1.4, top[0] * sc * 0.28).toFixed(1)}" fill="rgba(0,0,0,.45)"/>`
  }
  return `<svg viewBox="0 0 64 64"><defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${g.a}"/><stop offset="1" stop-color="${g.b}"/></linearGradient></defs><ellipse cx="32" cy="61" rx="${Math.min(26, maxR * sc + 3)}" ry="2.2" fill="rgba(0,0,0,.35)"/><path d="${d}" fill="url(#${id})" stroke="rgba(0,0,0,.35)" stroke-width=".8"/>${inner}</svg>`
}

// ---------------- メインループ ----------------
let prevT = performance.now()
function frame(now) {
  requestAnimationFrame(frame)
  let dt = Math.min(0.05, (now - prevT) / 1000); prevT = now
  if (dbg.paused) { if (dbg.stepN > 0) { dt = 1 / 60; dbg.stepN-- } else dt = 0 }
  resize()
  if (camT < 1) { camT = Math.min(1, camT + dt / camDur); const e = camT * camT * (3 - 2 * camT); cam.d = camFrom.d + (camTo.d - camFrom.d) * e; cam.ty = camFrom.ty + (camTo.ty - camFrom.ty) * e; cam.el = camFrom.el + (camTo.el - camFrom.el) * e }
  placeCam()
  const sp = state === 'play' && !over ? speed : state === 'title' ? 0 : speed
  if (dt > 0) {
    if (state === 'play' && !over) {
      timeLeft -= dt
      if (timeLeft <= 0) { timeLeft = 0; endPlay() }
      omega += (SPEED[speed].omega - omega) * Math.min(1, dt * 4)
      if (touching && fin) {
        const from = last || fin, dist = Math.hypot(fin.fx - from.fx, fin.fy - from.fy), n = Math.max(1, Math.min(6, Math.ceil(dist / 0.07)))
        const before = clay.moved
        for (let s = 1; s <= n; s++) { const u = s / n; apply(clay, mode, from.fx + (fin.fx - from.fx) * u, from.fy + (fin.fy - from.fy) * u, dt / n, speed) }
        last = fin
        const rate = (clay.moved - before) / dt
        const rf = Math.round(fin.fy / clay.H * (N - 1))
        for (let i = Math.max(0, rf - 6); i <= Math.min(N - 1, rf + 6); i++) wet[i] = Math.min(1, wet[i] + dt * 2.2 * Math.exp(-(((i - rf) / 3) ** 2)))
        if (rate > 0.15 && now - lastSq > 260) { lastSq = now; Snd.play('sq', { vol: Math.min(0.5, 0.12 + rate * 0.12), rate: 0.9 + speed * 0.1, jitter: 0.1 }) }
      }
      step(clay, dt, speed)
    } else if (state === 'title' || over || state === 'fire' || state === 'res') { step(clay, dt, 1) }
    for (let i = 0; i < N; i++) wet[i] = Math.max(0, wet[i] - dt * 0.08)
    spinAmt += omega * dt
    wheelGroup.rotation.y = -spinAmt * Math.PI * 2
        potMesh.rotation.y = glaze ? -spinAmt * Math.PI * 2 : 0
    updateGeometry(glaze ? 0 : spinAmt)
  }
  // 時計
  if (state === 'play') {
    const n = Math.ceil(timeLeft); const el = $('clockN'); if (el.textContent !== String(n)) { el.textContent = n; el.classList.toggle('low', n <= 10) }
    $('clockBar').firstElementChild.style.transform = `scaleX(${timeLeft / TIME})`
    if (hintT > 0) { hintT -= dt; if (hintT <= 0) hintOff() }
  }
  renderer.render(scene, camera)
  recFrame(now)
}

// ---------------- 録画（作業の動画） ----------------
let rec = null, recChunks = [], recMime = '', recCanvas = null, recCtx = null, recEndAt = 0, recBlob = null, recStop = false
const MIMES = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
function startRec() {
  recBlob = null; recStop = false; recEndAt = 0
  try {
    if (!window.MediaRecorder) return
    recMime = MIMES.find(m => { try { return MediaRecorder.isTypeSupported(m) } catch (e) { return false } }) || ''
    if (!recMime) return
    recCanvas = recCanvas || Object.assign(document.createElement('canvas'), { width: 540, height: 960 })
    recCtx = recCanvas.getContext('2d')
    if (!recCanvas.captureStream) return
    recChunks = []
    rec = new MediaRecorder(recCanvas.captureStream(30), { mimeType: recMime, videoBitsPerSecond: 1600000 })
    rec.ondataavailable = e => { if (e.data && e.data.size) recChunks.push(e.data) }
    rec.onstop = () => { recBlob = recChunks.length ? new Blob(recChunks, { type: recMime.split(';')[0] }) : null; rec = null; window.__potRecDone = true }
    window.__potRecDone = false
    rec.start()
  } catch (e) { rec = null }
}
function recFrame(now) {
  if (!rec) return
  const g = recCtx, cw = 540, ch = 960
  const sw = canvas.width, sh = canvas.height, s = Math.max(cw / sw, ch / sh), dw = sw * s, dh = sh * s
  g.drawImage(canvas, (cw - dw) / 2, (ch - dh) / 2, dw, dh)
  // 画面の下に題名とタグ
  const grd = g.createLinearGradient(0, ch - 150, 0, ch); grd.addColorStop(0, 'rgba(20,12,6,0)'); grd.addColorStop(1, 'rgba(20,12,6,.75)')
  g.fillStyle = grd; g.fillRect(0, ch - 150, cw, 150)
  g.fillStyle = '#f6e9d0'; g.textAlign = 'center'; g.font = '900 34px "Hiragino Mincho ProN","Yu Mincho",serif'; g.fillText(lang === 'ja' ? 'ろくろ工房' : 'Wheel Studio', cw / 2, ch - 62)
  g.font = '600 20px system-ui,sans-serif'; g.fillStyle = '#ecc98f'; g.fillText(window.TAG + '  tom3games.com', cw / 2, ch - 28)
  if (state === 'play') { g.font = '900 54px "Hiragino Mincho ProN",serif'; g.textAlign = 'left'; g.fillStyle = '#f6e9d0'; g.fillText(String(Math.ceil(timeLeft)), 26, 78) }
  if (state === 'res' && piece) {
    const k = kindOf(piece.id); g.textAlign = 'center'; g.font = '900 64px "Hiragino Mincho ProN","Yu Mincho",serif'; g.fillStyle = '#fff3d8'; g.strokeStyle = 'rgba(30,15,5,.7)'; g.lineWidth = 8; g.lineJoin = 'round'
    g.strokeText(kname(k), cw / 2, 130); g.fillText(kname(k), cw / 2, 130)
    g.font = '700 24px system-ui,sans-serif'; g.lineWidth = 5; g.strokeText(gname(piece.glaze) + ' / ' + L().rank[piece.rank], cw / 2, 170); g.fillText(gname(piece.glaze) + ' / ' + L().rank[piece.rank], cw / 2, 170)
  }
  if (recEndAt && now > recEndAt && !recStop) { recStop = true; try { rec.stop() } catch (e) {} }
}

// ---------------- 図鑑 ----------------
function updateDexN() {
  const n = Object.keys(dex.k).length
  $('bDexN').textContent = n + '/' + KINDS.length; $('dexN').textContent = n + '/' + KINDS.length + '  ' + Object.keys(dex.g).length + '/' + GLAZES.length
  $('bDex2N').textContent = n + '/' + KINDS.length
}
let dexTab = 'k', dexBack = 'title'
function renderDex() {
  const pg = $('dexPage'); pg.innerHTML = ''
  $('tabK').className = dexTab === 'k' ? 'on' : ''; $('tabG').className = dexTab === 'g' ? 'on' : ''
  if (dexTab === 'k') {
    for (const k of KINDS) {
      const e = dex.k[k.id], d = document.createElement('div'); d.className = 'dc' + (e ? '' : ' no')
      if (e) { const g = GLAZES.find(x => x.id === e.g) || GLAZES[0]; d.innerHTML = potSVG(e.prof, g) + `<em>${kname(k)}</em>` + (e.name ? `<small>${esc(e.name)}</small>` : '') }
      else d.innerHTML = `<svg viewBox="0 0 64 64"><path d="M32 14c-8 0-12 7-12 14 0 5 3 7 3 12 0 4-3 7-3 10h24c0-3-3-6-3-10 0-5 3-7 3-12 0-7-4-14-12-14z" fill="rgba(255,236,206,.12)"/></svg><em>？</em>`
      pg.appendChild(d)
    }
  } else {
    for (const g of GLAZES) {
      const n = dex.g[g.id], d = document.createElement('div'); d.className = 'dc' + (n ? '' : ' no')
      d.innerHTML = n ? `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="24" fill="url(#gg${g.id})"/><defs><radialGradient id="gg${g.id}" cx=".35" cy=".28" r=".8"><stop offset="0" stop-color="${g.a}"/><stop offset="1" stop-color="${g.b}"/></radialGradient></defs></svg><em>${gname(g)}</em><small>x${n}</small>` : `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="24" fill="rgba(255,236,206,.12)"/></svg><em>？</em>`
      pg.appendChild(d)
    }
  }
}
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
function openDex(from) { dexBack = from; $('vDex').hidden = false; $('dexT').textContent = L().dexT; $('tabK').textContent = L().dexKinds; $('tabG').textContent = L().dexGlaze; $('bDexClose').textContent = L().back; renderDex(); updateDexN() }

// ---------------- 共有 ----------------
let card = null, cardKey = ''
function nameOf() { return ($('inName').value || '').trim() || kname(kindOf(piece.id)) }
async function makeCard() {
  const nm = nameOf(), key = nm + piece.id + piece.glaze.id + lang
  if (card && cardKey === key) return card
  const Wc = 1080, Hc = 1350, k = kindOf(piece.id)
  // 器だけを透明な背景で撮る
  const keep = { w: canvas.width, h: canvas.height, pr: renderer.getPixelRatio() }, bg = scene.background
  const vis = [wheelGroup.visible, pan.visible, table.visible, post.visible]
  wheelGroup.visible = pan.visible = table.visible = post.visible = false; scene.background = null
  renderer.setPixelRatio(1); renderer.setSize(Wc, 1000, false)
  const c2 = camera.clone(); c2.aspect = Wc / 1000; c2.fov = 30; c2.updateProjectionMatrix()
  const h = clay.H, rm = Math.max(...clay.R), t = Math.tan(THREE.MathUtils.degToRad(15)), d = Math.max(h * 1.3 / (2 * t), rm * 2.5 / (2 * t * c2.aspect), 8), el = 18 * Math.PI / 180
  c2.position.set(0, h / 2 + d * Math.sin(el), d * Math.cos(el)); c2.lookAt(0, h / 2, 0)
  const rot = potMesh.rotation.y; potMesh.rotation.y = 0.5
  renderer.setClearColor(0x000000, 0); renderer.render(scene, c2)
  const cv = document.createElement('canvas'); cv.width = Wc; cv.height = Hc
  const g = cv.getContext('2d')
  const bgG = g.createLinearGradient(0, 0, 0, Hc); bgG.addColorStop(0, '#f2e9d6'); bgG.addColorStop(1, '#dac7a2'); g.fillStyle = bgG; g.fillRect(0, 0, Wc, Hc)
  g.strokeStyle = 'rgba(38,61,99,.55)'; g.lineWidth = 4; g.strokeRect(36, 36, Wc - 72, Hc - 72)
  { const bp = new THREE.Vector3(0, 0, 0).project(c2), by = 40 + (1 - bp.y) / 2 * 1000, rr = Math.max(...clay.R) * 1.15 * 500 / (d * t); g.fillStyle = 'rgba(60,35,15,.25)'; g.beginPath(); g.ellipse(Wc / 2, by + 6, Math.min(rr, 420), Math.min(rr, 420) * 0.16, 0, 0, 7); g.fill() }
  g.drawImage(canvas, 0, 40, Wc, 1000)
  g.textAlign = 'center'; g.fillStyle = '#2b211a'
  let fs = 108; g.font = `900 ${fs}px "Hiragino Mincho ProN","Yu Mincho",serif`
  while (g.measureText(nm).width > Wc - 200 && fs > 48) { fs -= 6; g.font = `900 ${fs}px "Hiragino Mincho ProN","Yu Mincho",serif` }
  g.fillText(nm, Wc / 2, 1130)
  g.font = '600 44px "Hiragino Mincho ProN","Yu Mincho",serif'; g.fillStyle = '#4a3a2c'
  g.fillText(`${kname(k)}  /  ${gname(piece.glaze)}${piece.youhen ? '  (' + L().youhen + ')' : ''}`, Wc / 2, 1200)
  g.fillStyle = '#b13b27'; g.fillRect(Wc - 190, 70, 96, 96); g.fillStyle = '#fbeedd'; const rk = L().rank[piece.rank].slice(0, 6); g.font = `900 ${rk.length > 1 ? Math.max(26, Math.floor(88 / rk.length * (rk.length > 3 ? 1.35 : 1))) : 52}px "Hiragino Mincho ProN","Yu Mincho",serif`; g.fillText(rk, Wc - 142, 138)
  g.fillStyle = '#263d63'; g.font = '700 38px system-ui,sans-serif'; g.fillText(window.TAG, Wc / 2, 1282)
  g.font = '500 28px system-ui,sans-serif'; g.fillStyle = '#6a5a48'; g.textAlign = 'right'; g.fillText('tom3games.com', Wc - 70, 1318)
  g.textAlign = 'left'; g.font = '900 34px "Hiragino Mincho ProN",serif'; g.fillStyle = '#2b211a'; g.fillText(lang === 'ja' ? 'ろくろ工房' : 'Wheel Studio', 76, 120)
  // もとに戻す
  potMesh.rotation.y = rot; scene.background = bg; [wheelGroup.visible, pan.visible, table.visible, post.visible] = vis
  renderer.setClearColor(0x000000, 0); renderer.setPixelRatio(keep.pr); renderer.setSize(W, Hh, false)
  const blob = await new Promise(ok => cv.toBlob(ok, 'image/png'))
  card = { blob, url: URL.createObjectURL(blob), name: nm }; cardKey = key
  return card
}
function saveFile(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000) }
async function shareFile(blob, name, text) {
  const f = new File([blob], name, { type: blob.type })
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], text }); return true } catch (e) { if (e && e.name === 'AbortError') return true } }
  saveFile(blob, name); return false
}
function postText() { const T = L(), k = kindOf(piece.id); return T.shareText(nameOf()) + '\n' + kname(k) + ' / ' + gname(piece.glaze) + ' / ' + T.rank[piece.rank] + '\n' + window.TAG }
function openShare() {
  const T = L(); $('shareSheet').hidden = false
  $('bShX').textContent = T.shareX; $('bShImg').textContent = T.saveImg; $('bShVid').textContent = T.saveVid; $('bShClose').textContent = T.close
  $('bShVid').disabled = !recBlob; $('shareNote').textContent = recBlob ? '' : (rec ? '…' : T.noVid)
  if (!recBlob && rec) setTimeout(() => { if (!$('shareSheet').hidden) { $('bShVid').disabled = !recBlob; $('shareNote').textContent = recBlob ? '' : T.noVid } }, 3600)
  makeCard().catch(() => {})
}

// ---------------- 画面の文字 ----------------
function applyLang() {
  const T = L(); document.documentElement.lang = lang
  $('tT').textContent = T.title; $('tS').textContent = T.sub; $('bStart').textContent = T.start; $('bHowT').textContent = T.how; $('bDexT').textContent = T.dex
  $('bLang').textContent = T.lang; $('bDoneT').textContent = T.done; $('bAgain').textContent = T.again; $('fT').textContent = T.fireT; $('fS').textContent = T.fireS
  $('howT').textContent = T.howT; $('howNote').textContent = T.howNote; $('bHowClose').textContent = T.back
  $('howList').innerHTML = [1, 2, 3, 4].map(i => `<li><b>${T['how' + i]}</b><span>${T['how' + i + 's']}</span></li>`).join('')
  $('howCredit').textContent = 'Audio: Kenney / rubberduck / pickentcode (CC0), "WWS Fireoftheforge" Work With Sounds / La Fonderie (CC BY 4.0)'
  document.title = lang === 'ja' ? 'ろくろ工房｜陶芸ゲーム｜60秒で器を作る' : 'Wheel Studio | 60-second pottery game'
  $('inName').placeholder = T.nameHolder; $('hint').textContent = T.hint
  if (piece && state === 'res') renderResult()
  setSndIcon(); updateDexN()
}
const SND_ON = '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.8v12.4L7.5 14.5H4z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M17.8 6.6a7.6 7.6 0 0 1 0 10.8"/></svg>'
const SND_OFF = '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.8v12.4L7.5 14.5H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>'
function setSndIcon() { for (const id of ['bSnd', 'bSnd2']) { $(id).innerHTML = muted ? SND_OFF : SND_ON; $(id).setAttribute('aria-label', muted ? L().muteOn : L().muteOff) } }

// ---------------- ボタン ----------------
$('bStart').onclick = () => startPlay()
$('bAgain').onclick = () => { $('shareSheet').hidden = true; startPlay() }
$('bHow').onclick = () => { $('vHow').hidden = false }
$('bHowClose').onclick = () => { $('vHow').hidden = true }
$('bDex').onclick = () => openDex('title')
$('bDex2').onclick = () => openDex('res')
$('bDexClose').onclick = () => { $('vDex').hidden = true }
$('tabK').onclick = () => { dexTab = 'k'; renderDex() }
$('tabG').onclick = () => { dexTab = 'g'; renderDex() }
$('bLang').onclick = () => { lang = lang === 'ja' ? 'en' : 'ja'; store.set('pot_lang', lang); applyLang() }
for (const id of ['bSnd', 'bSnd2']) $(id).onclick = () => { muted = !muted; Snd.init(); Snd.setMute(muted); store.set('pot_mute', muted); setSndIcon() }
$('bSpeed').onclick = () => { Snd.init(); setSpeed((speed + 1) % 3) }
$('bDone').onclick = () => { if (state === 'play') endPlay() }
$('bDice').onclick = () => {
  const T = L(), k = kindOf(piece.id), pre = T.names[Math.floor(Math.random() * T.names.length)]
  $('inName').value = (pre + kname(k)).slice(0, 12); onName()
}
function onName() { if (piece && piece.saved && dex.k[piece.id]) { dex.k[piece.id].name = $('inName').value.trim().slice(0, 12); store.set('pot_dex_v1', dex) } card = null }
$('inName').oninput = onName
$('inName').onkeydown = e => { if (e.key === 'Enter') $('inName').blur() }
$('bPost').onclick = openShare
$('bShClose').onclick = () => { $('shareSheet').hidden = true }
$('bShX').onclick = async () => {
  const text = postText(), c = await makeCard()
  const f = new File([c.blob], 'pottery.png', { type: 'image/png' })
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], text }); return } catch (e) { if (e && e.name === 'AbortError') return } }
  saveFile(c.blob, 'pottery.png'); toast(lang === 'ja' ? '画像を保存しました。投稿に添付してください' : 'Image saved. Attach it to your post')
  window.open('https://x.com/intent/post?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(window.SITE), '_blank', 'noopener')
}
$('bShImg').onclick = async () => { const c = await makeCard(); await shareFile(c.blob, 'pottery.png', postText()) }
$('bShVid').onclick = async () => { if (!recBlob) return; const ext = recBlob.type.includes('mp4') ? 'mp4' : 'webm'; await shareFile(recBlob, 'pottery-making.' + ext, postText()) }

// ---------------- 起動 ----------------
function loading(p, t) { $('loadBar').firstElementChild.style.width = p + '%'; if (t) $('loadT').textContent = t }
async function boot() {
  loading(30, L().ready); applyLang(); setSpeed(1, false); updateGeometry(0)
  resize(); setCam(playCam()); placeCam()
  const ready = () => { loading(100); $('load').classList.add('off'); setTimeout(() => { $('load').hidden = true }, 600); toTitle(); window.__potReady = true }
  requestAnimationFrame(frame)
  // 最初の1コマを描いてから幕を上げる
  setTimeout(ready, 350)
}
document.addEventListener('visibilitychange', () => { prevT = performance.now() })
// 最初のタップで音を起こす
addEventListener('pointerdown', () => { Snd.init(); if (state === 'title' && !Snd.loops.bgm) Snd.loop('bgm', 'snd/bgm.mp3', 0.2, 1.2) }, { once: false, capture: true })
window.pot = {
  get state() { return state }, get clay() { return clay }, get piece() { return piece }, get speed() { return speed }, get over() { return over }, get timeLeft() { return timeLeft },
  dbg, toScreen, canvas, get dex() { return dex }, THREE, scene, camera, renderer, KINDS, GLAZES,
  cam, showGlaze(id) { updateGeometry(0); applyGlaze(GLAZES.find(g => g.id === id)) }, setTime(t) { timeLeft = t }, setClay(c) { clay = c; updateGeometry(0) }, startPlay, endPlay, chooseGlaze, setSpeed, get recBlob() { return recBlob }, get hasRec() { return !!rec }, makeCard, nameOf,
}
boot()
