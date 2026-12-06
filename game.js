import * as THREE from './vendor/three.module.min.js'
import { N, SPEED, newClay, apply, step, startMode, classify, KINDS, kindOf, H0, RMAX, offAt, addDent, dentAt } from './clay.js?v=7'

const $ = id => document.getElementById(id)
const dexBtn = $('bDex2')
const TXT = window.TXT, GLAZES = window.GLAZES, REC_MAX = 75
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
// 作品棚（作った順に残す。前の図鑑の作品も引き継ぐ）
let shelf = store.get('pot_shelf_v1', null)
if (!shelf) {
  const old = store.get('pot_dex_v1', null); shelf = []
  if (old && old.k) for (const id in old.k) { const e = old.k[id]; if (e && e.prof) shelf.push({ k: id, g: e.g, rank: e.rank || 0, prof: e.prof, name: e.name || '', t: 0 }) }
  store.set('pot_shelf_v1', shelf)
}
const SHELF_MAX = 60

// ---------------- 音 ----------------
Snd.def({ slump: ['snd/slump1.mp3', 'snd/slump2.mp3'], plop: ['snd/plop1.mp3', 'snd/plop2.mp3'], splat: ['snd/splat1.mp3', 'snd/splat2.mp3'], sq: ['snd/sq1.mp3', 'snd/sq2.mp3', 'snd/sq3.mp3', 'snd/sq4.mp3', 'snd/sq5.mp3'], ding: 'snd/ding.mp3', ding2: 'snd/ding2.mp3', jingle: 'snd/jingle.mp3', crack: 'snd/crack.mp3', fire: 'snd/fire.mp3' })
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
  // 回しながら撫でた筋（横向き）と、泥水の薄いむら
  for (let i = 0; i < 40; i++) { const y = rnd() * 256; g.fillStyle = `rgba(70,45,30,${0.04 + rnd() * 0.06})`; g.fillRect(0, y, 256, 1 + rnd() * 3) }
  for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(255,240,225,${0.04 + rnd() * 0.05})`; g.beginPath(); g.ellipse(rnd() * 256, rnd() * 256, 10 + rnd() * 30, 2 + rnd() * 4, 0, 0, 7); g.fill() }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.repeat.set(2, 1); return t
}
// 泥の膜: 濡れた所は表面がてかる（clearcoat）
const clayMat = new THREE.MeshPhysicalMaterial({ map: clayTexture(), vertexColors: true, roughness: 0.7, clearcoat: 0.5, clearcoatRoughness: 0.32, side: THREE.DoubleSide })
const glazeMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide })
const potMesh = new THREE.Mesh(geo, clayMat); potMesh.castShadow = true; potMesh.receiveShadow = true; potMesh.frustumCulled = false
scene.add(potMesh)

const DRY = new THREE.Color('#94725a'), WET = new THREE.Color('#5c3f2d'), tmpC = new THREE.Color()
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
const offX = new Float32Array(ROWS), offZ = new Float32Array(ROWS), lob2 = new Float32Array(ROWS), lob3 = new Float32Array(ROWS), rowI = new Int16Array(ROWS)
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3()
// 断面を回して形にする。ゆがみ（e2/e3）・中心のずれ・傾きもここで足す。器はろくろと一緒に回る
function updateGeometry() {
  buildProfile(clay)
  const c = clay, H = c.H, floorI = c.open ? Math.min(N - 1, Math.round(c.f * (N - 1))) : N - 1
  for (let j = 0; j < ROWS; j++) {
    const i = j < N ? j : (c.open && (2 * N - 1 - j) / (N - 1) > c.f ? 2 * N - 1 - j : floorI)
    rowI[j] = i; const o = offAt(c, i); offX[j] = o[0]; offZ[j] = o[1]; lob2[j] = c.e2[i]; lob3[j] = c.e3[i]
  }
  for (let j = 0; j < ROWS; j++) {
    const i = rowI[j], ph = c.tw * i
    const r = profile[j * 2] + (j < N ? c.rib[i] : 0), y = profile[j * 2 + 1]
    const w = j < N ? wet[j] * 0.8 : 0.1
    for (let k = 0; k <= SEG; k++) {
      const a = (k / SEG) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), v = j * (SEG + 1) + k
      const rr = r * (1 + lob2[j] * Math.cos(2 * a + c.p2 + ph) + lob3[j] * Math.cos(3 * a + c.p3 + ph)) - (j < N && c.dents.length ? dentAt(c, i, a) : 0)
      // 口の縁の波（上ほど大きい）
      const tt = i / (N - 1), rw = tt > 0.7 ? c.rim * ((tt - 0.7) / 0.3) ** 2 * (Math.cos(2 * a + c.pr) * 0.6 + Math.cos(3 * a + c.pr * 1.7) * 0.4) * Math.min(1, H * 0.35) : 0
      pos[v * 3] = rr * ca + offX[j]; pos[v * 3 + 1] = y + rw; pos[v * 3 + 2] = rr * sa + offZ[j]
      if (j >= N && r < 0.02) { uvs[v * 2] = pos[v * 3] * 0.4; uvs[v * 2 + 1] = pos[v * 3 + 2] * 0.4 } else { uvs[v * 2] = k / SEG; uvs[v * 2 + 1] = y * 0.5 }
      if (!glaze) { tmpC.copy(DRY).lerp(WET, w); col[v * 3] = tmpC.r; col[v * 3 + 1] = tmpC.g; col[v * 3 + 2] = tmpC.b }
    }
  }
  // 法線: 隣の点から出す（ゆがんだ面にも光が合う）。向きは断面の法線にそろえる
  for (let j = 0; j < ROWS; j++) {
    const pj = Math.max(0, j - 1), nj = Math.min(ROWS - 1, j + 1)
    const tx = profile[nj * 2] - profile[pj * 2], ty = profile[nj * 2 + 1] - profile[pj * 2 + 1], len = Math.hypot(tx, ty)
    let nr = 0, ny = 1
    if (len > 1e-5) { nr = ty / len; ny = -tx / len }
    for (let k = 0; k <= SEG; k++) {
      const v = j * (SEG + 1) + k, kp = (k === 0 ? SEG - 1 : k - 1), kn = (k === SEG ? 1 : k + 1)
      const a = (k / SEG) * Math.PI * 2, ax = nr * Math.cos(a), az = nr * Math.sin(a)
      const p1 = (j * (SEG + 1) + kp) * 3, p2 = (j * (SEG + 1) + kn) * 3, q1 = (pj * (SEG + 1) + k) * 3, q2 = (nj * (SEG + 1) + k) * 3
      _a.set(pos[p2] - pos[p1], pos[p2 + 1] - pos[p1 + 1], pos[p2 + 2] - pos[p1 + 2])
      _b.set(pos[q2] - pos[q1], pos[q2 + 1] - pos[q1 + 1], pos[q2 + 2] - pos[q1 + 2])
      _n.crossVectors(_a, _b)
      const l = _n.length()
      if (l < 1e-6) { _n.set(ax, ny, az) } else { _n.multiplyScalar(1 / l); if (_n.x * ax + _n.y * ny + _n.z * az < 0) _n.negate() }
      nor[v * 3] = _n.x; nor[v * 3 + 1] = _n.y; nor[v * 3 + 2] = _n.z
    }
  }
  geo.attributes.position.needsUpdate = true; geo.attributes.normal.needsUpdate = true; geo.attributes.uv.needsUpdate = true
  if (!glaze) geo.attributes.color.needsUpdate = true
}

// ---------------- 泥はね・ちぎれた塊 ----------------
const MUD_N = 160
const mudMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 10, 6), new THREE.MeshStandardMaterial({ color: 0x46301f, roughness: 0.3 }), MUD_N)
mudMesh.frustumCulled = false; mudMesh.count = 0; scene.add(mudMesh)
const mud = []   // { x,y,z, vx,vy,vz, m: 0飛ぶ/1台に付く/2受け皿に付く, ang, rad, life, s }
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _sv = new THREE.Vector3(), _pv = new THREE.Vector3()
function spawnMud(px, py, side, n, sp) {
  for (let q = 0; q < n; q++) {
    if (mud.length >= MUD_N) mud.shift()
    const out = 0.6 + Math.random() * 1.2, tang = (1.2 + Math.random() * 2.2) * (0.6 + sp * 0.5)
    mud.push({ x: px, y: py, z: 0.05, vx: side * out, vy: 0.6 + Math.random() * 1.6, vz: tang * side, m: 0, ang: 0, rad: 0, life: 6 + Math.random() * 4, s: 0.5 + Math.random() * 0.9 })
  }
}
function stepMud(dt, wheelA) {
  let n = 0
  for (let q = mud.length - 1; q >= 0; q--) {
    const p = mud[q]
    if (p.m === 0) {
      p.vy -= 9.8 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt
      const r = Math.hypot(p.x, p.z)
      if (r < 2.3 && p.y <= 0.02 && r > 0.2) { p.m = 1; p.y = 0.02; p.rad = r; p.ang = Math.atan2(p.z, p.x) - wheelA }
      else if (r < 2.85 && p.y <= -0.24) { p.m = 2; p.y = -0.24 }
      else if (p.y < -0.6) { mud.splice(q, 1); continue }
    } else if (p.m === 1) { const a = p.ang + wheelA; p.x = Math.cos(a) * p.rad; p.z = Math.sin(a) * p.rad }
    if (p.m) { p.life -= dt; if (p.life <= 0) { mud.splice(q, 1); continue } }
  }
  for (const p of mud) {
    const sc = p.s * (p.m ? 1.3 : 1) * Math.min(1, p.m ? p.life / 1.5 : 1)
    _sv.set(sc * (p.m ? 1.4 : 1), sc * (p.m ? 0.35 : 1), sc * (p.m ? 1.4 : 1)); _pv.set(p.x, p.y, p.z)
    _m4.compose(_pv, _q, _sv); mudMesh.setMatrixAt(n++, _m4)
  }
  mudMesh.count = n; mudMesh.instanceMatrix.needsUpdate = true
}
const chunks = []
function dropChunk(ev) {
  const ch = ev.chunk, pts = []
  for (let q = 0; q < ch.r.length; q++) pts.push(new THREE.Vector2(Math.max(0.01, ch.r[q]), ch.y[q]))
  const hasIn = ch.ri.some(v => v > 0.02)
  if (hasIn) { for (let q = ch.r.length - 1; q >= 0; q--) if (ch.ri[q] > 0.02) pts.push(new THREE.Vector2(ch.ri[q], ch.y[q])); pts.push(new THREE.Vector2(0.001, ch.floor != null ? ch.floor : ch.y[ch.y.length - 1] * 0.5)) }
  else pts.push(new THREE.Vector2(0.001, ch.y[ch.y.length - 1]))
  pts.unshift(new THREE.Vector2(0.001, 0))
  const g = new THREE.LatheGeometry(pts, 32); g.computeBoundingBox()
  const cy = (g.boundingBox.max.y) / 2; g.translate(0, -cy, 0)
  const mat = clayMat.clone(); mat.vertexColors = false; mat.color.copy(WET).lerp(DRY, 0.4)
  const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true
  // 手前に倒すと画面をふさぐので、横の奥へ倒す
  const side = Math.random() < 0.5 ? -1 : 1
  m.position.set(ch.off[0], ev.y0 + cy, ch.off[1]); scene.add(m)
  const hh = g.boundingBox.max.y - g.boundingBox.min.y
  chunks.push({ m, vx: side * (1.6 + Math.random() * 0.8), vy: 0.9, vz: -(0.8 + Math.random() * 0.6), wx: (Math.random() - 0.5) * 6, wz: side * -(3 + Math.random() * 3), half: Math.max(0.12, Math.min(hh / 2, 1.2)), rest: false, sq: 1 })
  if (chunks.length > 4) { const o = chunks.shift(); scene.remove(o.m); o.m.geometry.dispose() }
}
function stepChunks(dt) {
  for (const c of chunks) {
    if (c.rest) { c.sq += (1 - c.sq) * Math.min(1, dt * 6); c.m.scale.set(1 + (1 - c.sq) * 0.4, c.sq, 1 + (1 - c.sq) * 0.4); continue }
    c.vy -= 9.8 * dt; c.m.position.x += c.vx * dt; c.m.position.y += c.vy * dt; c.m.position.z += c.vz * dt
    c.m.rotation.x += c.wx * dt; c.m.rotation.z += c.wz * dt
    const r = Math.hypot(c.m.position.x, c.m.position.z), floor = r < 2.35 ? 0 : r < 2.85 ? -0.24 : -0.52
    if (c.m.position.y - c.half * 0.55 <= floor) {
      c.m.position.y = floor + c.half * 0.55
      Snd.play('splat', { vol: Math.min(0.9, 0.3 + Math.abs(c.vy) * 0.12), rate: 0.8, jitter: 0.08 })
      for (let q = 0; q < 6; q++) spawnMud(c.m.position.x, floor + 0.1, Math.random() < 0.5 ? -1 : 1, 1, 1)
      if (Math.abs(c.vy) < 2.2) { c.rest = true; c.sq = 0.6; c.m.rotation.x = Math.round(c.m.rotation.x / (Math.PI / 2)) * (Math.PI / 2); c.m.rotation.z = Math.PI / 2 * (Math.random() < 0.5 ? 1 : -1) }
      else { c.vy = -c.vy * 0.3; c.vx *= 0.6; c.vz *= 0.6; c.wx *= 0.5; c.wz *= 0.5 }
    }
  }
}
function clearChunks() { for (const c of chunks) { scene.remove(c.m); c.m.geometry.dispose() } chunks.length = 0; mud.length = 0 }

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
function setCam(c) { cam.d = c.d; cam.ty = c.ty; cam.el = c.el; camT = 1 }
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
  touching = true; jerk = 0; pid = e.pointerId; try { canvas.setPointerCapture(pid) } catch (_) {}
  // 押してすぐ離したらタップ（その場にへこみ）。少し押し続けるか動かしたら、なぞる操作になる
  armed = false; downAt = performance.now(); p0 = p
  fin = p; last = p; mode = startMode(clay, p.fx, p.fy); hintOff()
  tip.style.left = e.clientX + 'px'; tip.style.top = e.clientY + 'px'; tip.classList.add('on')
  e.preventDefault()
})
canvas.addEventListener('pointermove', e => {
  if (!touching || e.pointerId !== pid) return
  const p = toPlane(e.clientX, e.clientY); if (p) fin = p
  tip.style.left = e.clientX + 'px'; tip.style.top = e.clientY + 'px'
})
const release = e => {
  if (e.pointerId !== pid) return
  if (touching && !armed && e.type === 'pointerup' && state === 'play' && !over && p0) tapDent(p0)
  touching = false; mode = null; tip.classList.remove('on')
}
let armed = false, downAt = 0, p0 = null
function tapDent(p) {
  const H = clay.H, i = p.fy / H * (N - 1)
  if (i < -0.5 || i > N - 0.5) return
  const ii = Math.max(0, Math.min(N - 1, Math.round(i))), R = clay.R[ii], o = offAt(clay, ii)
  // 回っている器の上で、指が当たった所の角度（器の向きに直す）
  const fx = p.fx - o[0]; if (Math.abs(fx) > R + 0.12) return
  const z = Math.sqrt(Math.max(0, R * R - fx * fx)), world = Math.atan2(z, Math.max(-R, Math.min(R, fx)))
  addDent(clay, Math.max(0, Math.min(N - 1, i)), world - spinAmt * Math.PI * 2, 0.08)
  wet[ii] = Math.min(1, wet[ii] + 0.5)
  Snd.play('sq', { vol: 0.32, rate: 1.15, jitter: 0.1 })
  spawnMud(Math.sign(fx || 1) * Math.min(R, Math.abs(fx) + 0.05), Math.max(0.05, p.fy), Math.sign(fx || 1), 2, speed)
}
canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release)

// ---------------- 状態 ----------------
let jerk = 0, mudAcc = 0
let state = 'boot', over = false, playT = 0, hintT = 0, omega = SPEED[1].omega, lastSq = 0, spinAmt = 0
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
  clay = newClay(); wet.fill(0.55); clearGlaze(); clearChunks(); updateGeometry(); piece = null
}
function toTitle() {
  stopFire(0.2)
  state = 'title'; over = false; resetClay(); show('vTitle'); setCam(playCam()); omega = 0.8
  Snd.loop('bgm', 'snd/bgm.mp3', 0.2, 1.2); Snd.loop('wheel', null)
}
function startPlay() {
  Snd.init(); stopFire(0.2)
  resetClay(); state = 'play'; over = false; playT = 0; hintT = 4.2
  show('vPlay'); $('hint').classList.remove('off'); $('hint').textContent = L().hint
  setCam(playCam()); setSpeed(speed, false); Snd.loop('bgm', 'snd/bgm.mp3', 0.12, 0.8)
  $('kiln').classList.remove('on')
  startRec()
}
function hintOff() { $('hint').classList.add('off') }

// できた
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
  glazeChoices = GLAZES.filter(g => !g.old)
  const box = $('glz'); box.innerHTML = ''
  for (const g of glazeChoices) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'gz'; b.dataset.g = g.id
    b.innerHTML = `<i style="background:radial-gradient(circle at 35% 28%,${g.a},${g.b} 82%)"></i><span>${gname(g)}</span>`
    b.onclick = () => chooseGlaze(g)
    box.appendChild(b)
  }
  Snd.duck(0.5, 1)
}
let firing = false, fireSrc = null
// 窯の音（17秒ある）は焼き上がりで止める（2026-12-06 本人「パチパチが止まらない」）
function stopFire(fade = 0.7) { const s0 = fireSrc; fireSrc = null; if (!s0 || !Snd.ctx) return; try { const g = s0._g, t = Snd.ctx.currentTime; if (g) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0.0001, t + fade) } s0.stop(t + fade + 0.05) } catch (e) {} }
function chooseGlaze(g) {
  if (firing) return; firing = true
  $('vFire').hidden = true
  updateGeometry(); applyGlaze(g)
  $('kiln').classList.add('on'); fireSrc = Snd.play('fire', { vol: 0.9, jitter: 0, room: 0.2 }); Snd.duck(0.3, 3)
  setTimeout(() => { $('kiln').classList.remove('on') }, 2000)
  setTimeout(() => {
    const f = $('flash'); f.style.visibility = 'visible'; f.style.transition = 'none'; f.style.opacity = 0.9; requestAnimationFrame(() => { f.style.transition = 'opacity 1.1s'; f.style.opacity = 0 }); setTimeout(() => { f.style.visibility = 'hidden' }, 1300)
    reveal(g); firing = false
  }, 2700)
}
function reveal(g) {
  stopFire()
  state = 'res'; omega = 0.3
  const k = kindOf(piece.id)
  piece.glaze = g; piece.name = ''
  // 作品棚に置く（新しい順・多すぎたら古い方から下げる）
  piece.entry = { k: piece.id, g: g.id, rank: piece.rank, prof: sampleProfile(clay), name: '', t: Date.now() }
  shelf.unshift(piece.entry); if (shelf.length > SHELF_MAX) shelf.length = SHELF_MAX
  store.set('pot_shelf_v1', shelf)
  if (rec && rec.state === 'paused') try { rec.resume() } catch (e) {}
  renderResult()
  show('vRes'); tweenCam(resCam(), 1.1)
  $('inName').value = ''
  Snd.play('jingle', { vol: 0.6, jitter: 0 }); if (piece.rank >= 2 || k.r >= 3) setTimeout(() => Snd.play('ding', { vol: 0.7, rate: 1.2, jitter: 0 }), 500)
  recEndAt = performance.now() + 3200
  updateShelfN()
}
function renderResult() {
  const g = piece.glaze, T = L()
  showName()
  const seal = $('rSeal'); seal.textContent = T.rank[piece.rank]; seal.className = piece.rank === 3 ? 'mei' : ''
  $('rLine').textContent = ''
  const meta = $('rMeta'); meta.innerHTML = ''
  const add = (t, c) => { const s = document.createElement('span'); s.textContent = t; if (c) s.className = c; meta.appendChild(s) }
  add(gname(g), 'gl')
  for (const t of piece.traits.slice(0, 2)) add(T.traits[t])
  meta.appendChild(dexBtn)
  $('inName').placeholder = T.nameHolder
}

// 作品棚用の断面（28点）
function sampleProfile(c) {
  const n = 28, o = { h: +c.H.toFixed(2), f: +(c.open ? c.f : 1).toFixed(3), r: [], i: [], l: +(piece && piece.m ? piece.m.lean : 0).toFixed(3) }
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
  return `<svg viewBox="0 0 64 64"><defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${g.a}"/><stop offset="1" stop-color="${g.b}"/></linearGradient></defs><ellipse cx="32" cy="61" rx="${Math.min(26, maxR * sc + 3)}" ry="2.2" fill="rgba(0,0,0,.35)"/><g transform="translate(${cx} ${base}) skewX(${(-Math.min(0.5, p.l || 0) * 55).toFixed(1)}) translate(${-cx} ${-base})"><path d="${d}" fill="url(#${id})" stroke="rgba(0,0,0,.35)" stroke-width=".8"/>${inner}</g></svg>`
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
      playT += dt
      // 動画は長くなりすぎないよう途中で止め、焼き上がりから再開する
      if (rec && playT > REC_MAX && rec.state === 'recording') try { rec.pause() } catch (e) {}
      omega += (SPEED[speed].omega - omega) * Math.min(1, dt * 4)
      if (touching && fin && !armed && (now - downAt > 140 || Math.hypot(fin.fx - p0.fx, fin.fy - p0.fy) > 0.12)) { armed = true; last = fin }
      if (touching && fin && armed) {
        const from = last || fin, dist = Math.hypot(fin.fx - from.fx, fin.fy - from.fy), n = Math.max(1, Math.min(6, Math.ceil(dist / 0.07)))
        const before = clay.moved
        jerk += (dist / Math.max(dt, 1e-3) - jerk) * Math.min(1, dt * 12)
        for (let s = 1; s <= n; s++) { const u = s / n; apply(clay, mode, from.fx + (fin.fx - from.fx) * u, from.fy + (fin.fy - from.fy) * u, dt / n, speed, jerk) }
        last = fin
        const rate = (clay.moved - before) / dt
        const rf = Math.round(fin.fy / clay.H * (N - 1))
        for (let i = Math.max(0, rf - 6); i <= Math.min(N - 1, rf + 6); i++) wet[i] = Math.min(1, wet[i] + dt * 2.2 * Math.exp(-(((i - rf) / 3) ** 2)))
        if (rate > 0.15 && now - lastSq > 260) { lastSq = now; Snd.play('sq', { vol: Math.min(0.5, 0.12 + rate * 0.12), rate: 0.9 + speed * 0.1, jitter: 0.1 }) }
        // 泥はね: 触っている所から、回る向きへ飛ぶ。速いほど多い
        mudAcc += dt * Math.min(30, rate * 6 + jerk * 1.5) * [0.25, 1, 2.2][speed]
        if (mode !== 'open' && mudAcc >= 1) { const k = Math.floor(mudAcc); mudAcc -= k; const i = Math.max(0, Math.min(N - 1, Math.round(fin.fy / clay.H * (N - 1)))); spawnMud(Math.sign(fin.fx || 1) * clay.R[i], Math.min(clay.H, Math.max(0.05, fin.fy)), Math.sign(fin.fx || 1), Math.min(4, k), speed) }
      }
      step(clay, dt, speed)
      for (const ev of clay.ev) {
        if (ev.type === 'break') {
          // ちぎれた: 指を離させて、上の塊を落とす
          dropChunk(ev); Snd.play('plop', { vol: 0.8, jitter: 0.06 }); touching = false; mode = null; tip.classList.remove('on')
          for (let q = 0; q < 10; q++) spawnMud(ev.chunk.off[0], ev.y0, Math.random() < 0.5 ? -1 : 1, 1, 1)
        } else if (ev.type === 'slump') Snd.play('slump', { vol: 0.7, rate: 0.85, jitter: 0.05 })
        else if (ev.type === 'flop') Snd.play('sq', { vol: 0.35, rate: 0.8, jitter: 0.1 })
      }
      clay.ev.length = 0
    } else if (state === 'title' || over || state === 'fire' || state === 'res') { if (state === 'title') step(clay, dt, 1); clay.ev.length = 0 }   // できた後は形を止める（判定した形と焼く形をそろえる）
    for (let i = 0; i < N; i++) wet[i] = Math.max(0.35, wet[i] - dt * 0.06)   // 粘土はいつも少し湿っている
    spinAmt += omega * dt
    wheelGroup.rotation.y = -spinAmt * Math.PI * 2
    potMesh.rotation.y = -spinAmt * Math.PI * 2
    if (!glaze) updateGeometry()
    stepMud(dt, spinAmt * Math.PI * 2); stepChunks(dt)
    // 濡れている所が多いほど、てかる
    if (!glaze) { let ws = 0; for (let i = 0; i < N; i++) ws += wet[i]; { const wv = Math.min(1, Math.max(0, ws / N - 0.3) * 2); clayMat.roughness = 0.7 - 0.35 * wv; clayMat.clearcoat = 0.35 + 0.6 * wv } }
  }
  if (state === 'play') {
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
  g.fillStyle = '#f6e9d0'; g.textAlign = 'center'; g.font = '900 34px "Hiragino Mincho ProN","Yu Mincho",serif'; g.fillText(lang === 'ja' ? 'ドキドキ陶芸体験' : 'Wheel Studio', cw / 2, ch - 62)
  g.font = '600 20px system-ui,sans-serif'; g.fillStyle = '#ecc98f'; g.fillText(window.TAG + '  tom3games.com', cw / 2, ch - 28)
  if (state === 'res' && piece) {
    const nm = nameOf(); g.textAlign = 'center'; g.font = '900 64px "Hiragino Mincho ProN","Yu Mincho",serif'; g.fillStyle = '#fff3d8'; g.strokeStyle = 'rgba(30,15,5,.7)'; g.lineWidth = 8; g.lineJoin = 'round'
    g.strokeText(nm, cw / 2, 130); g.fillText(nm, cw / 2, 130)
    g.font = '700 24px system-ui,sans-serif'; g.lineWidth = 5; g.strokeText(gname(piece.glaze) + ' / ' + L().rank[piece.rank], cw / 2, 170); g.fillText(gname(piece.glaze) + ' / ' + L().rank[piece.rank], cw / 2, 170)
  }
  if (recEndAt && now > recEndAt && !recStop) { recStop = true; try { rec.stop() } catch (e) {} }
}

