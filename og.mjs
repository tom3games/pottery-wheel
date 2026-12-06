import './mute-auto.mjs'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
const ROOT = import.meta.dirname
const PORT = 5871
const srv = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } }); await new Promise(r => setTimeout(r, 500))
const b = await chromium.launch({ args: ['--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await (await b.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, locale: 'ja-JP' })).newPage()
await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => window.__potReady)
await p.addStyleTag({ content: '.view,.sheet,#tip,#toast{display:none!important}' })
await p.evaluate(async () => {
  const { N } = await import('./clay.js?v=1'); const c = pot.clay
  c.open = true; c.f = 0.07; c.H = 3.0; c.moved = 5
  for (let i = 0; i < N; i++) { const t = i / (N - 1); c.R[i] = t < 0.62 ? 0.5 + 0.62 * Math.sin(Math.PI * Math.pow(t / 0.62, 0.85) * 0.92) : 0.42 + 0.14 * (1 - (t - 0.62) / 0.38) + 0.06 * Math.sin((t - 0.62) * 20); c.Ri[i] = Math.max(0.03, c.R[i] - 0.13) }
  pot.dbg.paused = true; pot.setClay(c)
  pot.showGlaze('seiji')
  pot.cam.d = 12.5; pot.cam.ty = 1.3; pot.cam.el = 14; pot.cam.x = -2.6
})
await p.evaluate(() => { const d = document.createElement('div'); d.id = 'ogt'; d.innerHTML = '<div class="k">好きな形を、好きな色で</div><h1>ドキドキ陶芸体験</h1><div class="s">指でなぞって形を整える。触れば凹み、雑だとゆがみ、細いとちぎれる。釉薬を選んで窯で焼いて、名前をつけて見せ合おう</div><div class="t">#陶芸ろくろ遊戯</div>'; document.body.appendChild(d) })
await p.addStyleTag({ content: '#ogt{position:fixed;left:56px;top:92px;width:600px;color:#f6e9d0;font-family:"Hiragino Mincho ProN","Yu Mincho",serif;text-shadow:0 2px 14px rgba(0,0,0,.6);z-index:9}#ogt h1{margin:6px 0 18px;font-size:68px;line-height:1;letter-spacing:.04em;font-weight:900;white-space:nowrap}#ogt .k{font-size:28px;letter-spacing:.3em;color:#ecc98f}#ogt .s{font-size:23px;line-height:1.6;letter-spacing:.06em;width:470px}#ogt .t{margin-top:22px;font-size:26px;color:#ecc98f;letter-spacing:.1em;font-family:system-ui,sans-serif}' })
await p.evaluate(() => { pot.dbg.stepN = 2 }); await p.waitForTimeout(1500)
await p.screenshot({ path: ROOT + '/og.png' })
await b.close(); srv.kill()
