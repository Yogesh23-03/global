// Playwright demo video recorder (1920x1080, deterministic seed, fake cursor + click ripples).
// Usage:
//   npm run demo:record                  # record all roles + master
//   npm run demo:record -- --role=hospital
import fs from 'node:fs'
import path from 'node:path'

const args = Object.fromEntries(process.argv.slice(2).map(a => {
  const m = a.match(/^--([^=]+)(=(.*))?$/)
  return m ? [m[1], m[3] ?? true] : []
}))
const WEB = args.web || process.env.BPX_WEB || 'http://localhost:3000'
const API = args.api || process.env.BPX_API || 'http://localhost:8000'
const ONLY_ROLE = args.role || ''

const OUT_PUBLIC = path.resolve('public/demos')
const OUT_DOCS = path.resolve('docs/demo-videos')
fs.mkdirSync(OUT_PUBLIC, { recursive: true })
fs.mkdirSync(OUT_DOCS, { recursive: true })

const rolesCfg = JSON.parse(fs.readFileSync('demo-videos/scripts/roles.json', 'utf8'))
const masterCfg = JSON.parse(fs.readFileSync('demo-videos/scripts/master.json', 'utf8'))
const targets = ONLY_ROLE
  ? (ONLY_ROLE === 'master' ? [['master', masterCfg]] : [[ONLY_ROLE, rolesCfg[ONLY_ROLE]]])
  : [...Object.entries(rolesCfg), ['master', masterCfg]]

if (targets.some(([, v]) => !v)) {
  console.error(`Unknown role: ${ONLY_ROLE}`)
  process.exit(1)
}

let chromium
try {
  ({ chromium } = await import('playwright'))
} catch {
  console.error('Playwright is not installed. Run: npx playwright install chromium')
  process.exit(1)
}

async function injectFakeCursor(page) {
  await page.addInitScript(() => {
    window.addEventListener('DOMContentLoaded', () => {
      const cur = document.createElement('div')
      cur.id = 'demo-cursor'
      cur.style.cssText = 'position:fixed;width:20px;height:20px;border-radius:999px;border:2px solid #fff;background:rgba(244,63,94,0.85);pointer-events:none;z-index:999999;transform:translate(-50%,-50%);transition:transform 0.08s ease;box-shadow:0 0 12px rgba(244,63,94,0.8)'
      document.body.appendChild(cur)
      window.addEventListener('mousemove', (e) => {
        cur.style.left = e.clientX + 'px'; cur.style.top = e.clientY + 'px'
      })
      window.addEventListener('click', (e) => {
        const rip = document.createElement('div')
        rip.style.cssText = `position:fixed;left:${e.clientX}px;top:${e.clientY}px;width:12px;height:12px;border-radius:999px;border:2px solid #fbbf24;pointer-events:none;z-index:999998;transform:translate(-50%,-50%);transition:all 0.45s ease-out`
        document.body.appendChild(rip)
        requestAnimationFrame(() => { rip.style.width = '48px'; rip.style.height = '48px'; rip.style.opacity = '0' })
        setTimeout(() => rip.remove(), 480)
      })
    })
  })
}

const browser = await chromium.launch({ headless: true })
for (const [key, cfg] of targets) {
  console.log(`Recording demo: ${key} (${cfg.title})...`)
  await fetch(`${API}/api/reset`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ scenario: 'demo' }) }).catch(() => {})
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, recordVideo: { dir: OUT_DOCS, size: { width: 1920, height: 1080 } } })
  const page = await context.newPage()
  await injectFakeCursor(page)
  await page.goto(WEB, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1200)

  for (const step of cfg.steps || []) {
    const r = step.role || cfg.role || 'coordinator'
    const roleSelect = page.locator('select[aria-label="Role switcher"]')
    if (await roleSelect.count()) await roleSelect.selectOption(r).catch(() => {})
    await page.waitForTimeout(800)
    if (step.view) {
      const dockBtn = page.locator('nav[aria-label="Floating Glass Dock"] button').filter({ hasText: new RegExp(step.view, 'i') }).first()
      if (await dockBtn.count()) await dockBtn.click().catch(() => {})
    }
    await page.waitForTimeout(2200)
  }

  const videoPath = await page.video()?.path()
  await context.close()
  if (videoPath && fs.existsSync(videoPath)) {
    const destDocs = path.join(OUT_DOCS, `${key}.webm`)
    const destPub = path.join(OUT_PUBLIC, `${key}.webm`)
    fs.copyFileSync(videoPath, destDocs)
    fs.copyFileSync(videoPath, destPub)
    if (videoPath !== destDocs) fs.unlinkSync(videoPath)
    console.log(`Saved ${destDocs} and ${destPub}`)
  }
}
await browser.close()
console.log('Done recording.')