// ---------------- 作品棚 ----------------
function updateShelfN() {
  const n = String(shelf.length)
  $('bDexN').textContent = n; $('dexN').textContent = n; $('bDex2N').textContent = n
}
function renderShelf() {
  const pg = $('dexPage'); pg.innerHTML = ''
  if (!shelf.length) { const d = document.createElement('p'); d.className = 'dexEmpty'; d.textContent = L().shelfEmpty; pg.appendChild(d); return }
  for (const e of shelf) {
    const k = kindOf(e.k), g = GLAZES.find(x => x.id === e.g) || GLAZES[0], d = document.createElement('div'); d.className = 'dc'
    d.innerHTML = potSVG(e.prof, g) + `<em>${esc(e.name || L().untitled)}</em><small>${esc(gname(g))}</small>`
    pg.appendChild(d)
  }
}
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
function openShelf() { $('vDex').hidden = false; $('dexT').textContent = L().dexT; $('bDexClose').textContent = L().back; renderShelf(); updateShelfN() }

// ---------------- 共有 ----------------
let card = null, cardKey = ''
// 名前は本人がつける。形から自動で「ピサの斜塔」などは付けない（2026-12-06 本人）。空なら「名もなき作品」
function nameOf() { return ($('inName').value || '').trim() || L().untitled }
function showName() {
  const typed = ($('inName').value || '').trim(), el = $('rKind')
  el.textContent = typed || L().untitled; el.classList.toggle('blank', !typed)
  const n = el.textContent.length; el.style.fontSize = n > 10 ? '19px' : n > 8 ? '22px' : n > 5 ? '27px' : ''; el.style.letterSpacing = n > 8 ? '.02em' : ''
}
async function makeCard() {
  const nm = nameOf(), key = nm + piece.id + piece.glaze.id + lang
  if (card && cardKey === key) return card
  const Wc = 1080, Hc = 1350, k = kindOf(piece.id)
  // 器だけを透明な背景で撮る
  const keep = { w: canvas.width, h: canvas.height, pr: renderer.getPixelRatio() }, bg = scene.background
  const vis = [wheelGroup.visible, pan.visible, table.visible, post.visible, mudMesh.visible]
  wheelGroup.visible = pan.visible = table.visible = post.visible = mudMesh.visible = false; scene.background = null
  for (const c of chunks) c.m.visible = false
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
  g.fillText(`${gname(piece.glaze)}  /  ${L().rank[piece.rank]}`, Wc / 2, 1200)
  g.fillStyle = '#b13b27'; g.fillRect(Wc - 190, 70, 96, 96); g.fillStyle = '#fbeedd'; const rk = L().rank[piece.rank].slice(0, 6); g.font = `900 ${rk.length > 1 ? Math.max(26, Math.floor(88 / rk.length * (rk.length > 3 ? 1.35 : 1))) : 52}px "Hiragino Mincho ProN","Yu Mincho",serif`; g.fillText(rk, Wc - 142, 138)
  g.fillStyle = '#263d63'; g.font = '700 38px system-ui,sans-serif'; g.fillText(window.TAG, Wc / 2, 1282)
  g.font = '500 28px system-ui,sans-serif'; g.fillStyle = '#6a5a48'; g.textAlign = 'right'; g.fillText('tom3games.com', Wc - 70, 1318)
  g.textAlign = 'left'; g.font = '900 34px "Hiragino Mincho ProN",serif'; g.fillStyle = '#2b211a'; g.fillText(lang === 'ja' ? 'ドキドキ陶芸体験' : 'Wheel Studio', 76, 120)
  // もとに戻す
  potMesh.rotation.y = rot; scene.background = bg; [wheelGroup.visible, pan.visible, table.visible, post.visible, mudMesh.visible] = vis; for (const c of chunks) c.m.visible = true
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
function postText() { const T = L(); return T.shareText(nameOf()) + '\n' + gname(piece.glaze) + ' / ' + T.rank[piece.rank] + '\n' + window.TAG }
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
  document.title = lang === 'ja' ? 'ドキドキ陶芸体験｜陶芸ゲーム｜好きな器を自由に作る' : 'Wheel Studio | Free pottery wheel game'
  $('inName').placeholder = T.nameHolder; $('hint').textContent = T.hint
  if (piece && state === 'res') renderResult()
  setSndIcon(); updateShelfN()
}
const SND_ON = '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.8v12.4L7.5 14.5H4z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M17.8 6.6a7.6 7.6 0 0 1 0 10.8"/></svg>'
const SND_OFF = '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.8v12.4L7.5 14.5H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>'
function setSndIcon() { for (const id of ['bSnd', 'bSnd2']) { $(id).innerHTML = muted ? SND_OFF : SND_ON; $(id).setAttribute('aria-label', muted ? L().muteOn : L().muteOff) } }

