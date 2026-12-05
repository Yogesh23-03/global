// Generate .srt subtitles and optionally combine narration audio + video via ffmpeg.
// Usage:
//   npm run demo:narrate
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const OUT_PUBLIC = path.resolve('public/demos')
const OUT_DOCS = path.resolve('docs/demo-videos')
fs.mkdirSync(OUT_PUBLIC, { recursive: true })
fs.mkdirSync(OUT_DOCS, { recursive: true })

function fmtSrtTime(sec) {
  const h = String(Math.floor(sec / 3600)).padStart(2, '0')
  const m = String(Math.floor((sec % 3600) / 60)).padStart(2, '0')
  const s = String(Math.floor(sec % 60)).padStart(2, '0')
  return `${h}:${m}:${s},000`
}

function writeSrt(key, steps) {
  const lines = []
  steps.forEach((st, i) => {
    const start = st.t ?? i * 20
    const end = (steps[i + 1]?.t ?? start + 18)
    lines.push(`${i + 1}\n${fmtSrtTime(start)} --> ${fmtSrtTime(end)}\n${st.subtitle || st.narration}\n`)
  })
  const srt = lines.join('\n')
  fs.writeFileSync(path.join(OUT_PUBLIC, `${key}.srt`), srt)
  fs.writeFileSync(path.join(OUT_DOCS, `${key}.srt`), srt)
  console.log(`Wrote subtitles: ${key}.srt`)
}

const rolesCfg = JSON.parse(fs.readFileSync('demo-videos/scripts/roles.json', 'utf8'))
const masterCfg = JSON.parse(fs.readFileSync('demo-videos/scripts/master.json', 'utf8'))
const all = [...Object.entries(rolesCfg), ['master', masterCfg]]

let hasFfmpeg = false
try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); hasFfmpeg = true } catch {}

for (const [key, cfg] of all) {
  writeSrt(key, cfg.steps || [])
  const webm = path.join(OUT_DOCS, `${key}.webm`)
  const mp4 = path.join(OUT_PUBLIC, `${key}.mp4`)
  if (hasFfmpeg && fs.existsSync(webm)) {
    try {
      execFileSync('ffmpeg', ['-y', '-i', webm, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', mp4], { stdio: 'ignore' })
      fs.copyFileSync(mp4, path.join(OUT_DOCS, `${key}.mp4`))
      console.log(`Muxed MP4: ${mp4}`)
    } catch (e) {
      console.warn(`ffmpeg failed for ${key}: ${e.message}`)
    }
  }
}
if (!hasFfmpeg) console.log('Note: ffmpeg not found on PATH — generated .srt subtitle files; install ffmpeg to convert .webm -> .mp4.')