// ---------------- ボタン ----------------
$('bStart').onclick = () => startPlay()
$('bAgain').onclick = () => { $('shareSheet').hidden = true; startPlay() }
$('bHow').onclick = () => { $('vHow').hidden = false }
$('bHowClose').onclick = () => { $('vHow').hidden = true }
$('bDex').onclick = () => openShelf()
$('bDex2').onclick = () => openShelf()
$('bDexClose').onclick = () => { $('vDex').hidden = true }
$('bLang').onclick = () => { lang = lang === 'ja' ? 'en' : 'ja'; store.set('pot_lang', lang); applyLang() }
for (const id of ['bSnd', 'bSnd2']) $(id).onclick = () => { muted = !muted; Snd.init(); Snd.setMute(muted); store.set('pot_mute', muted); setSndIcon() }
$('bSpeed').onclick = () => { Snd.init(); setSpeed((speed + 1) % 3) }
$('bDone').onclick = () => { if (state === 'play') endPlay() }
$('bDice').onclick = () => {
  const T = L(), pick = a => a[Math.floor(Math.random() * a.length)]
  $('inName').value = (pick(T.names) + pick(T.nouns)).slice(0, 12); onName()
}
function onName() { if (piece) showName(); if (piece && piece.entry) { piece.entry.name = $('inName').value.trim().slice(0, 12); store.set('pot_shelf_v1', shelf) } card = null }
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
  loading(30, L().ready); applyLang(); setSpeed(1, false); updateGeometry()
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
  get state() { return state }, get clay() { return clay }, get piece() { return piece }, get speed() { return speed }, get over() { return over }, get playT() { return playT }, set playT(v) { playT = v }, get recState() { return rec ? rec.state : '' },
  dbg, toScreen, canvas, get shelf() { return shelf }, THREE, scene, camera, renderer, KINDS, GLAZES,
  cam, showGlaze(id) { updateGeometry(); applyGlaze(GLAZES.find(g => g.id === id)) }, setClay(c) { clay = c; updateGeometry() }, startPlay, endPlay, chooseGlaze, setSpeed, get recBlob() { return recBlob }, get hasRec() { return !!rec }, get fireOn() { return !!fireSrc }, get chunks() { return chunks.length }, get mud() { return mud.length }, makeCard, nameOf,
}
boot()
